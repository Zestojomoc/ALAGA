import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EditServiceLogSheet } from '../../src/components/modals/EditServiceLogSheet';
import { useDialog } from '../../src/context/DialogContext';
import { useGarage } from '../../src/context/GarageContext';
import { deleteServiceLog } from '../../src/db/repository';
import { RADIUS, SPACING } from '../../src/theme/colors';
import { useTheme } from '../../src/theme/ThemeContext';
import { ServiceLog } from '../../src/types/models';
import {
  formatDisplayDate,
  formatKm,
  formatPhp,
} from '../../src/utils/formatters';

type HistorySubTab = 'all_logs' | 'by_part';

export default function HistoryScreen() {
  const { colors } = useTheme();
  const { showDialog } = useDialog();
  const { bikes, activeBike, serviceLogs, refreshAll } = useGarage();

  const [subTab, setSubTab] = useState<HistorySubTab>('all_logs');
  const [searchQuery, setSearchQuery] = useState('');
  const [bikeFilter, setBikeFilter] = useState<'active' | 'all' | number>(
    'active'
  );
  const [serviceTypeFilter, setServiceTypeFilter] = useState<string>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<number | null>(null);
  const [editingLog, setEditingLog] = useState<ServiceLog | null>(null);

  const handleToggleExpand = (logId: number) => {
    Haptics.selectionAsync().catch(() => {});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedLogId((prev) => (prev === logId ? null : logId));
  };

  const handleQuickDelete = (log: ServiceLog) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    showDialog({
      title: 'Delete Service Log',
      message: `Remove "${log.title}" from your service history?`,
      tone: 'destructive',
      actions: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              LayoutAnimation.configureNext(
                LayoutAnimation.Presets.easeInEaseOut
              );
              await deleteServiceLog(log.id);
              setExpandedLogId(null);
              await refreshAll();
            } catch {
              showDialog({
                title: 'Delete Failed',
                message: 'Unable to delete this service log.',
                tone: 'warning',
              });
            }
          },
        },
      ],
    });
  };

  useEffect(() => {
    if (
      typeof bikeFilter === 'number' &&
      !bikes.some((b) => b.id === bikeFilter)
    ) {
      setBikeFilter('active');
      setServiceTypeFilter('ALL');
    }
  }, [bikes, bikeFilter]);

  const bikeFilteredLogs = useMemo(() => {
    if (bikeFilter === 'all') return serviceLogs;
    const targetBikeId =
      bikeFilter === 'active' ? activeBike?.id : bikeFilter;
    if (!targetBikeId) return [];
    return serviceLogs.filter((l) => l.bike_id === targetBikeId);
  }, [serviceLogs, bikeFilter, activeBike]);

  const serviceTypes = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const log of bikeFilteredLogs) {
      const trimmed = log.title.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!byKey.has(key)) {
        byKey.set(key, trimmed);
      }
    }
    return Array.from(byKey.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [bikeFilteredLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bikeFilteredLogs.filter((l) => {
      if (
        serviceTypeFilter !== 'ALL' &&
        l.title.trim().toLowerCase() !== serviceTypeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.shop_name.toLowerCase().includes(q) ||
        l.notes.toLowerCase().includes(q) ||
        (l.bike_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [bikeFilteredLogs, serviceTypeFilter, searchQuery]);

  const groupedByPart = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        title: string;
        count: number;
        totalPhp: number;
        lastDate: string;
        lastOdo: number;
      }
    >();

    for (const log of filteredLogs) {
      const displayTitle = log.title.trim() || 'Service';
      const key = displayTitle.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          title: displayTitle,
          count: 1,
          totalPhp: Number(log.cost_php) || 0,
          lastDate: log.service_date,
          lastOdo: log.odometer_km,
        });
      } else {
        existing.count += 1;
        existing.totalPhp += Number(log.cost_php) || 0;
        if (log.service_date > existing.lastDate) {
          existing.lastDate = log.service_date;
          existing.lastOdo = log.odometer_km;
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalPhp - a.totalPhp);
  }, [filteredLogs]);

  const totalSpent = useMemo(
    () => filteredLogs.reduce((sum, l) => sum + (Number(l.cost_php) || 0), 0),
    [filteredLogs]
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Underline Sub-Tabs (Wheelbase Style) */}
      <View
        style={[
          styles.subTabBar,
          {
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        {(
          [
            { key: 'all_logs', label: 'All Logs' },
            { key: 'by_part', label: 'By Part' },
          ] as { key: HistorySubTab; label: string }[]
        ).map((tab) => {
          const active = subTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setSubTab(tab.key)}
              style={styles.subTabBtn}
            >
              <Text
                style={[
                  styles.subTabText,
                  {
                    color: active ? colors.text : colors.textSecondary,
                    fontWeight: active ? '800' : '600',
                  },
                ]}
              >
                {tab.label}
              </Text>
              <View
                style={[
                  styles.subTabIndicator,
                  {
                    backgroundColor: active ? colors.primary : 'transparent',
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {/* Dark Search Bar */}
        <View style={styles.controlsWrap}>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons
              name="search-outline"
              size={18}
              color={colors.textSecondary}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search service, shop, or notes..."
              placeholderTextColor={colors.textTertiary}
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityLabel="Clear search"
              >
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>
            ) : null}
          </View>

          {/* Horizontal Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <FilterChip
              label={activeBike ? `Active (${activeBike.name})` : 'Active Bike'}
              selected={bikeFilter === 'active'}
              onPress={() => {
                setBikeFilter('active');
                setServiceTypeFilter('ALL');
              }}
            />
            <FilterChip
              label="All Bikes"
              selected={bikeFilter === 'all'}
              onPress={() => {
                setBikeFilter('all');
                setServiceTypeFilter('ALL');
              }}
            />
            {bikes.length > 1
              ? bikes
                  .filter((b) => b.id !== activeBike?.id)
                  .map((b) => (
                    <FilterChip
                      key={b.id}
                      label={b.name}
                      selected={bikeFilter === b.id}
                      onPress={() => {
                        setBikeFilter(b.id);
                        setServiceTypeFilter('ALL');
                      }}
                    />
                  ))
              : null}
            {serviceTypes.map((type) => (
              <FilterChip
                key={type.key}
                label={type.label}
                selected={serviceTypeFilter === type.key}
                onPress={() =>
                  setServiceTypeFilter(
                    serviceTypeFilter === type.key ? 'ALL' : type.key
                  )
                }
              />
            ))}
          </ScrollView>

          {/* Compact Spend Summary Strip */}
          <View
            style={[
              styles.spendStrip,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.spendLabel, { color: colors.textSecondary }]}>
              FILTERED SPEND ({filteredLogs.length}{' '}
              {filteredLogs.length === 1 ? 'log' : 'logs'})
            </Text>
            <Text style={[styles.spendValue, { color: colors.primaryText }]}>
              {formatPhp(totalSpent)}
            </Text>
          </View>
        </View>

        {/* Content */}
        {filteredLogs.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons
              name="receipt-outline"
              size={34}
              color={colors.textTertiary}
            />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No Matching Logs
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Try clearing your search or log a new service using the wrench
              button below.
            </Text>
          </View>
        ) : subTab === 'all_logs' ? (
          <View
            style={[
              styles.flatList,
              {
                borderTopColor: colors.separator,
                borderBottomColor: colors.separator,
              },
            ]}
          >
            {filteredLogs.map((log, idx) => {
              const isExpanded = expandedLogId === log.id;
              return (
                <View
                  key={log.id}
                  style={[
                    idx > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: colors.separator,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() => handleToggleExpand(log.id)}
                    style={({ pressed }) => [
                      styles.logRow,
                      { opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <View
                      style={[
                        styles.railDot,
                        { backgroundColor: colors.primary },
                      ]}
                    />

                    <View style={styles.rowCenter}>
                      <View style={styles.rowTop}>
                        <Text
                          style={[styles.logTitle, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {log.title}
                        </Text>
                        <Text
                          style={[
                            styles.logCost,
                            { color: colors.primaryText },
                          ]}
                        >
                          {formatPhp(log.cost_php)}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.logMeta,
                          { color: colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {formatDisplayDate(log.service_date)} ·{' '}
                        {formatKm(log.odometer_km)}
                        {bikeFilter === 'all' && log.bike_name
                          ? ` · ${log.bike_name}`
                          : ''}
                      </Text>

                      {!isExpanded && (log.shop_name || log.notes) ? (
                        <Text
                          style={[
                            styles.logNotes,
                            { color: colors.textTertiary },
                          ]}
                          numberOfLines={1}
                        >
                          {[log.shop_name, log.notes]
                            .filter(Boolean)
                            .join(' — ')}
                        </Text>
                      ) : null}
                    </View>

                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={colors.textTertiary}
                      style={{ marginTop: 3 }}
                    />
                  </Pressable>

                  {isExpanded ? (
                    <View
                      style={[
                        styles.expandedBody,
                        {
                          backgroundColor: colors.surface,
                          borderTopColor: colors.separator,
                        },
                      ]}
                    >
                      {log.shop_name ? (
                        <View style={styles.expandedDetailRow}>
                          <Ionicons
                            name="storefront-outline"
                            size={15}
                            color={colors.primaryText}
                          />
                          <Text
                            style={[
                              styles.expandedDetailText,
                              { color: colors.text },
                            ]}
                          >
                            {log.shop_name}
                          </Text>
                        </View>
                      ) : null}

                      {log.notes ? (
                        <View style={styles.expandedDetailRow}>
                          <Ionicons
                            name="document-text-outline"
                            size={15}
                            color={colors.textSecondary}
                          />
                          <Text
                            style={[
                              styles.expandedDetailText,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {log.notes}
                          </Text>
                        </View>
                      ) : (
                        <Text
                          style={[
                            styles.expandedEmptyNote,
                            { color: colors.textTertiary },
                          ]}
                        >
                          No mechanic notes saved for this service.
                        </Text>
                      )}

                      <View style={styles.expandedActions}>
                        <Pressable
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setEditingLog(log);
                          }}
                          style={({ pressed }) => [
                            styles.expandedActionBtn,
                            {
                              backgroundColor: colors.primarySoft,
                              borderColor: colors.primary,
                              opacity: pressed ? 0.75 : 1,
                            },
                          ]}
                        >
                          <Ionicons
                            name="create-outline"
                            size={15}
                            color={colors.primaryText}
                          />
                          <Text
                            style={[
                              styles.expandedActionText,
                              { color: colors.primaryText },
                            ]}
                          >
                            Edit
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleQuickDelete(log)}
                          style={({ pressed }) => [
                            styles.expandedActionBtn,
                            {
                              backgroundColor: colors.overdueSoft,
                              borderColor: colors.overdue,
                              opacity: pressed ? 0.75 : 1,
                            },
                          ]}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={15}
                            color={colors.overdue}
                          />
                          <Text
                            style={[
                              styles.expandedActionText,
                              { color: colors.overdue },
                            ]}
                          >
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <View
            style={[
              styles.flatList,
              {
                borderTopColor: colors.separator,
                borderBottomColor: colors.separator,
              },
            ]}
          >
            {groupedByPart.map((group, idx) => (
              <Pressable
                key={group.key}
                onPress={() => {
                  setServiceTypeFilter(group.key);
                  setSubTab('all_logs');
                }}
                style={({ pressed }) => [
                  styles.partRow,
                  idx > 0 && {
                    borderTopWidth: 1,
                    borderTopColor: colors.separator,
                  },
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.logTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {group.title}
                  </Text>
                  <Text
                    style={[styles.logMeta, { color: colors.textSecondary }]}
                  >
                    {group.count} {group.count === 1 ? 'service' : 'services'} ·
                    Last {formatDisplayDate(group.lastDate)} (
                    {formatKm(group.lastOdo)})
                  </Text>
                </View>

                <View style={styles.partRight}>
                  <Text
                    style={[styles.logCost, { color: colors.primaryText }]}
                  >
                    {formatPhp(group.totalPhp)}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.textTertiary}
                  />
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <EditServiceLogSheet
        log={editingLog}
        onClose={() => setEditingLog(null)}
        onSaved={refreshAll}
      />
    </View>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          {
            color: selected ? colors.primaryText : colors.textSecondary,
            fontWeight: selected ? '700' : '600',
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  subTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  subTabBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  subTabText: {
    fontSize: 14,
    letterSpacing: -0.1,
  },
  subTabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 24,
    right: 24,
    height: 2.5,
    borderRadius: 2,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  controlsWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
    gap: SPACING.sm + 2,
  },
  searchBox: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
  },
  chipRow: {
    gap: SPACING.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 12,
  },
  spendStrip: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spendLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  spendValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  flatList: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: SPACING.md + 2,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  railDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  rowCenter: {
    flex: 1,
    gap: 2,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  logTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  logCost: {
    fontSize: 15,
    fontWeight: '800',
  },
  logMeta: {
    fontSize: 12,
  },
  logNotes: {
    fontSize: 12,
    marginTop: 2,
  },
  expandedBody: {
    paddingHorizontal: SPACING.lg + 20,
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: SPACING.sm + 2,
  },
  expandedDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  expandedDetailText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  expandedEmptyNote: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  expandedActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
  },
  expandedActionBtn: {
    minHeight: 38,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  expandedActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  partRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md + 4,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  partRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyWrap: {
    padding: SPACING.xxl + 8,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
