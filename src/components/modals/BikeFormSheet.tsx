import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDialog } from '../../context/DialogContext';
import { createBike, deleteBike, updateBike } from '../../db/repository';
import { RADIUS, SPACING } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { Bike, BikeType } from '../../types/models';
import { pickAndSaveBikePhoto } from '../../utils/bikePhoto';
import { parseNonNegativeInt } from '../../utils/formatters';
import { BikeAvatar } from '../BikeAvatar';
import { BottomSheetModal } from '../BottomSheetModal';
import {
  FieldLabel,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  StyledInput,
} from '../FormPrimitives';

interface BikeFormSheetProps {
  visible: boolean;
  editingBike: Bike | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

const BIKE_TYPE_OPTIONS: { value: BikeType; label: string }[] = [
  { value: 'scooter', label: 'Scooter (CVT)' },
  { value: 'manual', label: 'Manual / Clutch' },
];

export function BikeFormSheet({
  visible,
  editingBike,
  onClose,
  onSaved,
}: BikeFormSheetProps) {
  const { colors } = useTheme();
  const { showDialog } = useDialog();
  const [name, setName] = useState('');
  const [makeModel, setMakeModel] = useState('');
  const [yearText, setYearText] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [type, setType] = useState<BikeType>('scooter');
  const [odometerKm, setOdometerKm] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editingBike) {
        setName(editingBike.name);
        setMakeModel(editingBike.make_model);
        setYearText(editingBike.year ? String(editingBike.year) : '');
        setPlateNumber(editingBike.plate_number);
        setType(editingBike.type);
        setOdometerKm(String(editingBike.odometer_km));
        setPhotoUri(editingBike.photo_uri ?? '');
      } else {
        setName('');
        setMakeModel('');
        setYearText('');
        setPlateNumber('');
        setType('scooter');
        setOdometerKm('0');
        setPhotoUri('');
      }
    }
  }, [visible, editingBike]);

  const handlePickPhoto = async () => {
    const uri = await pickAndSaveBikePhoto();
    if (uri) {
      Haptics.selectionAsync().catch(() => {});
      setPhotoUri(uri);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showDialog({
        title: 'Missing Name',
        message: 'Give your motorcycle a name (e.g. Mio Sporty).',
        tone: 'warning',
      });
      return;
    }

    const parsedOdo = parseNonNegativeInt(odometerKm);
    const parsedYear = yearText.trim()
      ? parseNonNegativeInt(yearText)
      : null;

    if (
      parsedOdo === null ||
      (yearText.trim() !== '' &&
        (parsedYear === null || parsedYear < 1950 || parsedYear > 2100))
    ) {
      showDialog({
        title: 'Invalid Number',
        message:
          'Odometer must be 0 or higher, and Year must be a 4-digit year (1950–2100).',
        tone: 'warning',
      });
      return;
    }

    setSaving(true);
    try {
      if (editingBike) {
        await updateBike(editingBike.id, {
          name: name.trim(),
          make_model: makeModel.trim(),
          year: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null,
          plate_number: plateNumber.trim(),
          type,
          odometer_km: parsedOdo,
          due_soon_km: editingBike.due_soon_km ?? 300,
          due_soon_days: editingBike.due_soon_days ?? 14,
          photo_uri: photoUri,
        });
      } else {
        await createBike({
          name: name.trim(),
          make_model: makeModel.trim(),
          year: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null,
          plate_number: plateNumber.trim(),
          type,
          odometer_km: parsedOdo,
          due_soon_km: 300,
          due_soon_days: 14,
          photo_uri: photoUri,
          setAsActive: true,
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
        message: 'Unable to save motorcycle details. Please try again.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editingBike) return;
    showDialog({
      title: 'Delete Motorcycle',
      message: `Delete "${editingBike.name}" along with all its maintenance schedules, service logs, and upgrade notes?`,
      tone: 'destructive',
      actions: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteBike(editingBike.id);
              await onSaved();
              onClose();
            } catch {
              showDialog({
                title: 'Delete Failed',
                message: 'Unable to delete this motorcycle. Please try again.',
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
      title={editingBike ? 'Edit Motorcycle' : 'Add Motorcycle'}
      subtitle={
        editingBike
          ? 'Update your motorcycle details'
          : 'Auto-seeds Scooter or Manual maintenance schedule'
      }
    >
      <View style={styles.form}>
        {/* Motorcycle Photo Picker */}
        <View style={styles.photoPickerRow}>
          <Pressable
            onPress={handlePickPhoto}
            accessibilityRole="button"
            accessibilityLabel="Choose motorcycle photo"
            style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
          >
            <BikeAvatar
              photoUri={photoUri}
              size={68}
              active
              borderWidth={2.5}
              backgroundColor={colors.inputBackground}
            />
          </Pressable>
          <View style={styles.photoPickerActions}>
            <Pressable
              onPress={handlePickPhoto}
              style={({ pressed }) => [
                styles.photoBtn,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Ionicons name="camera-outline" size={16} color={colors.primaryText} />
              <Text style={[styles.photoBtnText, { color: colors.primaryText }]}>
                {photoUri ? 'Change Photo' : 'Add Bike Photo'}
              </Text>
            </Pressable>
            {photoUri ? (
              <Pressable
                onPress={() => setPhotoUri('')}
                hitSlop={8}
                style={{ alignSelf: 'flex-start', paddingVertical: 4 }}
              >
                <Text
                  style={[styles.removePhotoText, { color: colors.textSecondary }]}
                >
                  Remove photo
                </Text>
              </Pressable>
            ) : (
              <Text
                style={[styles.removePhotoText, { color: colors.textTertiary }]}
              >
                Optional · stored offline on your device
              </Text>
            )}
          </View>
        </View>

        <View>
          <FieldLabel label="Nickname *" />
          <StyledInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Mio Sporty, Sniper 155, Click 125"
          />
        </View>

        <View>
          <FieldLabel label="Transmission Type" />
          <SegmentedControl
            options={BIKE_TYPE_OPTIONS}
            value={type}
            onChange={setType}
          />
          {!editingBike ? (
            <View
              style={[
                styles.templateHint,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Text style={[styles.templateHintText, { color: colors.primaryText }]}>
                {type === 'scooter'
                  ? 'Seeds 3 Scooter items: Engine Oil, Gear Oil, CVT Cleaning.'
                  : 'Seeds 3 Manual items: Engine Oil, Chain and Sprocket, Clutch Lining.'}
              </Text>
            </View>
          ) : null}
        </View>

        <View>
          <FieldLabel label="Make & Model" hint="Optional" />
          <StyledInput
            value={makeModel}
            onChangeText={setMakeModel}
            placeholder="e.g. Yamaha NMAX 155"
          />
        </View>

        <View style={styles.row}>
          <View style={styles.half}>
            <FieldLabel label="Year" hint="Optional" />
            <StyledInput
              value={yearText}
              onChangeText={setYearText}
              keyboardType="number-pad"
              placeholder="2023"
            />
          </View>
          <View style={styles.half}>
            <FieldLabel label="Plate Number" hint="Optional" />
            <StyledInput
              value={plateNumber}
              onChangeText={setPlateNumber}
              autoCapitalize="characters"
              placeholder="ABC 1234"
            />
          </View>
        </View>

        <View>
          <FieldLabel label="Current Odometer (km)" />
          <StyledInput
            value={odometerKm}
            onChangeText={setOdometerKm}
            keyboardType="number-pad"
            placeholder="0"
          />
        </View>

        <PrimaryButton
          label={
            saving
              ? 'Saving...'
              : editingBike
              ? 'Save Motorcycle'
              : 'Add Motorcycle'
          }
          onPress={handleSave}
          disabled={saving}
        />

        {editingBike ? (
          <SecondaryButton
            label="Delete Motorcycle"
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
  photoPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  photoPickerActions: {
    flex: 1,
    gap: 6,
  },
  photoBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
  },
  photoBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  removePhotoText: {
    fontSize: 12,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  half: {
    flex: 1,
  },
  templateHint: {
    marginTop: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  templateHintText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
