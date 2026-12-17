#!/usr/bin/env node
// Sets up one App Store version in App Store Connect and, only when asked, sends it to
// App Review.
//
//   node tools/asc_release.mjs <app id> <version> status    read-only: versions, builds, What's New
//   node tools/asc_release.mjs <app id> <version> prepare   makes the version if it isn't there, attaches
//                                                          the newest processed build of that version, and
//                                                          puts store/whats-new/<version>/<locale>.txt on
//                                                          each listing language that has a file
//   node tools/asc_release.mjs <app id> <version> submit    sends the prepared version to App Review
//
// Never changes the name, subtitle, keywords, description, price or availability.
// Needs ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [appId, versionString, mode] = process.argv.slice(2);
if (!/^\d+$/.test(appId || "") || !/^\d+(\.\d+){0,2}$/.test(versionString || "") || !["status", "prepare", "submit"].includes(mode)) {
  console.error("usage: node tools/asc_release.mjs <app id> <version> status|prepare|submit");
  process.exit(2);
}
const API = "https://api.appstoreconnect.apple.com";
const { ASC_KEY_ID: keyId, ASC_ISSUER_ID: issuer } = process.env;
let p8 = process.env.ASC_KEY_P8 || "";
if (!keyId || !issuer || !p8) {
  console.error("ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 must be set");
  process.exit(3);
}
if (!p8.includes("BEGIN PRIVATE KEY")) p8 = Buffer.from(p8, "base64").toString("utf8");

