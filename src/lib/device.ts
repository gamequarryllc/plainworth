import { Platform } from 'react-native';

/** What to call the device in the app's words: "on this iPhone", "on this iPad". */
export const DEVICE = Platform.OS === 'android' ? 'phone' : Platform.OS === 'ios' && Platform.isPad ? 'iPad' : 'iPhone';

/** Every kind of device the app runs on, for "on any iPhone or iPad". */
export const DEVICES = Platform.OS === 'android' ? 'phone' : 'iPhone or iPad';
