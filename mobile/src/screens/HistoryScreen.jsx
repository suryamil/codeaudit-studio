import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import EmptyState from "../components/EmptyState";
import { analysisService } from "../services/analysisService";
import { COLORS, SHADOW_CARD } from "../theme/theme";
import {
  extractApiError,
  formatDateTime,
  getScoreTone,
} from "../utils/formatters";
import { SUPPORTED_LANGUAGES } from "../utils/languages";

export default function HistoryScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [selectedLang, setSelectedLang] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadHistory = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading((prev) => prev && items.length === 0);
      setError("");

      try {
        const res = await analysisService.getHistory({
          page: 1,
          pageSize: 30,
          language: selectedLang,
          search: search.trim(),
        });
        setItems(res.items || []);
        setTotal(res.total || 0);
      } catch (err) {
        setError(extractApiError(err, "Unable to load analysis history."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedLang, search]
  );

  useFocusEffect(
    useCallback(() => {
      loadHistory(false);
    }, [loadHistory])
  );

  const performDelete = async (analysisId) => {
    try {
      await analysisService.deleteAnalysis(analysisId);
      setItems((prev) => prev.filter((item) => item.id !== analysisId));
      setTotal((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(extractApiError(err, "Failed to delete analysis."));
    }
  };

  const confirmDelete = (item) => {
    if (Platform.OS === "web") {
      if (window.confirm(`Delete "${item.title}" from your audit history?`)) {
        performDelete(item.id);
      }
      return;
    }
    Alert.alert(
      "Delete Audit",
      `Remove "${item.title}" and its findings permanently?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => performDelete(item.id),
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadHistory(true)}
          tintColor={COLORS.primary}
        />
      }
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Analysis History</Text>
          <Text style={styles.subtitle}>{total} stored audits</Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search title or filename..."
          placeholderTextColor={COLORS.textMuted}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => loadHistory(false)}
          returnKeyType="search"
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <TouchableOpacity
          style={[styles.filterChip, !selectedLang && styles.filterChipActive]}
          onPress={() => setSelectedLang("")}
        >
          <Text
            style={[
              styles.filterText,
              !selectedLang && styles.filterTextActive,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>
        {SUPPORTED_LANGUAGES.slice(0, 7).map((lang) => {
          const active = selectedLang === lang.id;
          return (
            <TouchableOpacity
              key={lang.id}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setSelectedLang(lang.id)}
            >
              <Text
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {lang.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {error ? (
        <AlertBanner
          tone="error"
          message={error}
          onDismiss={() => setError("")}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="folder-open-outline"
          title="No Matching Audits"
          description="Submit source code from the Analyze tab or adjust your search filters."
          actionLabel="Open Workspace"
          onAction={() => navigation.navigate("Analyze")}
        />
      ) : (
        items.map((item) => {
          const tone = getScoreTone(item.quality_score);
          return (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() =>
                navigation.navigate("Results", { analysisId: item.id })
              }
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardFile} numberOfLines={1}>
                    {item.filename} • {item.language.toUpperCase()}
                  </Text>
                </View>
                <Badge
                  label={`${Math.round(item.quality_score)}/100`}
                  textColor={tone.text}
                  bgColor={tone.bg}
                  borderColor={tone.border}
                />
              </View>

              <View style={styles.cardBottom}>
                <Text style={styles.cardMeta}>
                  {item.bug_count} issues • CC {item.cyclomatic_complexity} •{" "}
                  {formatDateTime(item.created_at)}
                </Text>
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => confirmDelete(item)}
                    hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={COLORS.rose}
                    />
                  </TouchableOpacity>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={COLORS.textMuted}
                  />
                </View>
              </View>
            </TouchableOpacity>
          );
        })
      )}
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
    paddingBottom: 28,
  },
  headerRow: {
    marginBottom: 12,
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 4,
    marginBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  filterChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.white,
  },
  loadingBox: {
    paddingVertical: 48,
    alignItems: "center",
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 10,
    ...SHADOW_CARD,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  cardFile: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceAlt,
  },
  cardMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
    flex: 1,
    marginRight: 8,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  deleteBtn: {
    padding: 2,
  },
});
