package com.gamequarry.plainworthstore

import android.content.Context
import android.os.Build
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Plainworth Pro purchases straight through Google Play Billing, the Android
 * twin of the iPhone's StoreKit module (same functions, same answers, so
 * src/lib/purchases.ts doesn't care which phone it's on). No outside service
 * and no server: Google Play keeps the purchases on the person's Google account.
 *
 * Only copies installed from Google Play can buy. Every purchase is
 * acknowledged here, because Google refunds any purchase that isn't
 * acknowledged within three days.
 */
class PlainworthStoreModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "No React context" }

  private var client: BillingClient? = null
  /** The purchase sheet that's open, answered by onPurchasesUpdated. */
  private var pendingPurchase: Promise? = null
  private var listening = false

  private val purchasesListener = PurchasesUpdatedListener { result, purchases ->
    val waiting = pendingPurchase
    pendingPurchase = null
    when (result.responseCode) {
      BillingClient.BillingResponseCode.OK -> {
        val list = purchases.orEmpty()
        acknowledgeAll(list)
        val bought = list.any { it.purchaseState == Purchase.PurchaseState.PURCHASED }
        val pending = list.any { it.purchaseState == Purchase.PurchaseState.PENDING }
        if (waiting != null) {
          when {
            bought -> owned { waiting.resolve(mapOf("result" to "bought", "entitlements" to it)) }
            pending -> waiting.resolve(mapOf("result" to "pending"))
            else -> waiting.resolve(mapOf("result" to "failed"))
          }
        } else if (listening) {
          // Bought away from the buy button: a pending payment that went through.
          owned { sendEvent("onPurchasesChanged", mapOf("entitlements" to it)) }
        }
      }
      BillingClient.BillingResponseCode.USER_CANCELED -> waiting?.resolve(mapOf("result" to "cancelled"))
      BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED ->
        owned { waiting?.resolve(mapOf("result" to "bought", "entitlements" to it)) }
      else -> waiting?.resolve(mapOf("result" to "failed", "message" to describe(result)))
    }
  }

  override fun definition() = ModuleDefinition {
    Name("PlainworthStore")

    Events("onPurchasesChanged")

    OnStartObserving {
      listening = true
      // Pick up anything that changed while the app was closed (a pending payment that cleared).
      owned { sendEvent("onPurchasesChanged", mapOf("entitlements" to it)) }
    }

    OnStopObserving {
      listening = false
    }

    OnDestroy {
      client?.endConnection()
      client = null
    }

    /** The products with their price in the buyer's own currency. */
    AsyncFunction("getProducts") { ids: List<String>, promise: Promise ->
      productDetails(ids, promise) { list ->
        promise.resolve(list.map { p ->
          mapOf("id" to p.productId, "displayPrice" to priceOf(p), "displayName" to p.name)
        })
      }
    }

    /** What this Google account owns right now. Google Play keeps a copy, so it works offline. */
    AsyncFunction("currentEntitlements") { promise: Promise ->
      owned(promise) { promise.resolve(it) }
    }

    /** Restore Purchases: Google Play already has the account's purchases, so it's the same as asking. */
    AsyncFunction("sync") { promise: Promise ->
      owned(promise) { promise.resolve(it) }
    }

    /**
     * Where this copy came from. Google Play has no separate test store the way
     * TestFlight does (testers buy with test cards), so this is "Production" for
     * a Play copy, and "Sideload" for one installed by hand, which can't buy.
     */
    AsyncFunction("environment") {
      if (installer() == "com.android.vending") "Production" else "Sideload"
    }

    /** Shows Google Play's purchase sheet. Result: bought, cancelled, pending, or failed. */
    AsyncFunction("purchase") { id: String, promise: Promise ->
      productDetails(listOf(id), promise) { list ->
        val product = list.firstOrNull()
        val offer = product?.let { offerToken(it) }
        val activity = appContext.currentActivity
        if (product == null) {
          promise.resolve(mapOf("result" to "failed", "message" to "Plainworth Pro isn’t available on Google Play right now."))
          return@productDetails
        }
        if (activity == null) {
          promise.resolve(mapOf("result" to "failed", "message" to "Plainworth isn’t open. Please try again."))
          return@productDetails
        }
        val params = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product)
        if (offer != null) params.setOfferToken(offer)
        val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(params.build())).build()
        pendingPurchase?.resolve(mapOf("result" to "cancelled"))
        pendingPurchase = promise
        activity.runOnUiThread {
          val result = billing().launchBillingFlow(activity, flow)
          if (result.responseCode != BillingClient.BillingResponseCode.OK && pendingPurchase === promise) {
            pendingPurchase = null
            if (result.responseCode == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
              owned { promise.resolve(mapOf("result" to "bought", "entitlements" to it)) }
            } else {
              promise.resolve(mapOf("result" to "failed", "message" to describe(result)))
            }
          }
        }
      }
    }
  }

  private fun billing(): BillingClient {
    client?.let { return it }
    val made = BillingClient.newBuilder(context)
      .setListener(purchasesListener)
      .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
      .enableAutoServiceReconnection()
      .build()
    client = made
    return made
  }

  /** Calls waiting for the connection to Google Play, run (or failed) once it's made. */
  private val waiting = mutableListOf<Pair<Promise?, (BillingClient) -> Unit>>()
  private var connecting = false

  /** Runs `then` once connected to Google Play, or fails the promise. */
  private fun connected(promise: Promise?, then: (BillingClient) -> Unit) {
    val c = billing()
    if (c.isReady) {
      then(c)
      return
    }
    synchronized(waiting) {
      waiting.add(promise to then)
      if (connecting) return
      connecting = true
    }
    c.startConnection(object : BillingClientStateListener {
      override fun onBillingSetupFinished(result: BillingResult) {
        val calls = synchronized(waiting) {
          connecting = false
          waiting.toList().also { waiting.clear() }
        }
        val ok = result.responseCode == BillingClient.BillingResponseCode.OK
        for ((p, run) in calls) {
          if (ok) run(c) else p?.reject("E_BILLING", describe(result), null)
        }
      }

      override fun onBillingServiceDisconnected() {
        // enableAutoServiceReconnection reconnects on the next call.
      }
    })
  }

  private fun productDetails(ids: List<String>, promise: Promise, then: (List<ProductDetails>) -> Unit) {
    connected(promise) { c ->
      val products = ids.map {
        QueryProductDetailsParams.Product.newBuilder()
          .setProductId(it)
          .setProductType(BillingClient.ProductType.INAPP)
          .build()
      }
      val params = QueryProductDetailsParams.newBuilder().setProductList(products).build()
      c.queryProductDetailsAsync(params) { result, details ->
        if (result.responseCode == BillingClient.BillingResponseCode.OK) then(details.productDetailsList)
        else promise.reject("E_BILLING", describe(result), null)
      }
    }
  }

  /** The Pro purchases this Google account owns, in the same shape StoreKit gives. */
  private fun owned(promise: Promise? = null, then: (List<Map<String, Any>>) -> Unit) {
    connected(promise) { c ->
      val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
      c.queryPurchasesAsync(params) { result, purchases ->
        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
          promise?.reject("E_BILLING", describe(result), null)
          return@queryPurchasesAsync
        }
        acknowledgeAll(purchases)
        then(
          purchases
            .filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
            .flatMap { p ->
              p.products.map { id ->
                mapOf(
                  "productId" to id,
                  "purchaseDate" to p.purchaseTime.toDouble(),
                  "originalPurchaseDate" to p.purchaseTime.toDouble(),
                )
              }
            },
        )
      }
    }
  }

  /** Google refunds a purchase that isn't acknowledged within three days. */
  private fun acknowledgeAll(purchases: List<Purchase>) {
    val c = client ?: return
    for (p in purchases) {
      if (p.purchaseState != Purchase.PurchaseState.PURCHASED || p.isAcknowledged) continue
      val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()
      c.acknowledgePurchase(params) { /* Tried again at the next launch if this one fails. */ }
    }
  }

  private fun priceOf(p: ProductDetails): String =
    p.oneTimePurchaseOfferDetailsList?.firstOrNull()?.formattedPrice
      ?: p.oneTimePurchaseOfferDetails?.formattedPrice
      ?: ""

  private fun offerToken(p: ProductDetails): String? =
    p.oneTimePurchaseOfferDetailsList?.firstOrNull()?.offerToken

  private fun installer(): String? = try {
    val pm = context.packageManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      pm.getInstallSourceInfo(context.packageName).installingPackageName
    } else {
      @Suppress("DEPRECATION")
      pm.getInstallerPackageName(context.packageName)
    }
  } catch (e: Exception) {
    null
  }

  private fun describe(result: BillingResult): String = when (result.responseCode) {
    BillingClient.BillingResponseCode.BILLING_UNAVAILABLE ->
      "Google Play purchases aren’t available on this phone. Make sure Google Play is installed and signed in."
    BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE,
    BillingClient.BillingResponseCode.SERVICE_DISCONNECTED,
    BillingClient.BillingResponseCode.NETWORK_ERROR -> "Google Play couldn’t be reached. Check your connection and try again."
    BillingClient.BillingResponseCode.ITEM_UNAVAILABLE -> "Plainworth Pro isn’t available on Google Play right now."
    BillingClient.BillingResponseCode.DEVELOPER_ERROR -> "This copy of Plainworth can’t buy from Google Play."
    else -> result.debugMessage.ifBlank { "Google Play couldn’t finish the purchase." }
  }
}
