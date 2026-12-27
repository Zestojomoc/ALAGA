import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RADIUS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { MaintenanceStatusLevel, UpgradeStatus } from '../types/models';
import { getStatusLabel } from '../utils/maintenanceStatus';

export function MaintenanceStatusBadge({
  status,
}: {
  status: MaintenanceStatusLevel;
}) {
  const { colors } = useTheme();

  const palette = {
    good: { fg: colors.good, dot: colors.good, bg: colors.goodSoft },
    due_soon: {
      fg: colors.dueSoonText,
      dot: colors.dueSoon,
      bg: colors.dueSoonSoft,
    },
    overdue: { fg: colors.overdue, dot: colors.overdue, bg: colors.overdueSoft },
  }[status];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <View style={[styles.dot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.label, { color: palette.fg }]}>
        {getStatusLabel(status)}
      </Text>
    </View>
  );
}

export function UpgradeStatusBadge({ status }: { status: UpgradeStatus }) {
  const { colors } = useTheme();

  const map = {
    planned: {
      label: 'Planned',
      fg: colors.primaryText,
      bg: colors.primarySoft,
    },
    bought: {
      label: 'Bought',
      fg: colors.dueSoonText,
      bg: colors.dueSoonSoft,
    },
    installed: { label: 'Installed', fg: colors.good, bg: colors.goodSoft },
  }[status];

  return (
    <View style={[styles.badge, { backgroundColor: map.bg }]}>
      <Text style={[styles.label, { color: map.fg }]}>{map.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
