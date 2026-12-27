import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGarage } from '../context/GarageContext';
import { RADIUS, SPACING } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { BikeAvatar } from './BikeAvatar';
import { AlertsSheet } from './modals/AlertsSheet';

export function TopBikeHeader() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { activeBike, maintenanceItems, openBikeSwitcher } = useGarage();
  const [alertsOpen, setAlertsOpen] = useState(false);

  const alertStats = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    for (const item of maintenanceItems) {
      if (item.status === 'overdue') overdue++;
      else if (item.status === 'due_soon') dueSoon++;
    }
    return { overdue, dueSoon, total: overdue + dueSoon };
  }, [maintenanceItems]);

  const typeLabel = activeBike
    ? activeBike.type === 'scooter'
      ? 'Scooter'
      : 'Manual'
    : '';

  const handleAlertsPress = () => {
    Haptics.selectionAsync().catch(() => {});
    setAlertsOpen(true);
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + SPACING.xs + 2,
          backgroundColor: colors.chrome,
          borderBottomColor: colors.border,
        },
      ]}
    >
      {/* Left: Brand Emblem + Active Bike Switcher */}
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          openBikeSwitcher();
        }}
        accessibilityRole="button"
        accessibilityLabel="Switch active motorcycle"
        style={({ pressed }) => [
          styles.brandSwitcher,
          { opacity: pressed ? 0.76 : 1 },
        ]}
      >
        <BikeAvatar
          photoUri={activeBike?.photo_uri}
          size={36}
          active
          borderWidth={2}
          backgroundColor={colors.surface}
        />
        <View style={styles.brandTextWrap}>
          <View style={styles.nameRow}>
            <Text
              style={[styles.bikeName, { color: colors.text }]}
              numberOfLines={1}
            >
              {activeBike ? activeBike.name : 'ALAGA'}
            </Text>
            <Ionicons
              name="chevron-down"
              size={14}
              color={colors.textSecondary}
            />
          </View>
          <Text
            style={[styles.bikeSub, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {activeBike ? `${typeLabel} · Garage` : 'Add your first bike'}
          </Text>
        </View>
      </Pressable>

      {/* Right: Notes + Search + Alerts Bell */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push('/notes');
          }}
          accessibilityRole="button"
          accessibilityLabel="Open Notes"
          style={({ pressed }) => [
            styles.iconBtn,
            {
              backgroundColor: pressed ? colors.surfaceSecondary : 'transparent',
            },
          ]}
        >
          <Ionicons
            name="document-text-outline"
            size={21}
            color={colors.text}
          />
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push('/(tabs)/history');
          }}
          accessibilityRole="button"
          accessibilityLabel="Search service history"
          style={({ pressed }) => [
            styles.iconBtn,
            {
              backgroundColor: pressed ? colors.surfaceSecondary : 'transparent',
            },
          ]}
        >
          <Ionicons name="search-outline" size={21} color={colors.text} />
        </Pressable>

        <Pressable
          onPress={handleAlertsPress}
          accessibilityRole="button"
          accessibilityLabel="Maintenance alerts summary"
          style={({ pressed }) => [
            styles.iconBtn,
            {
              backgroundColor: pressed ? colors.surfaceSecondary : 'transparent',
            },
          ]}
        >
          <Ionicons
            name="notifications-outline"
            size={21}
            color={colors.text}
          />
          {alertStats.total > 0 ? (
            <View
              style={[
                styles.alertDot,
                {
                  backgroundColor:
                    alertStats.overdue > 0 ? colors.overdue : colors.dueSoon,
                  borderColor: colors.chrome,
                },
              ]}
            />
          ) : null}
        </Pressable>
      </View>
      <AlertsSheet visible={alertsOpen} onClose={() => setAlertsOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md + 2,
    paddingBottom: SPACING.sm + 2,
    borderBottomWidth: 1,
    gap: SPACING.sm,
  },
  brandSwitcher: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  brandTextWrap: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bikeName: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  bikeSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  alertDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
});
