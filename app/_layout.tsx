import { Ionicons } from '@expo/vector-icons';
import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavLightTheme,
  ThemeProvider as NavThemeProvider,
} from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { AlagaSplashOverlay } from '../src/components/AlagaSplashOverlay';
import { BikeSwitcherSheet } from '../src/components/modals/BikeSwitcherSheet';
import { LogServiceSheet } from '../src/components/modals/LogServiceSheet';
import { UpdateOdoSheet } from '../src/components/modals/UpdateOdoSheet';
import { DialogProvider } from '../src/context/DialogContext';
import { GarageProvider, useGarage } from '../src/context/GarageContext';
import { RADIUS, SPACING } from '../src/theme/colors';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';

function AppShell() {
  const { colors, isDark } = useTheme();
  const { isLoading, toastMessage } = useGarage();
  const insets = useSafeAreaInsets();

  const navTheme = useMemo(() => {
    const base = isDark ? NavDarkTheme : NavLightTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.background,
        card: colors.chrome,
        text: colors.text,
        border: colors.border,
        primary: colors.primary,
      },
    };
  }, [isDark, colors]);

  return (
    <NavThemeProvider value={navTheme}>
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="notes"
            options={{
              animation: 'fade',
              animationDuration: 180,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </Stack>
        <BikeSwitcherSheet />
        <UpdateOdoSheet />
        <LogServiceSheet />

        {toastMessage ? (
          <View
            pointerEvents="none"
            style={[styles.toastWrap, { top: insets.top + SPACING.sm }]}
          >
            <View
              style={[
                styles.toastPill,
                {
                  backgroundColor: colors.chrome,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={colors.primary}
              />
              <Text
                style={[styles.toastText, { color: colors.text }]}
                numberOfLines={2}
              >
                {toastMessage}
              </Text>
            </View>
          </View>
        ) : null}

        <AlagaSplashOverlay isAppReady={!isLoading} />
      </View>
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <DialogProvider>
          <GarageProvider>
            <AppShell />
          </GarageProvider>
        </DialogProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  toastWrap: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    alignItems: 'center',
    zIndex: 999,
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  toastText: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
});
