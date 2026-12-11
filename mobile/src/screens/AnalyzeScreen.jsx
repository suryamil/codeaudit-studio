import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AlertBanner from "../components/AlertBanner";
import { analysisService } from "../services/analysisService";
import { COLORS, MONO_FONT, SHADOW_CARD } from "../theme/theme";
import { extractApiError } from "../utils/formatters";
import {
  AUTO_LANGUAGE_OPTION,
  CODE_TEMPLATES,
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
} from "../utils/languages";

const LANGUAGE_CHOICES = [AUTO_LANGUAGE_OPTION, ...SUPPORTED_LANGUAGES];

export default function AnalyzeScreen({ navigation }) {
  const [title, setTitle] = useState("Order Query Security Audit");
  const [language, setLanguage] = useState("python");
  const [filename, setFilename] = useState("service.py");
  const [sourceCode, setSourceCode] = useState(CODE_TEMPLATES.python);
  const [autoFix, setAutoFix] = useState(true);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const lineCount = useMemo(
    () => (sourceCode ? sourceCode.split(/\r?\n/).length : 0),
    [sourceCode]
  );

  const handleSelectLanguage = (langId) => {
    setLanguage(langId);
    const meta = getLanguageMeta(langId);
    if (!selectedAsset) {
      setFilename(meta.defaultFile);
    }
  };

  const handleLoadSample = (sampleLang) => {
    const meta = getLanguageMeta(sampleLang);
    setSelectedAsset(null);
    setLanguage(meta.id);
    setFilename(meta.defaultFile);
    setTitle(`${meta.label} Security & Quality Audit`);
    setSourceCode(CODE_TEMPLATES[sampleLang] || "");
    setNotice(`Loaded ${meta.label} sample snippet.`);
    setError("");
  };

  const handlePickFile = async () => {
    setError("");
    setNotice("");
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) {
        return;
      }
      const asset = result.assets[0];
      setSelectedAsset(asset);
      setFilename(asset.name || "uploaded.txt");
      setTitle(`${asset.name || "Uploaded File"} Audit`);
      setLanguage("auto");

      let textContent = "";
      if (Platform.OS === "web") {
        if (asset.file) {
          textContent = await asset.file.text();
        } else {
          const res = await fetch(asset.uri);
          textContent = await res.text();
        }
      } else {
        const picked = new File(asset.uri);
        textContent = await picked.text();
      }
      setSourceCode(textContent);
      setNotice(`Loaded file: ${asset.name}`);
    } catch (err) {
      setError(extractApiError(err, "Unable to read the selected source file."));
    }
  };

  const handleClear = () => {
    setSelectedAsset(null);
    setSourceCode("");
    setNotice("");
    setError("");
  };

  const handleReset = () => {
    handleLoadSample("python");
    setTitle("Order Query Security Audit");
    setNotice("Workspace reset to default Python sample.");
  };

  const handleAnalyze = async () => {
    setError("");
    setNotice("");

    const trimmedCode = sourceCode.trim();
    if (!trimmedCode && !selectedAsset) {
      setError("Paste source code or pick a source file before running analysis.");
      return;
    }

    setAnalyzing(true);
    try {
      const data = selectedAsset
        ? await analysisService.runAnalysisFile({
            asset: selectedAsset,
            title: title.trim() || `${filename} Audit`,
            language,
            autoFix,
          })
        : await analysisService.runAnalysis({
            title: title.trim() || `${filename} Audit`,
            filename: filename.trim() || getLanguageMeta(language).defaultFile,
            language,
            sourceCode,
            autoFix,
          });

      navigation.navigate("Results", {
        analysisId: data.id,
        initialAnalysis: data,
      });
    } catch (err) {
      setError(
        extractApiError(
          err,
          "Source code analysis failed. Check your connection and try again."
        )
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={styles.title}>Code Analysis Workspace</Text>
        <Text style={styles.subtitle}>
          Static scan, security audit, Gemini AI review & automated fixes
        </Text>
      </View>

      {error ? (
        <AlertBanner
          tone="error"
          message={error}
          onDismiss={() => setError("")}
          style={styles.mb12}
        />
      ) : null}

      {notice ? (
        <AlertBanner
          tone="info"
          message={notice}
          onDismiss={() => setNotice("")}
          style={styles.mb12}
        />
      ) : null}

      <View style={styles.card}>
        <Text style={styles.label}>Audit Title</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Order Query Security Audit"
          placeholderTextColor={COLORS.textMuted}
        />

        <Text style={styles.label}>Filename</Text>
        <TextInput
          style={styles.input}
          value={filename}
          onChangeText={setFilename}
          placeholder="service.py"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Programming Language</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.langRow}
        >
          {LANGUAGE_CHOICES.map((item) => {
            const active = language === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.langChip, active && styles.langChipActive]}
                onPress={() => handleSelectLanguage(item.id)}
              >
                <Text
                  style={[
                    styles.langChipText,
                    active && styles.langChipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Generate automated correction</Text>
            <Text style={styles.switchSub}>
              Automatically build fixed code and diff notes
            </Text>
          </View>
          <Switch
            value={autoFix}
            onValueChange={setAutoFix}
            trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
            thumbColor={autoFix ? COLORS.primary : "#F8FAFC"}
          />
        </View>
      </View>

      <View style={styles.editorCard}>
        <View style={styles.editorToolbar}>
          <View style={styles.editorMeta}>
            <Ionicons name="code-slash" size={16} color={COLORS.primary} />
            <Text style={styles.editorFilename} numberOfLines={1}>
              {filename || "snippet"}
            </Text>
            <Text style={styles.editorLines}>{lineCount} lines</Text>
          </View>

          <View style={styles.toolBtns}>
            <TouchableOpacity style={styles.toolBtn} onPress={handlePickFile}>
              <Ionicons
                name="cloud-upload-outline"
                size={15}
                color={COLORS.primary}
              />
              <Text style={styles.toolBtnText}>Pick File</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.toolBtn} onPress={handleClear}>
              <Text style={styles.toolBtnTextMuted}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.toolBtn} onPress={handleReset}>
              <Text style={styles.toolBtnTextMuted}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sampleRow}>
          <Text style={styles.sampleLabel}>Samples:</Text>
          {["python", "javascript", "java"].map((sample) => (
            <TouchableOpacity
              key={sample}
              style={styles.sampleChip}
              onPress={() => handleLoadSample(sample)}
            >
              <Text style={styles.sampleChipText}>
                {sample === "javascript"
                  ? "JS"
                  : sample.charAt(0).toUpperCase() + sample.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          style={styles.codeInput}
          value={sourceCode}
          onChangeText={(text) => {
            setSelectedAsset(null);
            setSourceCode(text);
          }}
          multiline
          textAlignVertical="top"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          placeholder="// Paste source code here or tap Pick File..."
          placeholderTextColor="#64748B"
        />
      </View>

      <TouchableOpacity
        style={[styles.analyzeBtn, analyzing && styles.analyzeBtnDisabled]}
        onPress={handleAnalyze}
        disabled={analyzing}
      >
        {analyzing ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={COLORS.white} />
            <Text style={styles.analyzeBtnText}>
              Running Static + Gemini AI Audit...
            </Text>
          </View>
        ) : (
          <View style={styles.loadingRow}>
            <Ionicons name="play" size={18} color={COLORS.white} />
            <Text style={styles.analyzeBtnText}>Analyse Code</Text>
          </View>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  mb12: {
    marginBottom: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 14,
    ...SHADOW_CARD,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 12,
  },
  langRow: {
    gap: 8,
    paddingVertical: 4,
    marginBottom: 12,
  },
  langChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  langChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  langChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  langChipTextActive: {
    color: COLORS.white,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceAlt,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  editorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    marginBottom: 16,
    ...SHADOW_CARD,
  },
  editorToolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  editorMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  editorFilename: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    maxWidth: 130,
  },
  editorLines: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  toolBtns: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  toolBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primary,
  },
  toolBtnTextMuted: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  sampleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.surfaceAlt,
  },
  sampleLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  sampleChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sampleChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  codeInput: {
    backgroundColor: COLORS.codeBg,
    color: COLORS.codeText,
    fontFamily: MONO_FONT,
    fontSize: 13,
    lineHeight: 20,
    minHeight: 230,
    maxHeight: 340,
    padding: 14,
  },
  analyzeBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOW_CARD,
  },
  analyzeBtnDisabled: {
    opacity: 0.75,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  analyzeBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
});
