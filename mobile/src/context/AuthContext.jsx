import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  apiConfigManager,
  sessionEvents,
  tokenStorage,
} from "../services/apiClient";
import { authService } from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [apiBaseUrl, setApiBaseUrlState] = useState(
    apiConfigManager.getBaseUrl()
  );

  const loadUser = useCallback(async () => {
    const hydratedUrl = await apiConfigManager.hydrateBaseUrl();
    setApiBaseUrlState(hydratedUrl);

    const { accessToken } = await tokenStorage.hydrate();
    if (!accessToken) {
      setUser(null);
      setInitializing(false);
      return;
    }

    try {
      const profile = await authService.getProfile();
      setUser(profile);
    } catch {
      await tokenStorage.clear();
      setUser(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    const unsubscribe = sessionEvents.subscribe(async () => {
      await tokenStorage.clear();
      setUser(null);
    });
    return unsubscribe;
  }, [loadUser]);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authService.register(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await authService.getProfile();
    setUser(profile);
    return profile;
  }, []);

  const updateServerUrl = useCallback(async (nextUrl) => {
    const updated = await apiConfigManager.setBaseUrl(nextUrl);
    setApiBaseUrlState(updated);
    return updated;
  }, []);

  const value = useMemo(
    () => ({
      user,
      initializing,
      isAuthenticated: Boolean(user),
      apiBaseUrl,
      login,
      register,
      logout,
      refreshProfile,
      updateServerUrl,
    }),
    [
      user,
      initializing,
      apiBaseUrl,
      login,
      register,
      logout,
      refreshProfile,
      updateServerUrl,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
