import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TactilePressable } from '../../src/components/TactilePressable';
import { TrackedPartRow } from '../../src/components/TrackedPartRow';
import { useGarage } from '../../src/context/GarageContext';
import { RADIUS, SPACING } from '../../src/theme/colors';
import { useTheme } from '../../src/theme/ThemeContext';
import { formatNumber, formatPhp } from '../../src/utils/formatters';

export default function GarageScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const {
    isLoading,
    activeBike,
    maintenanceItems,
    serviceLogs,
    openOdoModal,
    openLogServiceModal,
  } = useGarage();

  const statusSummary = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    for (const item of maintenanceItems) {
      if (item.status === 'overdue') overdue++;
      else if (item.status === 'due_soon') dueSoon++;
    }

    const parts: string[] = [];
    if (overdue > 0) parts.push(`${overdue} overdue`);
    if (dueSoon > 0) parts.push(`${dueSoon} due soon`);

    const label =
      parts.length > 0
        ? parts.join(' · ')
        : `${maintenanceItems.length} ${
            maintenanceItems.length === 1 ? 'part' : 'parts'
          } healthy`;

    const dotColor =
      overdue > 0
        ? colors.overdue
        : dueSoon > 0
        ? colors.dueSoon
        : colors.good;

    return { overdue, dueSoon, label, dotColor };
  }, [maintenanceItems, colors.overdue, colors.dueSoon, colors.good]);

  const sortedTrackedItems = useMemo(() => {
    const rank = { overdue: 0, due_soon: 1, good: 2 } as const;
    return [...maintenanceItems].sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      const aKm = a.remainingKm ?? Number.POSITIVE_INFINITY;
      const bKm = b.remainingKm ?? Number.POSITIVE_INFINITY;
      if (aKm !== bKm) return aKm - bKm;
      const aDays = a.remainingDays ?? Number.POSITIVE_INFINITY;
      const bDays = b.remainingDays ?? Number.POSITIVE_INFINITY;
      return aDays - bDays;
    });
  }, [maintenanceItems]);

  const totalSpent = useMemo(() => {
    if (!activeBike) return 0;
    return serviceLogs
      .filter((l) => l.bike_id === activeBike.id)
      .reduce((sum, l) => sum + (Number(l.cost_php) || 0), 0);
  }, [serviceLogs, activeBike]);

  const openManageIntervals = () => {
    Haptics.selectionAsync().catch(() => {});
    router.push({ pathname: '/(tabs)/bikes', params: { tab: 'intervals' } });
  };

  if (isLoading) {
    return (
      <View
        style={[styles.centerWrap, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!activeBike) {
    return (
      <View
        style={[styles.centerWrap, { backgroundColor: colors.background }]}
      >
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.emptyRing,
              { borderColor: colors.primary, backgroundColor: colors.background },
            ]}
          >
            <MaterialCommunityIcons
              name="motorbike"
              size={32}
              color={colors.primary}
            />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Your Garage is Empty
          </Text>
          <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>
            Add a Scooter or Manual motorcycle to auto-seed maintenance
            intervals and track everything offline.
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/bikes')}
            style={({ pressed }) => [
              styles.emptyBtn,
              {
                backgroundColor: pressed
                  ? colors.primaryPressed
                  : colors.primary,
              },
            ]}
          >
            <Text style={[styles.emptyBtnText, { color: colors.onPrimary }]}>
              Add Motorcycle
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Side-by-Side Hero Stat Cards */}
        <View style={styles.statRow}>
          <TactilePressable
            onPress={() => openOdoModal()}
            pressScale={0.96}
            haptic="light"
            containerStyle={{ flex: 1 }}
            accessibilityRole="button"
            accessibilityLabel="Update odometer"
            style={[
              styles.statCard,
              {
                backgroundColor: colors.primary,
                borderColor: colors.primary,
              },
            ]}
          >
            <View style={styles.statCardHeader}>
              <View
                style={[
                  styles.statIconPill,
                  { backgroundColor: 'rgba(29, 35, 44, 0.12)' },
                ]}
              >
                <Ionicons
                  name="speedometer-outline"
                  size={15}
                  color="#1D232C"
                />
              </View>
              <Text
                style={[
                  styles.statLabel,
                  { color: '#1D232C', opacity: 0.85 },
                ]}
              >
                ODOMETER
              </Text>
            </View>

            <Text
              style={[styles.statValue, { color: '#1D232C' }]}
              numberOfLines={1}
            >
              {formatNumber(activeBike.odometer_km)}{' '}
              <Text style={[styles.statUnit, { color: '#1D232C' }]}>km</Text>
            </Text>

            <View style={styles.statCueRow}>
              <Text style={[styles.statCue, { color: '#1D232C' }]}>Update</Text>
              <Ionicons name="pencil-outline" size={12} color="#1D232C" />
            </View>
          </TactilePressable>

          <TactilePressable
            onPress={() => router.push('/(tabs)/history')}
            pressScale={0.96}
            haptic="light"
            containerStyle={{ flex: 1 }}
            accessibilityRole="button"
            accessibilityLabel="View total spent in History"
            style={[
              styles.statCard,
              {
                backgroundColor: colors.surface,
                borderColor: 'rgba(248, 198, 30, 0.25)',
              },
            ]}
          >
            <View style={styles.statCardHeader}>
              <View
                style={[
                  styles.statIconPill,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="wallet-outline"
                  size={15}
                  color={colors.primaryText}
                />
              </View>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                TOTAL SPENT
              </Text>
            </View>

            <Text
              style={[styles.statValue, { color: colors.text }]}
              numberOfLines={1}
            >
              {formatPhp(totalSpent)}
            </Text>

            <Text style={[styles.statCue, { color: colors.primaryText }]}>
              View history →
            </Text>
          </TactilePressable>
        </View>

        {/* Full Bike Health & Tracked Services Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.statusHeaderLeft}>
              <View
                style={[
                  styles.statusHeaderDot,
                  { backgroundColor: statusSummary.dotColor },
                ]}
              />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {statusSummary.label}
              </Text>
            </View>

            <Pressable
              onPress={openManageIntervals}
              hitSlop={10}
              style={styles.headerLinkTap}
            >
              <Text
                style={[styles.headerLinkText, { color: colors.primaryText }]}
              >
                Manage →
              </Text>
            </Pressable>
          </View>

          {sortedTrackedItems.length === 0 ? (
            <Pressable
              onPress={openManageIntervals}
              style={({ pressed }) => [
                styles.statusCard,
                styles.emptyStatusBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[styles.emptyStatusText, { color: colors.textSecondary }]}
              >
                No maintenance parts tracked yet. Tap Manage to add services or
                use the center wrench button.
              </Text>
            </Pressable>
          ) : (
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              {sortedTrackedItems.map((item, idx) => (
                <TrackedPartRow
                  key={`${activeBike.id}-${item.id}`}
                  item={item}
                  showDivider={idx > 0}
                  onLogPress={(target) =>
                    openLogServiceModal({ maintenanceItem: target })
                  }
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  emptyCard: {
    width: '100%',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  emptyRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  emptyBody: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyBtn: {
    marginTop: SPACING.sm,
    minHeight: 46,
    paddingHorizontal: SPACING.xxl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  scrollContent: {
    paddingTop: SPACING.lg,
    paddingBottom: 40,
    gap: SPACING.xl,
  },
  statRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  statIconPill: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  statUnit: {
    fontSize: 13,
    fontWeight: '600',
  },
  statCueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statCue: {
    fontSize: 11,
    fontWeight: '600',
  },
  section: {
    gap: SPACING.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  statusHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  statusHeaderDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  headerLinkTap: {
    minHeight: 32,
    justifyContent: 'center',
  },
  headerLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  statusCard: {
    marginHorizontal: SPACING.lg,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyStatusBox: {
    padding: SPACING.lg,
  },
  emptyStatusText: {
    fontSize: 13,
    lineHeight: 19,
  },
});
