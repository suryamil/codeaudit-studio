import apiClient, { tokenStorage } from "./apiClient";

export const authService = {
  async register({ fullName, email, password }) {
    const { data } = await apiClient.post("/auth/register", {
      full_name: fullName,
      email,
      password,
    });
    tokenStorage.setTokens(data.access_token, data.refresh_token);
    return data;
  },

  async login({ email, password }) {
    const { data } = await apiClient.post("/auth/login", {
      email,
      password,
    });
    tokenStorage.setTokens(data.access_token, data.refresh_token);
    return data;
  },

  async getCurrentUser() {
    const { data } = await apiClient.get("/users/profile");
    return data;
  },

  async updateProfile({ fullName }) {
    const { data } = await apiClient.patch("/users/profile", {
      full_name: fullName,
    });
    return data;
  },

  logout() {
    tokenStorage.clear();
  },
};
