import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { useAuth } from "../context/AuthContext";
import AnalyzeScreen from "../screens/AnalyzeScreen";
import CorrectionScreen from "../screens/CorrectionScreen";
import DashboardScreen from "../screens/DashboardScreen";
import HistoryScreen from "../screens/HistoryScreen";
import LoginScreen from "../screens/LoginScreen";
import ProfileSettingsScreen from "../screens/ProfileSettingsScreen";
import RegisterScreen from "../screens/RegisterScreen";
import ResultsScreen from "../screens/ResultsScreen";
import WelcomeScreen from "../screens/WelcomeScreen";
import { COLORS } from "../theme/theme";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const NAV_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.background,
    card: COLORS.navy,
    text: COLORS.white,
    border: COLORS.border,
  },
};

const HEADER_STYLE = {
  headerStyle: { backgroundColor: COLORS.navy },
  headerTintColor: COLORS.white,
  headerTitleStyle: { fontWeight: "700", fontSize: 16 },
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...HEADER_STYLE,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 66,
          paddingTop: 4,
          paddingBottom: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
        tabBarIcon: ({ focused, color, size }) => {
          const iconMap = {
            Dashboard: focused ? "grid" : "grid-outline",
            Analyze: focused ? "code-slash" : "code-slash-outline",
            History: focused ? "time" : "time-outline",
            Settings: focused ? "settings" : "settings-outline",
          };
          return (
            <Ionicons
              name={iconMap[route.name] || "ellipse"}
              size={size}
              color={color}
            />
          );
        },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: "CodeAudit Studio", tabBarLabel: "Dashboard" }}
      />
      <Tab.Screen
        name="Analyze"
        component={AnalyzeScreen}
        options={{ title: "Analyze Code", tabBarLabel: "Analyze" }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{ title: "Audit History", tabBarLabel: "History" }}
      />
      <Tab.Screen
        name="Settings"
        component={ProfileSettingsScreen}
        options={{ title: "Profile & Settings", tabBarLabel: "Settings" }}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { initializing, isAuthenticated } = useAuth();

  if (initializing) {
    return (
      <View style={styles.splash}>
        <View style={styles.logoCircle}>
          <Ionicons name="code-slash" size={28} color={COLORS.white} />
        </View>
        <Text style={styles.splashTitle}>CodeAudit Studio</Text>
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
          style={{ marginTop: 18 }}
        />
      </View>
    );
  }

  return (
    <NavigationContainer theme={NAV_THEME}>
      <Stack.Navigator screenOptions={HEADER_STYLE}>
        {isAuthenticated ? (
          <>
            <Stack.Screen
              name="MainTabs"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Results"
              component={ResultsScreen}
              options={{ title: "Analysis Results" }}
            />
            <Stack.Screen
              name="Correction"
              component={CorrectionScreen}
              options={{ title: "Automated Correction" }}
            />
          </>
        ) : (
          <>
            <Stack.Screen
              name="Welcome"
              component={WelcomeScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ title: "Sign In" }}
            />
            <Stack.Screen
              name="Register"
              component={RegisterScreen}
              options={{ title: "Create Account" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  splashTitle: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "800",
  },
});
