import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import apiClient, { apiConfigManager, tokenStorage } from "./apiClient";

export const analysisService = {
  async getSystemHealth() {
    const { data } = await apiClient.get("/health");
    return data;
  },

  async runAnalysis({ title, filename, language, sourceCode, autoFix = true }) {
    const { data } = await apiClient.post("/code/analyze", {
      title,
      filename,
      language,
      source_code: sourceCode,
      auto_fix: autoFix,
    });
    return data;
  },

  async runAnalysisFile({ asset, title, language = "auto", autoFix = true }) {
    const formData = new FormData();

    if (Platform.OS === "web") {
      if (asset.file) {
        formData.append("file", asset.file);
      } else {
        const res = await fetch(asset.uri);
        const blob = await res.blob();
        formData.append("file", blob, asset.name || "source.txt");
      }
    } else {
      formData.append("file", {
        uri: asset.uri,
        name: asset.name || "source.txt",
        type: asset.mimeType || "text/plain",
      });
    }

    if (title) formData.append("title", title);
    if (language) formData.append("language", language);
    formData.append("auto_fix", String(autoFix));

    const { data } = await apiClient.post("/code/analyze", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  async generateCorrection({ analysisId, sourceCode, language, filename, title }) {
    const { data } = await apiClient.post("/code/correct", {
      analysis_id: analysisId,
      source_code: sourceCode,
      language,
      filename,
      title,
    });
    return data;
  },

  async getOverview() {
    const { data } = await apiClient.get("/analysis/overview");
    return data;
  },

  async getHistory({ page = 1, pageSize = 15, language = "", search = "" } = {}) {
    const params = { page, page_size: pageSize };
    if (language) params.language = language;
    if (search) params.search = search;
    const { data } = await apiClient.get("/analysis/history", { params });
    return data;
  },

  async getAnalysisById(analysisId) {
    const { data } = await apiClient.get(`/analysis/${analysisId}`);
    return data;
  },

  async getReportById(analysisId) {
    const { data } = await apiClient.get(`/reports/${analysisId}`);
    return data;
  },

  async downloadReportPdf(analysisId) {
    const baseUrl = apiConfigManager.getBaseUrl();
    const token = tokenStorage.getAccessToken();
    const filename = `codeaudit_report_${analysisId}.pdf`;

    if (Platform.OS === "web") {
      const response = await apiClient.get(`/reports/${analysisId}/pdf`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return filename;
    }

    const destination = new File(Paths.cache, filename);
    const downloadedFile = await File.downloadFileAsync(
      `${baseUrl}/reports/${analysisId}/pdf`,
      destination,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        idempotent: true,
      }
    );

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(downloadedFile.uri, {
        mimeType: "application/pdf",
        dialogTitle: `Share ${filename}`,
        UTI: "com.adobe.pdf",
      });
    } else if (await downloadedFile.canPreview()) {
      await downloadedFile.preview();
    }
    return downloadedFile.uri;
  },

  async exportSourceFile(filename, content) {
    const safeName = filename || "corrected_code.txt";
    if (Platform.OS === "web") {
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = safeName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return safeName;
    }

    const exportFile = new File(Paths.cache, `fixed_${safeName}`);
    if (!exportFile.exists) {
      exportFile.create({ intermediates: true, overwrite: true });
    }
    await exportFile.write(content);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(exportFile.uri, {
        mimeType: "text/plain",
        dialogTitle: `Save fixed_${safeName}`,
      });
    }
    return exportFile.uri;
  },

  async toggleIssueResolution(analysisId, issueId, isResolved) {
    const { data } = await apiClient.patch(
      `/analysis/${analysisId}/issues/${issueId}`,
      { is_resolved: isResolved }
    );
    return data;
  },

  async applyCorrection(analysisId) {
    const { data } = await apiClient.post(
      `/analysis/${analysisId}/apply-correction`
    );
    return data;
  },

  async deleteAnalysis(analysisId) {
    await apiClient.delete(`/analysis/${analysisId}`);
  },
};