const b64url = (data) => Buffer.from(data).toString("base64url");
function token() {
  const now = Math.floor(Date.now() / 1000);
  const unsigned =
    b64url(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" })) +
    "." +
    b64url(JSON.stringify({ iss: issuer, iat: now, exp: now + 900, aud: "appstoreconnect-v1" }));
  const signature = crypto.sign("sha256", Buffer.from(unsigned), { key: p8, dsaEncoding: "ieee-p1363" });
  return `${unsigned}.${b64url(signature)}`;
}

async function call(method, url, body) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url.startsWith("http") ? url : API + url, {
      method,
      headers: { Authorization: `Bearer ${token()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (res.ok) return text ? JSON.parse(text) : {};
    if ([429, 500, 502, 503, 504].includes(res.status) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
      continue;
    }
    throw new Error(`${method} ${url.split("?")[0]} -> ${res.status}: ${text.slice(0, 1200)}`);
  }
}
const rel = (type, id) => ({ data: { type, id } });
const stateOf = (v) => v.attributes.appVersionState || v.attributes.appStoreState;
const EDITABLE = ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY"];

// Every iOS version, newest first.
const all = (await call("GET", `/v1/apps/${appId}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
console.log("iOS versions: " + all.map((v) => `${v.attributes.versionString} ${stateOf(v)}`).join(", "));
let version = all.find((v) => v.attributes.versionString === versionString);

// Processed builds of this version, newest build number first.
const builds = (
  await call("GET", `/v1/builds?filter[app]=${appId}&filter[preReleaseVersion.version]=${versionString}&sort=-uploadedDate&limit=20`)
).data;
console.log(`builds of ${versionString}: ` + (builds.map((b) => `${b.attributes.version} ${b.attributes.processingState}`).join(", ") || "none"));
const build = builds.find((b) => b.attributes.processingState === "VALID" && !b.attributes.expired);

// What's New per listing language, from store/whats-new/<version>/<locale>.txt.
const notesDir = path.join("store", "whats-new", versionString);
const notes = fs.existsSync(notesDir)
  ? Object.fromEntries(
      fs
        .readdirSync(notesDir)
        .filter((f) => f.endsWith(".txt"))
        .map((f) => [f.slice(0, -4), fs.readFileSync(path.join(notesDir, f), "utf8").trim()]),
    )
  : {};
for (const [locale, text] of Object.entries(notes)) {
  if (text.length > 4000) throw new Error(`What's New for ${locale} is over 4000 characters`);
}

async function showVersion() {
  if (!version) return console.log(`version ${versionString}: not made yet`);
  version = (await call("GET", `/v1/appStoreVersions/${version.id}?include=build`)).data;
  const attached = (await call("GET", `/v1/appStoreVersions/${version.id}/build`)).data;
  console.log(`version ${versionString}: ${stateOf(version)}, release ${version.attributes.releaseType}, build ${attached?.attributes?.version ?? "none"}`);
  const locs = (await call("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
  for (const l of locs) console.log(`  ${l.attributes.locale} What's New: ${JSON.stringify(l.attributes.whatsNew || "")}`);
  return { attached, locs };
}

if (mode === "status") {
  await showVersion();
  process.exit(0);
}

if (mode === "prepare") {
  if (!build) throw new Error(`no processed build of ${versionString} yet`);
  if (!version) {
    const busy = all.find((v) => !["READY_FOR_SALE", "READY_FOR_DISTRIBUTION", "REMOVED_FROM_SALE", "DEVELOPER_REMOVED_FROM_SALE", "REPLACED_WITH_NEW_VERSION"].includes(stateOf(v)));
    if (busy) throw new Error(`version ${busy.attributes.versionString} is still ${stateOf(busy)}; App Store Connect allows one version in progress`);
    version = (
      await call("POST", "/v1/appStoreVersions", {
        data: {
          type: "appStoreVersions",
          attributes: { platform: "IOS", versionString, releaseType: "AFTER_APPROVAL" },
          relationships: { app: rel("apps", appId) },
        },
      })
    ).data;
    console.log(`made version ${versionString}`);
  }
  if (!EDITABLE.includes(stateOf(version))) throw new Error(`version ${versionString} is ${stateOf(version)}; it can't be changed`);
  await call("PATCH", `/v1/appStoreVersions/${version.id}/relationships/build`, { data: { type: "builds", id: build.id } });
  console.log(`attached build ${build.attributes.version}`);
  const locs = (await call("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
  for (const [locale, whatsNew] of Object.entries(notes)) {
    const loc = locs.find((l) => l.attributes.locale === locale);
    if (!loc) {
      console.log(`no ${locale} listing on this version: its What's New was skipped`);
      continue;
    }
    await call("PATCH", `/v1/appStoreVersionLocalizations/${loc.id}`, {
      data: { type: "appStoreVersionLocalizations", id: loc.id, attributes: { whatsNew } },
    });
    console.log(`What's New set for ${locale}`);
  }
  await showVersion();
  console.log("Prepared. Nothing was submitted for review.");
  process.exit(0);
}

// submit
if (!version) throw new Error(`no version ${versionString}; run prepare first`);
const shown = await showVersion();
if (stateOf(version) !== "PREPARE_FOR_SUBMISSION" && !EDITABLE.includes(stateOf(version))) {
  throw new Error(`version ${versionString} is ${stateOf(version)}; not sending it`);
}
if (!shown.attached) throw new Error("no build attached; run prepare first");
for (const l of shown.locs) if (!l.attributes.whatsNew) throw new Error(`${l.attributes.locale} has no What's New`);

// Reuse a review submission that is still being put together, or start one.
const open = (await call("GET", `/v1/reviewSubmissions?filter[app]=${appId}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`)).data;
const submission =
  open[0] ||
  (
    await call("POST", "/v1/reviewSubmissions", {
      data: { type: "reviewSubmissions", attributes: { platform: "IOS" }, relationships: { app: rel("apps", appId) } },
    })
  ).data;
const items = (await call("GET", `/v1/reviewSubmissions/${submission.id}/items?include=appStoreVersion`)).data;
const hasIt = items.some((i) => i.relationships?.appStoreVersion?.data?.id === version.id);
if (!hasIt) {
  await call("POST", "/v1/reviewSubmissionItems", {
    data: {
      type: "reviewSubmissionItems",
      relationships: { reviewSubmission: rel("reviewSubmissions", submission.id), appStoreVersion: rel("appStoreVersions", version.id) },
    },
  });
}
await call("PATCH", `/v1/reviewSubmissions/${submission.id}`, {
  data: { type: "reviewSubmissions", id: submission.id, attributes: { submitted: true } },
});
await new Promise((r) => setTimeout(r, 5000));
await showVersion();
console.log(`OK: ${versionString} sent to App Review.`);
