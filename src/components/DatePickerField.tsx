import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { RADIUS, SPACING } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  addDaysISO,
  formatDisplayDate,
  getTodayISO,
  parseISODate,
} from '../utils/formatters';
import { FieldLabel } from './FormPrimitives';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toISODate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

interface DatePickerFieldProps {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  showQuickChips?: boolean;
}

export function DatePickerField({
  label,
  value,
  onChange,
  showQuickChips = false,
}: DatePickerFieldProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const safeValue = value || getTodayISO();
  const initialDate = parseISODate(safeValue);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const todayISO = getTodayISO();
  const yesterdayISO = addDaysISO(todayISO, -1);

  const handleOpen = () => {
    Haptics.selectionAsync().catch(() => {});
    const d = parseISODate(safeValue);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setOpen(true);
  };

  const handlePrevMonth = () => {
    Haptics.selectionAsync().catch(() => {});
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    Haptics.selectionAsync().catch(() => {});
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectISO = (iso: string) => {
    Haptics.selectionAsync().catch(() => {});
    onChange(iso);
    setOpen(false);
  };

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  return (
    <View>
      <FieldLabel label={label} />

      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={`Choose ${label}`}
        style={({ pressed }) => [
          styles.fieldBtn,
          {
            backgroundColor: colors.inputBackground,
            borderColor: colors.border,
            opacity: pressed ? 0.78 : 1,
          },
        ]}
      >
        <View style={styles.fieldLeft}>
          <Ionicons
            name="calendar-outline"
            size={18}
            color={colors.primaryText}
          />
          <Text style={[styles.fieldText, { color: colors.text }]}>
            {formatDisplayDate(safeValue)}
          </Text>
        </View>
        <Ionicons
          name="chevron-down"
          size={16}
          color={colors.textSecondary}
        />
      </Pressable>

      {showQuickChips ? (
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(todayISO);
            }}
            hitSlop={6}
            style={[
              styles.quickPill,
              {
                backgroundColor:
                  safeValue === todayISO
                    ? colors.primarySoft
                    : colors.inputBackground,
                borderColor:
                  safeValue === todayISO ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.quickText,
                {
                  color:
                    safeValue === todayISO
                      ? colors.primaryText
                      : colors.textSecondary,
                },
              ]}
            >
              Today
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(yesterdayISO);
            }}
            hitSlop={6}
            style={[
              styles.quickPill,
              {
                backgroundColor:
                  safeValue === yesterdayISO
                    ? colors.primarySoft
                    : colors.inputBackground,
                borderColor:
                  safeValue === yesterdayISO ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.quickText,
                {
                  color:
                    safeValue === yesterdayISO
                      ? colors.primaryText
                      : colors.textSecondary,
                },
              ]}
            >
              Yesterday
            </Text>
          </Pressable>
        </View>
      ) : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
            onPress={() => setOpen(false)}
          />

          <View
            style={[
              styles.calendarCard,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            {/* Month Navigation */}
            <View style={styles.calHeader}>
              <Pressable
                onPress={handlePrevMonth}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                style={({ pressed }) => [
                  styles.navBtn,
                  {
                    backgroundColor: colors.inputBackground,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="chevron-back"
                  size={18}
                  color={colors.text}
                />
              </Pressable>

              <Text style={[styles.monthTitle, { color: colors.text }]}>
                {MONTH_NAMES[viewMonth]} {viewYear}
              </Text>

              <Pressable
                onPress={handleNextMonth}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                style={({ pressed }) => [
                  styles.navBtn,
                  {
                    backgroundColor: colors.inputBackground,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.text}
                />
              </Pressable>
            </View>

            {/* Weekday Header */}
            <View style={styles.weekRow}>
              {WEEKDAYS.map((day) => (
                <Text
                  key={day}
                  style={[styles.weekLabel, { color: colors.textTertiary }]}
                >
                  {day}
                </Text>
              ))}
            </View>

            {/* Day Grid */}
            <View style={styles.daysGrid}>
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const iso = toISODate(viewYear, viewMonth, day);
                const isSelected = iso === safeValue;
                const isToday = iso === todayISO;

                return (
                  <Pressable
                    key={iso}
                    onPress={() => handleSelectISO(iso)}
                    style={({ pressed }) => [
                      styles.dayCell,
                      { opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <View
                      style={[
                        styles.dayCircle,
                        isSelected && { backgroundColor: colors.primary },
                        !isSelected &&
                          isToday && {
                            borderWidth: 1.5,
                            borderColor: colors.primary,
                          },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNum,
                          {
                            color: isSelected
                              ? colors.onPrimary
                              : isToday
                              ? colors.primaryText
                              : colors.text,
                            fontWeight: isSelected || isToday ? '800' : '600',
                          },
                        ]}
                      >
                        {day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Footer */}
            <View
              style={[styles.calFooter, { borderTopColor: colors.separator }]}
            >
              <Pressable
                onPress={() => handleSelectISO(todayISO)}
                style={({ pressed }) => [
                  styles.footerBtn,
                  {
                    backgroundColor: colors.primarySoft,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text
                  style={[styles.footerBtnText, { color: colors.primaryText }]}
                >
                  Jump to Today
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setOpen(false)}
                style={({ pressed }) => [
                  styles.footerBtn,
                  {
                    backgroundColor: colors.inputBackground,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Text style={[styles.footerBtnText, { color: colors.text }]}>
                  Cancel
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  fieldText: {
    fontSize: 15,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  quickPill: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  calendarCard: {
    width: '100%',
    maxWidth: 356,
    borderRadius: 22,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontSize: 14,
  },
  calFooter: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  footerBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
