import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import { Tabs, useSegments } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TactilePressable } from '../../src/components/TactilePressable';
import { TopBikeHeader } from '../../src/components/TopBikeHeader';
import { useGarage } from '../../src/context/GarageContext';
import { SPACING } from '../../src/theme/colors';
import { useTheme } from '../../src/theme/ThemeContext';

type TabMeta =
  | {
      label: string;
      family: 'ion';
      icon: keyof typeof Ionicons.glyphMap;
      activeIcon: keyof typeof Ionicons.glyphMap;
    }
  | {
      label: string;
      family: 'mci';
      icon: keyof typeof MaterialCommunityIcons.glyphMap;
      activeIcon: keyof typeof MaterialCommunityIcons.glyphMap;
    };

const TAB_META: Record<string, TabMeta> = {
  index: {
    label: 'Garage',
    family: 'ion',
    icon: 'speedometer-outline',
    activeIcon: 'speedometer',
  },
  history: {
    label: 'History',
    family: 'ion',
    icon: 'time-outline',
    activeIcon: 'time',
  },
  upgrades: {
    label: 'Upgrades',
    family: 'mci',
    icon: 'arrow-up-bold-circle-outline',
    activeIcon: 'arrow-up-bold-circle',
  },
  bikes: {
    label: 'Unit',
    family: 'mci',
    icon: 'motorbike',
    activeIcon: 'motorbike',
  },
};

function WheelbaseTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { activeBike, openLogServiceModal } = useGarage();

  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2);

  const renderTab = (route: (typeof state.routes)[number], routeIndex: number) => {
    const meta: TabMeta = TAB_META[route.name] ?? {
      label: route.name,
      family: 'ion',
      icon: 'ellipse-outline',
      activeIcon: 'ellipse',
    };
    const isFocused = state.index === routeIndex;

    const onPress = () => {
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!isFocused && !event.defaultPrevented) {
        Haptics.selectionAsync().catch(() => {});
        navigation.navigate(route.name);
      }
    };

    return (
      <TactilePressable
        key={route.key}
        onPress={onPress}
        pressScale={0.92}
        haptic="none"
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={meta.label}
        containerStyle={{ flex: 1 }}
        style={styles.tabItem}
      >
        <View
          style={[
            styles.activeUnderline,
            {
              backgroundColor: isFocused ? colors.primary : 'transparent',
            },
          ]}
        />
        {meta.family === 'mci' ? (
          <MaterialCommunityIcons
            name={isFocused ? meta.activeIcon : meta.icon}
            size={23}
            color={isFocused ? colors.primaryText : colors.textSecondary}
          />
        ) : (
          <Ionicons
            name={isFocused ? meta.activeIcon : meta.icon}
            size={22}
            color={isFocused ? colors.primaryText : colors.textSecondary}
          />
        )}
        <Text
          style={[
            styles.tabLabel,
            {
              color: isFocused ? colors.primaryText : colors.textSecondary,
              fontWeight: isFocused ? '700' : '500',
            },
          ]}
          numberOfLines={1}
        >
          {meta.label}
        </Text>
      </TactilePressable>
    );
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.tabBarBorder,
          paddingBottom: Math.max(insets.bottom, SPACING.xs + 2),
        },
      ]}
    >
      {leftRoutes.map((route, i) => renderTab(route, i))}

      {/* Center Slot: Primary Wrench / Log Action */}
      <View style={styles.centerSlot}>
        <TactilePressable
          onPress={() => openLogServiceModal()}
          disabled={!activeBike}
          pressScale={0.88}
          haptic="medium"
          accessibilityRole="button"
          accessibilityLabel="Log motorcycle service"
          style={[
            styles.centerActionBtn,
            {
              backgroundColor: !activeBike
                ? colors.surfaceSecondary
                : colors.primary,
              borderColor: colors.background,
            },
          ]}
        >
          <Ionicons
            name="construct"
            size={22}
            color={activeBike ? colors.onPrimary : colors.textTertiary}
          />
        </TactilePressable>
      </View>

      {rightRoutes.map((route, i) => renderTab(route, i + 2))}
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const segments = useSegments();
  const isUnitTab = segments[segments.length - 1] === 'bikes';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {!isUnitTab ? <TopBikeHeader /> : null}
      <View style={styles.tabsWrap}>
        <Tabs
          screenOptions={{ headerShown: false }}
          tabBar={(props) => <WheelbaseTabBar {...props} />}
        >
          <Tabs.Screen name="index" options={{ title: 'Garage' }} />
          <Tabs.Screen name="history" options={{ title: 'History' }} />
          <Tabs.Screen name="upgrades" options={{ title: 'Upgrades' }} />
          <Tabs.Screen name="bikes" options={{ title: 'Unit' }} />
        </Tabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabsWrap: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingHorizontal: SPACING.xs,
    paddingTop: 2,
  },
  tabItem: {
    flex: 1,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    position: 'relative',
    paddingTop: 4,
  },
  activeUnderline: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 2.5,
    borderRadius: 2,
  },
  tabLabel: {
    fontSize: 10,
    letterSpacing: 0.1,
  },
  centerSlot: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerActionBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
});
