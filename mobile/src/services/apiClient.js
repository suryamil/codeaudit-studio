import axios from "axios";

import { getDefaultApiBaseUrl, normalizeHostUrl } from "../config/env";
import { deleteStorageItem, getStorageItem, setStorageItem } from "./storage";

const TOKEN_STORAGE_KEY = "codeaudit_access_token";
const REFRESH_STORAGE_KEY = "codeaudit_refresh_token";
const API_URL_STORAGE_KEY = "codeaudit_api_base_url";

let inMemoryAccessToken = null;
let inMemoryRefreshToken = null;
let currentBaseUrl = getDefaultApiBaseUrl();
const sessionExpiredListeners = new Set();

export const sessionEvents = {
  subscribe(listener) {
    sessionExpiredListeners.add(listener);
    return () => sessionExpiredListeners.delete(listener);
  },
  emitSessionExpired() {
    sessionExpiredListeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // Ignore subscriber cleanup errors
      }
    });
  },
};

export const apiConfigManager = {
  getBaseUrl: () => currentBaseUrl,
  async hydrateBaseUrl() {
    const saved = await getStorageItem(API_URL_STORAGE_KEY);
    if (saved) {
      currentBaseUrl = normalizeHostUrl(saved);
    } else {
      currentBaseUrl = getDefaultApiBaseUrl();
    }
    apiClient.defaults.baseURL = currentBaseUrl;
    return currentBaseUrl;
  },
  async setBaseUrl(nextUrl) {
    const normalized = normalizeHostUrl(nextUrl);
    if (!normalized) {
      currentBaseUrl = getDefaultApiBaseUrl();
      await deleteStorageItem(API_URL_STORAGE_KEY);
    } else {
      currentBaseUrl = normalized;
      await setStorageItem(API_URL_STORAGE_KEY, normalized);
    }
    apiClient.defaults.baseURL = currentBaseUrl;
    return currentBaseUrl;
  },
};

export const tokenStorage = {
  async hydrate() {
    const [accessToken, refreshToken] = await Promise.all([
      getStorageItem(TOKEN_STORAGE_KEY),
      getStorageItem(REFRESH_STORAGE_KEY),
    ]);
    inMemoryAccessToken = accessToken || null;
    inMemoryRefreshToken = refreshToken || null;
    return {
      accessToken: inMemoryAccessToken,
      refreshToken: inMemoryRefreshToken,
    };
  },
  getAccessToken: () => inMemoryAccessToken,
  getRefreshToken: () => inMemoryRefreshToken,
  async setTokens(accessToken, refreshToken) {
    if (accessToken) {
      inMemoryAccessToken = accessToken;
      await setStorageItem(TOKEN_STORAGE_KEY, accessToken);
    }
    if (refreshToken) {
      inMemoryRefreshToken = refreshToken;
      await setStorageItem(REFRESH_STORAGE_KEY, refreshToken);
    }
  },
  async clear() {
    inMemoryAccessToken = null;
    inMemoryRefreshToken = null;
    await Promise.all([
      deleteStorageItem(TOKEN_STORAGE_KEY),
      deleteStorageItem(REFRESH_STORAGE_KEY),
    ]);
  },
};

const apiClient = axios.create({
  baseURL: currentBaseUrl,
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshPromise = null;

apiClient.interceptors.request.use((config) => {
  config.baseURL = currentBaseUrl;
  const token = tokenStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthRoute =
      originalRequest?.url?.includes("/auth/login") ||
      originalRequest?.url?.includes("/auth/register") ||
      originalRequest?.url?.includes("/auth/refresh");

    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !isAuthRoute
    ) {
      const refreshToken =
        tokenStorage.getRefreshToken() ||
        (await getStorageItem(REFRESH_STORAGE_KEY));

      if (!refreshToken) {
        await tokenStorage.clear();
        sessionEvents.emitSessionExpired();
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${currentBaseUrl}/auth/refresh`, {
              refresh_token: refreshToken,
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const { data } = await refreshPromise;
        await tokenStorage.setTokens(data.access_token, data.refresh_token);
        originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        await tokenStorage.clear();
        sessionEvents.emitSessionExpired();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
