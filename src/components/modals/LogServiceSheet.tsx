import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useDialog } from '../../context/DialogContext';
import { useGarage } from '../../context/GarageContext';
import {
  convertUpgradeToServiceLog,
  createMaintenanceItem,
  createServiceLog,
  deleteMaintenanceItem,
  updateMaintenanceItem,
} from '../../db/repository';
import { RADIUS, SPACING } from '../../theme/colors';
import { useTheme } from '../../theme/ThemeContext';
import {
  formatKm,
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
  SegmentedControl,
  StyledInput,
} from '../FormPrimitives';

type LogMode = 'one_time' | 'bike_health';

const MODE_OPTIONS: { value: LogMode; label: string }[] = [
  { value: 'one_time', label: 'One-Time Repair' },
  { value: 'bike_health', label: 'Bike Health' },
];

export function LogServiceSheet() {
  const { colors } = useTheme();
  const { showDialog } = useDialog();
  const {
    activeBike,
    maintenanceItems,
    serviceLogs,
    logServiceTarget,
    closeLogServiceModal,
    refreshAll,
    showToast,
  } = useGarage();

  const recentShops = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const log of serviceLogs) {
      const s = log.shop_name.trim();
      if (s && !seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        list.push(s);
        if (list.length >= 6) break;
      }
    }
    return list;
  }, [serviceLogs]);

  const [mode, setMode] = useState<LogMode>('one_time');
  // null => "+ New Part" when in bike_health mode
  const [selectedPartId, setSelectedPartId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [intervalKm, setIntervalKm] = useState('3000');
  const [intervalDays, setIntervalDays] = useState('180');
  const [alsoLogHistory, setAlsoLogHistory] = useState(true);
  const [serviceDate, setServiceDate] = useState(getTodayISO());
  const [odometerKm, setOdometerKm] = useState('');
  const [costPhp, setCostPhp] = useState('');
  const [shopName, setShopName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const isUpgradeConversion = Boolean(logServiceTarget.sourceUpgradeNote);

  const selectedPart = useMemo(
    () => maintenanceItems.find((i) => i.id === selectedPartId) ?? null,
    [maintenanceItems, selectedPartId]
  );

  useEffect(() => {
    if (logServiceTarget.open && activeBike) {
      if (logServiceTarget.maintenanceItem) {
        setMode('bike_health');
        setSelectedPartId(logServiceTarget.maintenanceItem.id);
        setTitle(logServiceTarget.maintenanceItem.name);
        setIntervalKm(String(logServiceTarget.maintenanceItem.interval_km));
        setIntervalDays(String(logServiceTarget.maintenanceItem.interval_days));
        setNotes(logServiceTarget.maintenanceItem.notes ?? '');
      } else {
        setMode('one_time');
        setSelectedPartId(null);
        setTitle(logServiceTarget.prefillTitle ?? '');
        setIntervalKm('3000');
        setIntervalDays('180');
        setNotes(logServiceTarget.prefillNotes ?? '');
      }
      setAlsoLogHistory(true);
      setServiceDate(getTodayISO());
      setOdometerKm(String(activeBike.odometer_km));
      setCostPhp(
        logServiceTarget.prefillCost ? String(logServiceTarget.prefillCost) : ''
      );
      setShopName('');
    }
  }, [logServiceTarget, activeBike]);

  const handleModeChange = (nextMode: LogMode) => {
    Haptics.selectionAsync().catch(() => {});
    setMode(nextMode);
    if (nextMode === 'one_time') {
      setSelectedPartId(null);
    } else if (nextMode === 'bike_health' && selectedPartId === null && !title) {
      // Keep "+ New Part" selected by default if they want to add a new part,
      // or they can tap any existing part chip right below.
      setSelectedPartId(null);
    }
  };

  const handleSelectExistingPart = (partId: number) => {
    const found = maintenanceItems.find((i) => i.id === partId);
    if (!found) return;
    Haptics.selectionAsync().catch(() => {});
    setSelectedPartId(found.id);
    setTitle(found.name);
    setIntervalKm(String(found.interval_km));
    setIntervalDays(String(found.interval_days));
    setNotes(found.notes ?? '');
  };

  const handleSelectNewPart = () => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedPartId(null);
    if (selectedPart) {
      setTitle('');
      setIntervalKm('3000');
      setIntervalDays('180');
      setNotes('');
    }
  };

  const handleRemovePart = () => {
    if (!selectedPart) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    showDialog({
      title: 'Remove Tracked Part',
      message: `Remove "${selectedPart.name}" from Bike Health? Past service logs in History will be kept.`,
      tone: 'destructive',
      actions: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await deleteMaintenanceItem(selectedPart.id);
            await refreshAll();
            showToast(`Removed "${selectedPart.name}" from Bike Health`);
            closeLogServiceModal();
          },
        },
      ],
    });
  };

  const handleSave = async () => {
    if (!activeBike) return;
    if (!title.trim()) {
      showDialog({
        title: 'Missing Name',
        message:
          mode === 'bike_health'
            ? 'Enter the part or service name (e.g. Air Filter, Brake Pads).'
            : 'Please enter what repair or service was done.',
        tone: 'warning',
      });
      return;
    }

    const parsedOdo = parseNonNegativeInt(odometerKm);
    if (parsedOdo === null) {
      showDialog({
        title: 'Invalid Odometer',
        message: 'Please enter a valid non-negative kilometer reading.',
        tone: 'warning',
      });
      return;
    }

    const parsedCost = parseNonNegativeFloat(costPhp);
    if (parsedCost === null) {
      showDialog({
        title: 'Invalid Cost',
        message: 'Please enter a valid peso amount.',
        tone: 'warning',
      });
      return;
    }

    const trimmedDate = serviceDate.trim();
    if (trimmedDate && !isValidISODate(trimmedDate)) {
      showDialog({
        title: 'Invalid Date',
        message: 'Please enter a valid date in YYYY-MM-DD format.',
        tone: 'warning',
      });
      return;
    }
    const cleanDate = trimmedDate || getTodayISO();

    let parsedIntKm = 0;
    let parsedIntDays = 0;
    if (!logServiceTarget.sourceUpgradeNote && mode === 'bike_health') {
      const kmVal = parseNonNegativeInt(intervalKm);
      const daysVal = parseNonNegativeInt(intervalDays);
      if (kmVal === null || daysVal === null) {
        showDialog({
          title: 'Invalid Interval',
          message:
            'Repeat intervals must be valid non-negative whole numbers.',
          tone: 'warning',
        });
        return;
      }
      parsedIntKm = kmVal;
      parsedIntDays = daysVal;
    }

    setSaving(true);
    try {
      if (logServiceTarget.sourceUpgradeNote) {
        await convertUpgradeToServiceLog(
          logServiceTarget.sourceUpgradeNote,
          parsedOdo,
          {
            cost_php: parsedCost,
            shop_name: shopName,
            service_date: cleanDate,
            notes,
          }
        );
        showToast(`Saved "${title.trim()}" to History`);
      } else if (mode === 'one_time') {
        await createServiceLog({
          bike_id: activeBike.id,
          maintenance_item_id: null,
          title: title.trim(),
          service_date: cleanDate,
          odometer_km: parsedOdo,
          cost_php: parsedCost,
          shop_name: shopName,
          notes,
        });
        showToast(`One-time repair saved to History`);
      } else if (selectedPart) {
        await updateMaintenanceItem(selectedPart.id, {
          name: title.trim(),
          interval_km: parsedIntKm,
          interval_days: parsedIntDays,
          notes,
        });

        if (alsoLogHistory) {
          await createServiceLog({
            bike_id: activeBike.id,
            maintenance_item_id: selectedPart.id,
            title: title.trim(),
            service_date: cleanDate,
            odometer_km: parsedOdo,
            cost_php: parsedCost,
            shop_name: shopName,
            notes,
          });
          const nextKm =
            parsedIntKm > 0
              ? ` · Next due at ${formatKm(parsedOdo + parsedIntKm)}`
              : '';
          showToast(`Saved to History${nextKm}`);
        } else {
          showToast(`Updated "${title.trim()}" schedule`);
        }
      } else {
        // New Bike Health part: create recurring tracker + optionally log to History
        const newItemId = await createMaintenanceItem({
          bike_id: activeBike.id,
          name: title.trim(),
          category: 'Custom',
          interval_km: parsedIntKm,
          interval_days: parsedIntDays,
          last_service_km: parsedOdo,
          last_service_date: cleanDate,
          notes,
        });

        if (alsoLogHistory) {
          await createServiceLog({
            bike_id: activeBike.id,
            maintenance_item_id: newItemId,
            title: title.trim(),
            service_date: cleanDate,
            odometer_km: parsedOdo,
            cost_php: parsedCost,
            shop_name: shopName,
            notes,
          });
          showToast(`Added "${title.trim()}" to Bike Health & History`);
        } else {
          showToast(`Added "${title.trim()}" to Bike Health`);
        }
      }

      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      await refreshAll();
      closeLogServiceModal();
    } catch {
      showDialog({
        title: 'Save Failed',
        message: 'Unable to save this service entry. Please try again.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  const isBikeHealthMode = !isUpgradeConversion && mode === 'bike_health';
  const showHistoryFields = !isBikeHealthMode || alsoLogHistory;

  const ctaLabel = saving
    ? 'Saving...'
    : isUpgradeConversion
    ? 'Mark Installed & Save Log'
    : mode === 'one_time'
    ? 'Save to History'
    : selectedPart
    ? alsoLogHistory
      ? `Log ${title.trim() || selectedPart.name} & Reset`
      : `Update ${title.trim() || selectedPart.name}`
    : alsoLogHistory
    ? 'Add to Bike Health & Save Log'
    : 'Add to Bike Health';

  return (
    <BottomSheetModal
      visible={logServiceTarget.open}
      onClose={closeLogServiceModal}
      title={
        isUpgradeConversion
          ? 'Convert Upgrade to Log'
          : mode === 'bike_health'
          ? 'Bike Health Tracker'
          : 'Log Service'
      }
      subtitle={activeBike ? activeBike.name : undefined}
    >
      <View style={styles.form}>
        {/* All-in-One Mode Switcher */}
        {!isUpgradeConversion ? (
          <View style={{ gap: 8 }}>
            <SegmentedControl<LogMode>
              options={MODE_OPTIONS}
              value={mode}
              onChange={handleModeChange}
            />
            <Text style={[styles.modeHint, { color: colors.textSecondary }]}>
              {mode === 'one_time'
                ? 'Saves to History only — does not repeat in Bike Health.'
                : 'Tracks recurring reminders in Bike Health and logs to History.'}
            </Text>
          </View>
        ) : null}

        {/* Existing Bike Health Part Picker + "+ New Part" */}
        {!isUpgradeConversion && mode === 'bike_health' ? (
          <View>
            <FieldLabel label="Choose Part or Add New" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.partChipRow}
            >
              <Pressable
                onPress={handleSelectNewPart}
                style={[
                  styles.partChip,
                  {
                    backgroundColor: !selectedPart
                      ? colors.primary
                      : colors.inputBackground,
                    borderColor: !selectedPart ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="add"
                  size={15}
                  color={!selectedPart ? colors.onPrimary : colors.primary}
                />
                <Text
                  style={[
                    styles.partChipText,
                    {
                      color: !selectedPart ? colors.onPrimary : colors.text,
                      fontWeight: '700',
                    },
                  ]}
                >
                  New Part
                </Text>
              </Pressable>

              {maintenanceItems.map((item) => {
                const active = selectedPartId === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleSelectExistingPart(item.id)}
                    style={[
                      styles.partChip,
                      {
                        backgroundColor: active
                          ? colors.primarySoft
                          : colors.inputBackground,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.partChipText,
                        {
                          color: active
                            ? colors.primaryText
                            : colors.textSecondary,
                          fontWeight: active ? '700' : '600',
                        },
                      ]}
                    >
                      {item.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View>
          <FieldLabel
            label={
              mode === 'bike_health' && !selectedPart
                ? 'New Bike Health Part Name'
                : 'Service / Repair Name'
            }
          />
          <StyledInput
            value={title}
            onChangeText={setTitle}
            placeholder={
              mode === 'bike_health'
                ? 'e.g. Air Filter, Brake Pads, V-Belt'
                : 'e.g. Flat tire patch, Headlight bulb'
            }
          />
        </View>

        {/* Interval Inputs for Bike Health Parts (Existing & New) */}
        {isBikeHealthMode ? (
          <View style={styles.row}>
            <View style={styles.half}>
              <FieldLabel label="Repeat Every (km)" hint="0 = none" />
              <StyledInput
                value={intervalKm}
                onChangeText={setIntervalKm}
                keyboardType="number-pad"
                placeholder="3000"
              />
            </View>
            <View style={styles.half}>
              <FieldLabel label="Repeat Every (days)" hint="0 = none" />
              <StyledInput
                value={intervalDays}
                onChangeText={setIntervalDays}
                keyboardType="number-pad"
                placeholder="180"
              />
            </View>
          </View>
        ) : null}

        {/* Optional Toggle for Bike Health Parts */}
        {isBikeHealthMode ? (
          <View
            style={[
              styles.switchRow,
              {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { color: colors.text }]}>
                Also save to History
              </Text>
              <Text
                style={[styles.switchSub, { color: colors.textSecondary }]}
              >
                Turn off if you only want to edit or track reminders
              </Text>
            </View>
            <Switch
              value={alsoLogHistory}
              onValueChange={setAlsoLogHistory}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.switchThumb}
            />
          </View>
        ) : null}

        <View style={styles.row}>
          <View style={styles.half}>
            <FieldLabel label="Odometer (km)" />
            <StyledInput
              value={odometerKm}
              onChangeText={setOdometerKm}
              keyboardType="number-pad"
              placeholder="12450"
            />
          </View>
          {showHistoryFields ? (
            <View style={styles.half}>
              <FieldLabel label="Cost (₱)" />
              <StyledInput
                value={costPhp}
                onChangeText={setCostPhp}
                keyboardType="decimal-pad"
                placeholder="0"
              />
            </View>
          ) : null}
        </View>

        <DatePickerField
          label={
            isBikeHealthMode && !alsoLogHistory
              ? 'Last Serviced Date'
              : 'Service Date'
          }
          value={serviceDate}
          onChange={setServiceDate}
          showQuickChips
        />

        {showHistoryFields ? (
          <View>
            <FieldLabel label="Shop / Mechanic" hint="Optional" />
            <StyledInput
              value={shopName}
              onChangeText={setShopName}
              placeholder="e.g. Home DIY or Riders Hub"
            />
            {recentShops.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.shopChipRow}
              >
                {recentShops.map((shop) => {
                  const selected =
                    shopName.trim().toLowerCase() === shop.toLowerCase();
                  return (
                    <Pressable
                      key={shop}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setShopName(shop);
                      }}
                      style={[
                        styles.shopChip,
                        {
                          backgroundColor: selected
                            ? colors.primarySoft
                            : colors.inputBackground,
                          borderColor: selected
                            ? colors.primary
                            : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.shopChipText,
                          {
                            color: selected
                              ? colors.primaryText
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {shop}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        <View>
          <FieldLabel label="Notes" hint="Brand, parts used, specs" />
          <StyledInput
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Motul Scooter LE 10W-40"
            multiline
          />
        </View>

        {selectedPart && mode === 'bike_health' ? (
          <View
            style={[
              styles.infoBanner,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <Text style={[styles.infoText, { color: colors.primaryText }]}>
              {alsoLogHistory
                ? `Saves a receipt to History and resets ${
                    title.trim() || selectedPart.name
                  } (every ${formatKm(
                    parseNonNegativeInt(intervalKm) ?? selectedPart.interval_km
                  )} / ${
                    parseNonNegativeInt(intervalDays) ??
                    selectedPart.interval_days
                  }d).`
                : `Updates ${
                    title.trim() || selectedPart.name
                  } schedule (every ${formatKm(
                    parseNonNegativeInt(intervalKm) ?? selectedPart.interval_km
                  )} / ${
                    parseNonNegativeInt(intervalDays) ??
                    selectedPart.interval_days
                  }d) without adding a History log.`}
            </Text>
          </View>
        ) : null}

        <PrimaryButton
          label={ctaLabel}
          onPress={handleSave}
          disabled={saving}
        />

        {!isUpgradeConversion && mode === 'bike_health' && selectedPart ? (
          <SecondaryButton
            label={`Remove ${selectedPart.name}`}
            onPress={handleRemovePart}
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
    paddingBottom: SPACING.md,
  },
  modeHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  partChipRow: {
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  partChip: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  partChipText: {
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  half: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: SPACING.md,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    fontSize: 11,
    marginTop: 2,
  },
  shopChipRow: {
    gap: SPACING.xs + 2,
    paddingTop: SPACING.sm,
  },
  shopChip: {
    minHeight: 34,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  infoBanner: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  infoText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
});
