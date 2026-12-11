import apiClient, { tokenStorage } from "./apiClient";

export const authService = {
  async register({ fullName, email, password }) {
    const { data } = await apiClient.post("/auth/register", {
      full_name: fullName,
      email,
      password,
    });
    await tokenStorage.setTokens(data.access_token, data.refresh_token);
    return data;
  },

  async login({ email, password }) {
    const { data } = await apiClient.post("/auth/login", { email, password });
    await tokenStorage.setTokens(data.access_token, data.refresh_token);
    return data;
  },

  async getProfile() {
    const { data } = await apiClient.get("/users/profile");
    return data;
  },

  async updateProfile({ fullName }) {
    const { data } = await apiClient.patch("/users/profile", {
      full_name: fullName,
    });
    return data;
  },

  async logout() {
    await tokenStorage.clear();
  },
};
