/** The native modules the app reaches past react-native, as in-memory stand-ins. */
import * as React from 'react';

// expo-secure-store
export const secure = new Map<string, string>();
export const getItemAsync = async (key: string) => secure.get(key) ?? null;
export const setItemAsync = async (key: string, value: string) => void secure.set(key, value);
export const deleteItemAsync = async (key: string) => void secure.delete(key);

// expo/fetch: the streaming fetch is the global one, so a test's fake server answers both.
export const fetch: typeof globalThis.fetch = (...args) => globalThis.fetch(...args);

// expo-font, expo-status-bar, expo-clipboard
export const useFonts = () => [true];
export const StatusBar = () => null;
export const setStringAsync = async () => true;

// react-native-safe-area-context
export const useSafeAreaInsets = () => ({ top: 59, bottom: 34, left: 0, right: 0 });
export const SafeAreaProvider = ({ children }: { children: React.ReactNode }) => <>{children}</>;
