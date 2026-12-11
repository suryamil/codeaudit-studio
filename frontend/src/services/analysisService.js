import apiClient from "./apiClient";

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

  async runAnalysisFile({ file, title, language = "auto", autoFix = true }) {
    const formData = new FormData();
    formData.append("file", file);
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

  async getHistory({ page = 1, pageSize = 10, language = "", search = "" } = {}) {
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
    const response = await apiClient.get(`/reports/${analysisId}/pdf`, {
      responseType: "blob",
    });
    const blob = new Blob([response.data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `codeaudit_report_${analysisId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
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
