import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDialog } from '../../context/DialogContext';
import { deleteServiceLog, updateServiceLog } from '../../db/repository';
import { SPACING } from '../../theme/colors';
import { ServiceLog } from '../../types/models';
import {
  getTodayISO,
  isValidISODate,
  parseNonNegativeFloat,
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

interface EditServiceLogSheetProps {
  log: ServiceLog | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EditServiceLogSheet({
  log,
  onClose,
  onSaved,
}: EditServiceLogSheetProps) {
  const { showDialog } = useDialog();
  const [title, setTitle] = useState('');
  const [serviceDate, setServiceDate] = useState('');
  const [odometerKm, setOdometerKm] = useState('');
  const [costPhp, setCostPhp] = useState('');
  const [shopName, setShopName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (log) {
      setTitle(log.title);
      setServiceDate(log.service_date);
      setOdometerKm(String(log.odometer_km));
      setCostPhp(String(log.cost_php));
      setShopName(log.shop_name);
      setNotes(log.notes);
    }
  }, [log]);

  const handleSave = async () => {
    if (!log) return;
    if (!title.trim()) {
      showDialog({
        title: 'Missing Title',
        message: 'Please enter a service title.',
        tone: 'warning',
      });
      return;
    }

    const parsedOdo = parseNonNegativeInt(odometerKm);
    const parsedCost = parseNonNegativeFloat(costPhp);
    if (parsedOdo === null) {
      showDialog({
        title: 'Invalid Odometer',
        message: 'Enter a valid non-negative kilometer value.',
        tone: 'warning',
      });
      return;
    }
    if (parsedCost === null) {
      showDialog({
        title: 'Invalid Cost',
        message: 'Enter a valid non-negative peso amount.',
        tone: 'warning',
      });
      return;
    }

    const trimmedDate = serviceDate.trim();
    if (trimmedDate && !isValidISODate(trimmedDate)) {
      showDialog({
        title: 'Invalid Date',
        message: 'Enter a valid date in YYYY-MM-DD format.',
        tone: 'warning',
      });
      return;
    }
    const cleanDate = trimmedDate || getTodayISO();

    setSaving(true);
    try {
      await updateServiceLog(log.id, {
        title: title.trim(),
        service_date: cleanDate,
        odometer_km: parsedOdo,
        cost_php: parsedCost,
        shop_name: shopName,
        notes,
      });
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      await onSaved();
      onClose();
    } catch {
      showDialog({
        title: 'Save Failed',
        message: 'Unable to update service log.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!log) return;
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
              await deleteServiceLog(log.id);
              await onSaved();
              onClose();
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

  return (
    <BottomSheetModal
      visible={Boolean(log)}
      onClose={onClose}
      title="Edit Service Log"
      subtitle={log?.bike_name}
    >
      <View style={styles.form}>
        <View>
          <FieldLabel label="Service / Part" />
          <StyledInput value={title} onChangeText={setTitle} />
        </View>

        <View style={styles.row}>
          <View style={styles.half}>
            <FieldLabel label="Odometer (km)" />
            <StyledInput
              value={odometerKm}
              onChangeText={setOdometerKm}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.half}>
            <FieldLabel label="Cost (₱)" />
            <StyledInput
              value={costPhp}
              onChangeText={setCostPhp}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <DatePickerField
          label="Service Date"
          value={serviceDate}
          onChange={setServiceDate}
        />

        <View>
          <FieldLabel label="Shop / Mechanic" />
          <StyledInput value={shopName} onChangeText={setShopName} />
        </View>

        <View>
          <FieldLabel label="Notes" />
          <StyledInput value={notes} onChangeText={setNotes} multiline />
        </View>

        <PrimaryButton
          label={saving ? 'Saving...' : 'Save Changes'}
          onPress={handleSave}
          disabled={saving}
        />
        <SecondaryButton
          label="Delete Log"
          onPress={handleDelete}
          destructive
        />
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
