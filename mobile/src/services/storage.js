import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const memoryFallback = new Map();

export async function getStorageItem(key) {
  if (Platform.OS === "web") {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

export async function setStorageItem(key, value) {
  if (Platform.OS === "web") {
    try {
      window.localStorage.setItem(key, String(value));
      return;
    } catch {
      memoryFallback.set(key, String(value));
      return;
    }
  }
  try {
    await SecureStore.setItemAsync(key, String(value));
  } catch {
    memoryFallback.set(key, String(value));
  }
}

export async function deleteStorageItem(key) {
  if (Platform.OS === "web") {
    try {
      window.localStorage.removeItem(key);
      return;
    } catch {
      memoryFallback.delete(key);
      return;
    }
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    memoryFallback.delete(key);
  }
}
