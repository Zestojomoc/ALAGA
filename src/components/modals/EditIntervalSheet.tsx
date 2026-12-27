import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDialog } from '../../context/DialogContext';
import {
  createMaintenanceItem,
  deleteMaintenanceItem,
  updateMaintenanceItem,
} from '../../db/repository';
import { SPACING } from '../../theme/colors';
import { MaintenanceItem } from '../../types/models';
import {
  formatKm,
  getTodayISO,
  isValidISODate,
  parseNonNegativeInt,
} from '../../utils/formatters';
import { BottomSheetModal } from '../BottomSheetModal';
import { DatePickerField } from '../DatePickerField';
import {
  FieldLabel,
  PrimaryButton,
  SecondaryButton,
  StyledInput,
} from '../FormPrimitives';

interface EditIntervalSheetProps {
  visible: boolean;
  bikeId: number | null;
  bikeOdometer: number;
  item: MaintenanceItem | null; // null => creating a new custom part
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EditIntervalSheet({
  visible,
  bikeId,
  bikeOdometer,
  item,
  onClose,
  onSaved,
}: EditIntervalSheetProps) {
  const { showDialog } = useDialog();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [intervalKm, setIntervalKm] = useState('');
  const [intervalDays, setIntervalDays] = useState('');
  const [lastKm, setLastKm] = useState('');
  const [lastDate, setLastDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (item) {
        setName(item.name);
        setCategory(item.category);
        setIntervalKm(String(item.interval_km));
        setIntervalDays(String(item.interval_days));
        setLastKm(String(item.last_service_km));
        setLastDate(item.last_service_date);
        setNotes(item.notes);
      } else {
        setName('');
        setCategory('Custom');
        setIntervalKm('3000');
        setIntervalDays('180');
        setLastKm(String(bikeOdometer));
        setLastDate(getTodayISO());
        setNotes('');
      }
    }
  }, [visible, item, bikeOdometer]);

  const commitSave = async (
    parsedIntervalKm: number,
    parsedIntervalDays: number,
    parsedLastKm: number,
    cleanDate: string
  ) => {
    if (!bikeId) return;
    setSaving(true);
    try {
      if (item) {
        await updateMaintenanceItem(item.id, {
          name: name.trim(),
          category: category.trim() || 'General',
          interval_km: parsedIntervalKm,
          interval_days: parsedIntervalDays,
          last_service_km: parsedLastKm,
          last_service_date: cleanDate,
          notes,
        });
      } else {
        await createMaintenanceItem({
          bike_id: bikeId,
          name: name.trim(),
          category: category.trim() || 'Custom',
          interval_km: parsedIntervalKm,
          interval_days: parsedIntervalDays,
          last_service_km: parsedLastKm,
          last_service_date: cleanDate,
          notes,
        });
      }

      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      await onSaved();
      onClose();
    } catch {
      showDialog({
        title: 'Save Failed',
        message: 'Unable to save maintenance interval.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!bikeId) return;
    if (!name.trim()) {
      showDialog({
        title: 'Missing Part Name',
        message: 'Enter a name for this maintenance item.',
        tone: 'warning',
      });
      return;
    }

    const parsedIntervalKm = parseNonNegativeInt(intervalKm);
    const parsedIntervalDays = parseNonNegativeInt(intervalDays);
    const parsedLastKm = parseNonNegativeInt(lastKm);

    if (
      parsedIntervalKm === null ||
      parsedIntervalDays === null ||
      parsedLastKm === null
    ) {
      showDialog({
        title: 'Invalid Number',
        message:
          'Intervals and odometer must be valid non-negative whole numbers.',
        tone: 'warning',
      });
      return;
    }

    const trimmedDate = lastDate.trim();
    if (trimmedDate && !isValidISODate(trimmedDate)) {
      showDialog({
        title: 'Invalid Date',
        message: 'Please enter a valid date in YYYY-MM-DD format.',
        tone: 'warning',
      });
      return;
    }
    const cleanDate = trimmedDate || getTodayISO();

    if (parsedLastKm > bikeOdometer) {
      showDialog({
        title: 'Last Service Exceeds Odometer',
        message: `Last service (${formatKm(parsedLastKm)}) is higher than the current bike odometer (${formatKm(bikeOdometer)}). Save anyway?`,
        tone: 'warning',
        actions: [
          { label: 'Fix Value', style: 'cancel' },
          {
            label: 'Save Anyway',
            onPress: () =>
              commitSave(
                parsedIntervalKm,
                parsedIntervalDays,
                parsedLastKm,
                cleanDate
              ),
          },
        ],
      });
      return;
    }

    await commitSave(
      parsedIntervalKm,
      parsedIntervalDays,
      parsedLastKm,
      cleanDate
    );
  };

  const handleDelete = () => {
    if (!item) return;
    showDialog({
      title: 'Delete Maintenance Item',
      message: `Remove "${item.name}" from this bike's tracker? Existing service logs will be kept.`,
      tone: 'destructive',
      actions: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMaintenanceItem(item.id);
              await onSaved();
              onClose();
            } catch {
              showDialog({
                title: 'Remove Failed',
                message: 'Unable to remove this maintenance item.',
                tone: 'warning',
              });
            }
          },
        },
      ],
    });
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={item ? 'Customize Interval' : 'Add Maintenance Part'}
      subtitle={item ? item.name : 'Track a custom part or fluid'}
    >
      <View style={styles.form}>
        <View>
          <FieldLabel label="Part / Service Name" />
          <StyledInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Air Filter, Coolant, Spark Plug"
          />
        </View>

        <View style={styles.row}>
          <View style={styles.half}>
            <FieldLabel label="Interval (km)" hint="0 = none" />
            <StyledInput
              value={intervalKm}
              onChangeText={setIntervalKm}
              keyboardType="number-pad"
              placeholder="1500"
            />
          </View>
          <View style={styles.half}>
            <FieldLabel label="Interval (days)" hint="0 = none" />
            <StyledInput
              value={intervalDays}
              onChangeText={setIntervalDays}
              keyboardType="number-pad"
              placeholder="90"
            />
          </View>
        </View>

        <View>
          <FieldLabel label="Last Service (km)" />
          <StyledInput
            value={lastKm}
            onChangeText={setLastKm}
            keyboardType="number-pad"
          />
        </View>

        <DatePickerField
          label="Last Serviced Date"
          value={lastDate}
          onChange={setLastDate}
        />

        <View>
          <FieldLabel label="Notes" hint="Specs or reminder" />
          <StyledInput value={notes} onChangeText={setNotes} multiline />
        </View>

        <PrimaryButton
          label={saving ? 'Saving...' : item ? 'Save Interval' : 'Add Part'}
          onPress={handleSave}
          disabled={saving}
        />

        {item ? (
          <SecondaryButton
            label="Remove Item"
            onPress={handleDelete}
            destructive
          />
        ) : null}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: SPACING.md + 2,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  half: {
    flex: 1,
  },
});
