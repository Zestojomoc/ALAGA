import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useDialog } from '../../context/DialogContext';
import {
  createUpgradeNote,
  deleteUpgradeNote,
  updateUpgradeNote,
} from '../../db/repository';
import { RADIUS, SPACING } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import { UpgradeNote, UpgradeStatus } from '../../types/models';
import { pickAndSaveUpgradePhoto } from '../../utils/bikePhoto';
import { parseNonNegativeFloat } from '../../utils/formatters';
import { BottomSheetModal } from '../BottomSheetModal';
import {
  FieldLabel,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  StyledInput,
} from '../FormPrimitives';

interface UpgradeNoteSheetProps {
  visible: boolean;
  bikeId: number | null;
  bikeName?: string;
  editingNote: UpgradeNote | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

const STATUS_OPTIONS: { value: UpgradeStatus; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'bought', label: 'Bought' },
  { value: 'installed', label: 'Installed' },
];

export function UpgradeNoteSheet({
  visible,
  bikeId,
  bikeName,
  editingNote,
  onClose,
  onSaved,
}: UpgradeNoteSheetProps) {
  const { colors } = useTheme();
  const { showDialog } = useDialog();
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [status, setStatus] = useState<UpgradeStatus>('planned');
  const [photoUri, setPhotoUri] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editingNote) {
        setTitle(editingNote.title);
        setDetails(editingNote.details);
        setEstimatedCost(
          editingNote.estimated_cost_php
            ? String(editingNote.estimated_cost_php)
            : ''
        );
        setStatus(editingNote.status);
        setPhotoUri(editingNote.photo_uri ?? '');
        setIsPinned(Boolean(editingNote.is_pinned));
      } else {
        setTitle('');
        setDetails('');
        setEstimatedCost('');
        setStatus('planned');
        setPhotoUri('');
        setIsPinned(false);
      }
    }
  }, [visible, editingNote]);

  const handlePickPhoto = async () => {
    const uri = await pickAndSaveUpgradePhoto();
    if (uri) {
      Haptics.selectionAsync().catch(() => {});
      setPhotoUri(uri);
    }
  };

  const handleSave = async () => {
    if (!bikeId) return;
    if (!title.trim()) {
      showDialog({
        title: 'Missing Title',
        message: 'Please enter a title for your note.',
        tone: 'warning',
      });
      return;
    }

    const parsedCost = parseNonNegativeFloat(estimatedCost);
    if (parsedCost === null) {
      showDialog({
        title: 'Invalid Cost',
        message: 'Please enter a valid peso amount.',
        tone: 'warning',
      });
      return;
    }
    setSaving(true);
    try {
      if (editingNote) {
        await updateUpgradeNote(editingNote.id, {
          title: title.trim(),
          details,
          estimated_cost_php: parsedCost,
          status,
          photo_uri: photoUri,
          is_pinned: isPinned,
        });
      } else {
        await createUpgradeNote({
          bike_id: bikeId,
          title: title.trim(),
          details,
          estimated_cost_php: parsedCost,
          status,
          photo_uri: photoUri,
          is_pinned: isPinned,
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
        message: 'Unable to save this upgrade note. Please try again.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!editingNote) return;
    showDialog({
      title: 'Delete Note',
      message: `Delete "${editingNote.title}" from your upgrades & notes?`,
      tone: 'destructive',
      actions: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteUpgradeNote(editingNote.id);
              await onSaved();
              onClose();
            } catch {
              showDialog({
                title: 'Delete Failed',
                message: 'Unable to delete this note. Please try again.',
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
      title={editingNote ? 'Edit Upgrade / Note' : 'New Upgrade / Note'}
      subtitle={bikeName}
    >
      <View style={styles.form}>
        <View>
          <FieldLabel label="Title" />
          <StyledInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. RCB Rear Shock or Mechanic Note"
          />
        </View>

        <View>
          <FieldLabel label="Status" />
          <SegmentedControl
            options={STATUS_OPTIONS}
            value={status}
            onChange={setStatus}
          />
        </View>

        <View>
          <FieldLabel label="Estimated Cost (₱)" hint="Optional" />
          <StyledInput
            value={estimatedCost}
            onChangeText={setEstimatedCost}
            keyboardType="decimal-pad"
            placeholder="0"
          />
        </View>

        <View>
          <FieldLabel
            label="Details & Mechanic Notes"
            hint="Specs, part numbers, shop quote"
          />
          <StyledInput
            value={details}
            onChangeText={setDetails}
            placeholder="Add specs, torque values, shop quotes, or reminders..."
            multiline
          />
        </View>

        <View>
          <FieldLabel label="Part Photo" hint="Optional · stored offline" />
          {photoUri ? (
            <View style={styles.photoPreviewWrap}>
              <Image
                source={{ uri: photoUri }}
                style={[styles.photoPreview, { borderColor: colors.border }]}
                resizeMode="cover"
              />
              <View style={styles.photoActionsRow}>
                <Pressable
                  onPress={handlePickPhoto}
                  style={({ pressed }) => [
                    styles.photoChipBtn,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primary,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name="camera-outline"
                    size={15}
                    color={colors.primaryText}
                  />
                  <Text
                    style={[styles.photoChipText, { color: colors.primaryText }]}
                  >
                    Change Photo
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setPhotoUri('')}
                  style={({ pressed }) => [
                    styles.photoChipBtn,
                    {
                      backgroundColor: colors.overdueSoft,
                      borderColor: colors.overdue,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[styles.photoChipText, { color: colors.overdue }]}
                  >
                    Remove
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={handlePickPhoto}
              style={({ pressed }) => [
                styles.addPhotoBox,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Ionicons
                name="image-outline"
                size={20}
                color={colors.primaryText}
              />
              <Text style={[styles.addPhotoText, { color: colors.text }]}>
                Add Part Photo
              </Text>
            </Pressable>
          )}
        </View>

        <View
          style={[
            styles.pinRow,
            {
              backgroundColor: colors.inputBackground,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.pinTitle, { color: colors.text }]}>
              Pin to top
            </Text>
            <Text style={[styles.pinSub, { color: colors.textSecondary }]}>
              Keep this upgrade or mechanic note at the top of your list
            </Text>
          </View>
          <Switch
            value={isPinned}
            onValueChange={setIsPinned}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.switchThumb}
          />
        </View>

        <PrimaryButton
          label={
            saving
              ? 'Saving...'
              : editingNote
              ? 'Save Changes'
              : 'Add Upgrade / Note'
          }
          onPress={handleSave}
          disabled={saving}
        />

        {editingNote ? (
          <SecondaryButton
            label="Delete Note"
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
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md + 2,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: SPACING.md,
  },
  pinTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  pinSub: {
    fontSize: 12,
    marginTop: 2,
  },
  photoPreviewWrap: {
    gap: SPACING.sm,
  },
  photoPreview: {
    width: '100%',
    height: 150,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  photoActionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  photoChipBtn: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  photoChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  addPhotoBox: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  addPhotoText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
