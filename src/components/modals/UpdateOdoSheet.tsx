import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDialog } from '../../context/DialogContext';
import { useGarage } from '../../context/GarageContext';
import { updateBikeOdometer } from '../../db/repository';
import { RADIUS, SPACING } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import {
  formatKm,
  formatNumber,
  parseNonNegativeInt,
} from '../../utils/formatters';
import { BottomSheetModal } from '../BottomSheetModal';
import { FieldLabel, PrimaryButton, StyledInput } from '../FormPrimitives';

const QUICK_DELTAS = [50, 100, 250, 500];

export function UpdateOdoSheet() {
  const { colors } = useTheme();
  const { showDialog } = useDialog();
  const { activeBike, isOdoModalOpen, closeOdoModal, refreshAll } = useGarage();
  const [odoText, setOdoText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOdoModalOpen && activeBike) {
      setOdoText(String(activeBike.odometer_km));
    }
  }, [isOdoModalOpen, activeBike]);

  const handleQuickAdd = (delta: number) => {
    const current = parseInt(odoText.replace(/[^0-9]/g, ''), 10) || 0;
    setOdoText(String(current + delta));
    Haptics.selectionAsync().catch(() => {});
  };

  const commitOdo = async (parsed: number) => {
    if (!activeBike) return;
    setSaving(true);
    try {
      await updateBikeOdometer(activeBike.id, parsed);
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      await refreshAll();
      closeOdoModal();
    } catch {
      showDialog({
        title: 'Save Failed',
        message: 'Unable to update odometer. Please try again.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!activeBike) return;
    const parsed = parseNonNegativeInt(odoText);
    if (parsed === null) {
      showDialog({
        title: 'Invalid Odometer',
        message:
          'Please enter a valid whole number for kilometers (0 or higher).',
        tone: 'warning',
      });
      return;
    }

    if (parsed < activeBike.odometer_km) {
      showDialog({
        title: 'Lower Odometer Reading',
        message: `New reading (${formatKm(parsed)}) is lower than current (${formatKm(activeBike.odometer_km)}). Lowering it can affect due reminders. Continue?`,
        tone: 'warning',
        actions: [
          { label: 'Cancel', style: 'cancel' },
          { label: 'Update Anyway', onPress: () => commitOdo(parsed) },
        ],
      });
      return;
    }

    const jump = parsed - activeBike.odometer_km;
    if (jump > 5000) {
      showDialog({
        title: 'Large Odometer Jump',
        message: `You're adding +${formatNumber(jump)} km in one update (${formatKm(activeBike.odometer_km)} → ${formatKm(parsed)}). Double-check for an extra digit.`,
        tone: 'warning',
        actions: [
          { label: 'Fix Value', style: 'cancel' },
          { label: 'Save Anyway', onPress: () => commitOdo(parsed) },
        ],
      });
      return;
    }

    await commitOdo(parsed);
  };

  const parsedPreview = parseNonNegativeInt(odoText);
  const deltaKm =
    activeBike && parsedPreview !== null
      ? parsedPreview - activeBike.odometer_km
      : null;

  return (
    <BottomSheetModal
      visible={isOdoModalOpen}
      onClose={closeOdoModal}
      title="Update Odometer"
      subtitle={
        activeBike
          ? `${activeBike.name} · Current: ${formatKm(activeBike.odometer_km)}`
          : undefined
      }
    >
      <View style={styles.form}>
        <View>
          <FieldLabel label="New Odometer Reading" hint="in km" />
          <StyledInput
            value={odoText}
            onChangeText={setOdoText}
            keyboardType="number-pad"
            placeholder="e.g. 12500"
            style={styles.bigInput}
            selectTextOnFocus
          />
          {deltaKm !== null && deltaKm !== 0 ? (
            <Text
              style={[
                styles.deltaHint,
                {
                  color:
                    deltaKm > 5000
                      ? colors.dueSoon
                      : deltaKm < 0
                      ? colors.overdue
                      : colors.good,
                },
              ]}
            >
              {deltaKm > 0
                ? `+${formatNumber(deltaKm)} km since last update`
                : `${formatNumber(deltaKm)} km (lower than current)`}
            </Text>
          ) : null}
        </View>

        <View>
          <FieldLabel label="Quick Add" />
          <View style={styles.chipRow}>
            {QUICK_DELTAS.map((delta) => (
              <Pressable
                key={delta}
                onPress={() => handleQuickAdd(delta)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: colors.primarySoft,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: colors.primaryText }]}>
                  +{delta} km
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <PrimaryButton
          label={saving ? 'Saving...' : 'Save Odometer'}
          onPress={handleSave}
          disabled={saving}
          style={{ marginTop: SPACING.sm }}
        />
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: SPACING.lg,
  },
  bigInput: {
    fontSize: 24,
    fontWeight: '700',
    minHeight: 56,
  },
  deltaHint: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  chip: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
