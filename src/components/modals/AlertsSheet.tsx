import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGarage } from '../../context/GarageContext';
import { RADIUS, SPACING } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { formatKm } from '../../utils/formatters';
import { formatRemainingSummary } from '../../utils/maintenanceStatus';
import { BottomSheetModal } from '../BottomSheetModal';
import { PrimaryButton } from '../FormPrimitives';
import { MaintenanceStatusBadge } from '../StatusBadge';

interface AlertsSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AlertsSheet({ visible, onClose }: AlertsSheetProps) {
  const { colors } = useTheme();
  const { activeBike, maintenanceItems, openLogServiceModal } = useGarage();

  const { overdueItems, dueSoonItems, goodCount } = useMemo(() => {
    const overdue = maintenanceItems.filter((i) => i.status === 'overdue');
    const dueSoon = maintenanceItems.filter((i) => i.status === 'due_soon');
    const good = maintenanceItems.filter((i) => i.status === 'good').length;
    return { overdueItems: overdue, dueSoonItems: dueSoon, goodCount: good };
  }, [maintenanceItems]);

  const urgentItems = useMemo(
    () => [...overdueItems, ...dueSoonItems],
    [overdueItems, dueSoonItems]
  );

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Maintenance Alerts"
      subtitle={
        activeBike
          ? `${activeBike.name} · ${formatKm(activeBike.odometer_km)}`
          : undefined
      }
    >
      {/* Status Summary Pills */}
      <View style={styles.summaryRow}>
        <View
          style={[styles.summaryPill, { backgroundColor: colors.overdueSoft }]}
        >
          <Text style={[styles.summaryNum, { color: colors.overdue }]}>
            {overdueItems.length}
          </Text>
          <Text style={[styles.summaryLbl, { color: colors.overdue }]}>
            Overdue
          </Text>
        </View>

        <View
          style={[styles.summaryPill, { backgroundColor: colors.dueSoonSoft }]}
        >
          <Text style={[styles.summaryNum, { color: colors.dueSoonText }]}>
            {dueSoonItems.length}
          </Text>
          <Text style={[styles.summaryLbl, { color: colors.dueSoonText }]}>
            Due Soon
          </Text>
        </View>

        <View
          style={[styles.summaryPill, { backgroundColor: colors.goodSoft }]}
        >
          <Text style={[styles.summaryNum, { color: colors.good }]}>
            {goodCount}
          </Text>
          <Text style={[styles.summaryLbl, { color: colors.good }]}>Good</Text>
        </View>
      </View>

      {urgentItems.length === 0 ? (
        <View
          style={[
            styles.allGoodBox,
            {
              backgroundColor: colors.inputBackground,
              borderColor: colors.border,
            },
          ]}
        >
          <View
            style={[styles.allGoodIcon, { backgroundColor: colors.goodSoft }]}
          >
            <Ionicons name="checkmark-done" size={26} color={colors.good} />
          </View>
          <Text style={[styles.allGoodTitle, { color: colors.text }]}>
            All Systems Good
          </Text>
          <Text style={[styles.allGoodSub, { color: colors.textSecondary }]}>
            {activeBike?.name ?? 'Your motorcycle'} has no overdue or due-soon
            parts. Ready to ride!
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.listCard,
            {
              backgroundColor: colors.inputBackground,
              borderColor: colors.border,
            },
          ]}
        >
          {urgentItems.map((item, idx) => {
            const statusColor =
              item.status === 'overdue' ? colors.overdue : colors.dueSoon;
            const statusSoft =
              item.status === 'overdue'
                ? colors.overdueSoft
                : colors.dueSoonSoft;

            return (
              <View
                key={item.id}
                style={[
                  styles.alertRow,
                  idx > 0 && {
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                  },
                ]}
              >
                <View style={styles.alertInfo}>
                  <View style={styles.titleRow}>
                    <Text
                      style={[styles.itemName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <MaintenanceStatusBadge status={item.status} />
                  </View>
                  <Text
                    style={[styles.itemSub, { color: statusColor }]}
                    numberOfLines={1}
                  >
                    {formatRemainingSummary(item)}
                  </Text>
                  <Text
                    style={[styles.itemMeta, { color: colors.textTertiary }]}
                    numberOfLines={1}
                  >
                    Last serviced at {formatKm(item.last_service_km)}
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                      () => {}
                    );
                    onClose();
                    openLogServiceModal({ maintenanceItem: item });
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Service ${item.name}`}
                  style={({ pressed }) => [
                    styles.fixBtn,
                    {
                      backgroundColor: statusSoft,
                      borderColor: statusColor,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="wrench-outline"
                    size={18}
                    color={statusColor}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      <PrimaryButton
        label="Done"
        onPress={onClose}
        style={{ marginTop: SPACING.lg, marginBottom: SPACING.sm }}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  summaryPill: {
    flex: 1,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: 'center',
  },
  summaryNum: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  summaryLbl: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  allGoodBox: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  allGoodIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  allGoodTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  allGoodSub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  listCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md + 2,
    paddingHorizontal: SPACING.md + 2,
    gap: SPACING.md,
  },
  alertInfo: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flexWrap: 'wrap',
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
  },
  itemSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  itemMeta: {
    fontSize: 11,
  },
  fixBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
