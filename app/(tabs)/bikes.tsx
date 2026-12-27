import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BikeAvatar } from '../../src/components/BikeAvatar';
import { SegmentedControl } from '../../src/components/FormPrimitives';
import { BikeFormSheet } from '../../src/components/modals/BikeFormSheet';
import { EditIntervalSheet } from '../../src/components/modals/EditIntervalSheet';
import { TactilePressable } from '../../src/components/TactilePressable';
import { useDialog } from '../../src/context/DialogContext';
import { useGarage } from '../../src/context/GarageContext';
import { exportBackupFile, importBackupFile } from '../../src/db/backup';
import { updateBikePhoto } from '../../src/db/repository';
import { RADIUS, SPACING } from '../../src/theme/colors';
import { ThemeMode, useTheme } from '../../src/theme/ThemeContext';
import { Bike, MaintenanceItem } from '../../src/types/models';
import { pickAndSaveBikePhoto } from '../../src/utils/bikePhoto';
import { formatKm, formatNumber } from '../../src/utils/formatters';
import {
  getRemindersEnabled,
  setRemindersEnabled,
} from '../../src/utils/reminders';

type ProfileTab = 'garage' | 'intervals' | 'backup' | 'settings';

const PROFILE_TABS: {
  key: ProfileTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'garage', label: 'Garage', icon: 'bicycle-outline' },
  { key: 'intervals', label: 'Intervals', icon: 'options-outline' },
  { key: 'backup', label: 'Backup', icon: 'cloud-offline-outline' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline' },
];

export default function BikesScreen() {
  const { colors, mode, setMode } = useTheme();
  const { showDialog } = useDialog();
  const insets = useSafeAreaInsets();
  const {
    bikes,
    activeBike,
    bikeAlerts,
    maintenanceItems,
    serviceLogs,
    switchBike,
    refreshAll,
    showToast,
  } = useGarage();

  const [profileTab, setProfileTab] = useState<ProfileTab>('garage');
  const { tab } = useLocalSearchParams<{ tab?: string }>();

  useEffect(() => {
    if (
      tab === 'garage' ||
      tab === 'intervals' ||
      tab === 'backup' ||
      tab === 'settings'
    ) {
      setProfileTab(tab);
    }
  }, [tab]);

  const [bikeSheetOpen, setBikeSheetOpen] = useState(false);
  const [editingBike, setEditingBike] = useState<Bike | null>(null);

  const [intervalSheetOpen, setIntervalSheetOpen] = useState(false);
  const [editingInterval, setEditingInterval] =
    useState<MaintenanceItem | null>(null);

  const [backupBusy, setBackupBusy] = useState(false);
  const [remindersOn, setRemindersOn] = useState(false);

  useEffect(() => {
    getRemindersEnabled()
      .then(setRemindersOn)
      .catch(() => {});
  }, []);

  const handleToggleReminders = async (next: boolean) => {
    const res = await setRemindersEnabled(next);
    if (!res.ok) {
      setRemindersOn(false);
      showDialog({
        title: 'Offline Reminders',
        message: res.reason ?? 'Unable to enable reminders.',
      });
      return;
    }
    setRemindersOn(next);
    Haptics.selectionAsync().catch(() => {});
    if (next) {
      showToast(
        `Reminders on · ${res.scheduledCount ?? 0} scheduled`
      );
    } else {
      showToast('Local reminders turned off');
    }
  };

  const totalOdoAllBikes = useMemo(
    () => bikes.reduce((sum, b) => sum + (b.odometer_km || 0), 0),
    [bikes]
  );

  const handleAddBike = () => {
    setEditingBike(null);
    setBikeSheetOpen(true);
  };

  const handleEditBike = (bike: Bike) => {
    setEditingBike(bike);
    setBikeSheetOpen(true);
  };

  const handleEditInterval = (item: MaintenanceItem) => {
    setEditingInterval(item);
    setIntervalSheetOpen(true);
  };

  const handleAddCustomPart = () => {
    setEditingInterval(null);
    setIntervalSheetOpen(true);
  };

  const handleQuickChangePhoto = async () => {
    if (!activeBike) return;
    const uri = await pickAndSaveBikePhoto();
    if (!uri) return;
    await updateBikePhoto(activeBike.id, uri);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    await refreshAll();
    showToast(`Updated ${activeBike.name} photo`);
  };

  const handleExport = async () => {
    setBackupBusy(true);
    try {
      const res = await exportBackupFile();
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      showDialog({
        title: 'Backup Ready',
        message: `Exported ${res.bikeCount} bike(s) and ${res.logCount} service log(s) to JSON.`,
      });
    } catch (err) {
      showDialog({
        title: 'Export Failed',
        message:
          err instanceof Error ? err.message : 'Unable to export backup.',
        tone: 'warning',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImport = () => {
    showDialog({
      title: 'Import JSON Backup',
      message:
        'Importing a backup will replace your current local ALAGA data. Continue?',
      tone: 'warning',
      actions: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Choose File',
          onPress: async () => {
            setBackupBusy(true);
            try {
              const res = await importBackupFile();
              if (!res.cancelled) {
                await refreshAll();
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                ).catch(() => {});
                showDialog({
                  title: 'Backup Restored',
                  message: `Imported ${res.bikeCount ?? 0} bike(s) and ${res.logCount ?? 0} service log(s).`,
                });
              }
            } catch (err) {
              showDialog({
                title: 'Import Failed',
                message:
                  err instanceof Error
                    ? err.message
                    : 'Unable to import the selected file.',
                tone: 'warning',
              });
            } finally {
              setBackupBusy(false);
            }
          },
        },
      ],
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Wheelbase-style Garage Profile Header */}
        <View
          style={[
            styles.profileHeader,
            {
              paddingTop: insets.top + SPACING.lg,
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <View style={styles.profileTop}>
            <Pressable
              onPress={handleQuickChangePhoto}
              disabled={!activeBike}
              accessibilityRole="button"
              accessibilityLabel="Change active motorcycle photo"
              style={({ pressed }) => [
                styles.avatarPressable,
                { opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <BikeAvatar
                photoUri={activeBike?.photo_uri}
                size={70}
                active
                borderWidth={2.5}
                backgroundColor={colors.background}
              />
              {activeBike ? (
                <View
                  style={[
                    styles.cameraBadge,
                    {
                      backgroundColor: colors.primary,
                      borderColor: colors.surface,
                    },
                  ]}
                >
                  <Ionicons
                    name="camera"
                    size={12}
                    color={colors.onPrimary}
                  />
                </View>
              ) : null}
            </Pressable>

            <View style={styles.profileStats}>
              <View style={styles.profileStatCol}>
                <Text style={[styles.profileStatNum, { color: colors.text }]}>
                  {bikes.length}
                </Text>
                <Text
                  style={[
                    styles.profileStatLbl,
                    { color: colors.textSecondary },
                  ]}
                >
                  Units
                </Text>
              </View>

              <View style={styles.profileStatCol}>
                <Text
                  style={[styles.profileStatNum, { color: colors.primaryText }]}
                  numberOfLines={1}
                >
                  {formatNumber(
                    activeBike ? activeBike.odometer_km : totalOdoAllBikes
                  )}
                </Text>
                <Text
                  style={[
                    styles.profileStatLbl,
                    { color: colors.textSecondary },
                  ]}
                >
                  {activeBike ? 'Active km' : 'Total km'}
                </Text>
              </View>

              <View style={styles.profileStatCol}>
                <Text style={[styles.profileStatNum, { color: colors.text }]}>
                  {serviceLogs.length}
                </Text>
                <Text
                  style={[
                    styles.profileStatLbl,
                    { color: colors.textSecondary },
                  ]}
                >
                  Logs
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.profileIdentity}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {activeBike ? activeBike.name : 'My Garage'}
              </Text>
              <Text
                style={[styles.profileSub, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {activeBike
                  ? `${activeBike.make_model || (activeBike.type === 'scooter' ? 'Scooter' : 'Manual')}${
                      activeBike.plate_number
                        ? ` · ${activeBike.plate_number}`
                        : ''
                    }`
                  : '100% offline SQLite maintenance log'}
              </Text>
            </View>

            <TactilePressable
              onPress={handleAddBike}
              pressScale={0.94}
              haptic="light"
              style={[
                styles.addBikePill,
                { backgroundColor: colors.primary },
              ]}
            >
              <Ionicons name="add" size={16} color={colors.onPrimary} />
              <Text
                style={[styles.addBikePillText, { color: colors.onPrimary }]}
              >
                Add Unit
              </Text>
            </TactilePressable>
          </View>
        </View>

        {/* Wheelbase-style Icon Tab Strip */}
        <View
          style={[
            styles.iconTabStrip,
            {
              backgroundColor: colors.background,
              borderBottomColor: colors.border,
            },
          ]}
        >
          {PROFILE_TABS.map((t) => {
            const active = profileTab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setProfileTab(t.key);
                }}
                style={styles.iconTabBtn}
              >
                {t.key === 'garage' ? (
                  <MaterialCommunityIcons
                    name="motorbike"
                    size={21}
                    color={active ? colors.primaryText : colors.textSecondary}
                  />
                ) : (
                  <Ionicons
                    name={t.icon}
                    size={20}
                    color={active ? colors.primaryText : colors.textSecondary}
                  />
                )}
                <Text
                  style={[
                    styles.iconTabLabel,
                    {
                      color: active ? colors.primaryText : colors.textSecondary,
                      fontWeight: active ? '700' : '500',
                    },
                  ]}
                >
                  {t.label}
                </Text>
                <View
                  style={[
                    styles.iconTabUnderline,
                    {
                      backgroundColor: active ? colors.primary : 'transparent',
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>

        {/* TAB 1: GARAGE */}
        {profileTab === 'garage' ? (
          <View style={styles.tabBody}>
            {bikes.length === 0 ? (
              <View style={styles.emptyProfileState}>
                <View
                  style={[
                    styles.emptyCircle,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="motorbike"
                    size={32}
                    color={colors.textTertiary}
                  />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  No bikes yet
                </Text>
                <Text
                  style={[styles.emptySub, { color: colors.textSecondary }]}
                >
                  Add a Scooter or Manual motorcycle to auto-seed its
                  maintenance template.
                </Text>
                <Pressable
                  onPress={handleAddBike}
                  style={({ pressed }) => [
                    styles.emptyCta,
                    {
                      backgroundColor: pressed
                        ? colors.primaryPressed
                        : colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={[styles.emptyCtaText, { color: colors.onPrimary }]}
                  >
                    + Add Motorcycle
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View
                style={[
                  styles.flatGroup,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                {bikes.map((bike, idx) => {
                  const isActive = activeBike?.id === bike.id;
                  const alerts = bikeAlerts[bike.id];
                  const hasOverdue = (alerts?.overdue ?? 0) > 0;
                  const hasDueSoon = (alerts?.dueSoon ?? 0) > 0;
                  return (
                    <View
                      key={bike.id}
                      style={[
                        styles.bikeRow,
                        idx > 0 && {
                          borderTopWidth: 1,
                          borderTopColor: colors.separator,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.accentStrip,
                          {
                            backgroundColor: isActive
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      />

                      <Pressable
                        onPress={() => {
                          if (!isActive) {
                            Haptics.impactAsync(
                              Haptics.ImpactFeedbackStyle.Light
                            ).catch(() => {});
                            LayoutAnimation.configureNext(
                              LayoutAnimation.Presets.easeInEaseOut
                            );
                            switchBike(bike.id);
                          }
                        }}
                        style={styles.bikeTapArea}
                      >
                        <BikeAvatar
                          photoUri={bike.photo_uri}
                          size={44}
                          active={isActive}
                          borderWidth={1.8}
                          backgroundColor={colors.background}
                        />

                        <View style={{ flex: 1 }}>
                          <View style={styles.bikeTitleRow}>
                            <Text
                              style={[styles.bikeName, { color: colors.text }]}
                              numberOfLines={1}
                            >
                              {bike.name}
                            </Text>
                            {isActive ? (
                              <View
                                style={[
                                  styles.activeTag,
                                  { backgroundColor: colors.primarySoft },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.activeTagText,
                                    { color: colors.primaryText },
                                  ]}
                                >
                                  Active
                                </Text>
                              </View>
                            ) : hasOverdue || hasDueSoon ? (
                              <View
                                style={[
                                  styles.activeTag,
                                  {
                                    backgroundColor: hasOverdue
                                      ? colors.overdueSoft
                                      : colors.dueSoonSoft,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.activeTagText,
                                    {
                                      color: hasOverdue
                                        ? colors.overdue
                                        : colors.dueSoonText,
                                    },
                                  ]}
                                >
                                  {hasOverdue
                                    ? `${alerts.overdue} overdue`
                                    : `${alerts.dueSoon} due soon`}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text
                            style={[
                              styles.bikeMeta,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {bike.type === 'scooter' ? 'Scooter' : 'Manual'} ·{' '}
                            {formatKm(bike.odometer_km)}
                          </Text>
                        </View>
                      </Pressable>

                      <Pressable
                        onPress={() => handleEditBike(bike)}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${bike.name}`}
                        style={({ pressed }) => [
                          styles.editBtn,
                          {
                            backgroundColor: colors.inputBackground,
                            opacity: pressed ? 0.72 : 1,
                          },
                        ]}
                      >
                        <Ionicons
                          name="create-outline"
                          size={18}
                          color={colors.primaryText}
                        />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {/* TAB 2: INTERVALS */}
        {profileTab === 'intervals' ? (
          <View style={styles.tabBody}>
            {!activeBike ? (
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Select or add a motorcycle first to customize its intervals.
              </Text>
            ) : (
              <>
                <View style={styles.tabSubHeader}>
                  <Text
                    style={[
                      styles.tabSubTitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {activeBike.name.toUpperCase()} SCHEDULE
                  </Text>
                  <Pressable
                    onPress={handleAddCustomPart}
                    style={styles.inlineLink}
                  >
                    <Ionicons
                      name="add-circle"
                      size={17}
                      color={colors.primaryText}
                    />
                    <Text
                      style={[
                        styles.inlineLinkText,
                        { color: colors.primaryText },
                      ]}
                    >
                      Add Part
                    </Text>
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.flatGroup,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {maintenanceItems.map((item, idx) => (
                    <Pressable
                      key={item.id}
                      onPress={() => handleEditInterval(item)}
                      style={({ pressed }) => [
                        styles.intervalRow,
                        idx > 0 && {
                          borderTopWidth: 1,
                          borderTopColor: colors.separator,
                        },
                        { opacity: pressed ? 0.72 : 1 },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.intervalName, { color: colors.text }]}
                        >
                          {item.name}
                        </Text>
                        <Text
                          style={[
                            styles.intervalMeta,
                            { color: colors.textSecondary },
                          ]}
                        >
                          Every {formatKm(item.interval_km)} ·{' '}
                          {item.interval_days} days
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={colors.textTertiary}
                      />
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </View>
        ) : null}

        {/* TAB 3: BACKUP / JSON */}
        {profileTab === 'backup' ? (
          <View style={styles.tabBody}>
            <View
              style={[
                styles.flatGroup,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Pressable
                onPress={handleExport}
                disabled={backupBusy}
                style={({ pressed }) => [
                  styles.backupRow,
                  { opacity: pressed || backupBusy ? 0.7 : 1 },
                ]}
              >
                <View
                  style={[
                    styles.backupIcon,
                    { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Ionicons
                    name="share-outline"
                    size={20}
                    color={colors.primaryText}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.backupTitle, { color: colors.text }]}>
                    Export Backup JSON
                  </Text>
                  <Text
                    style={[styles.backupSub, { color: colors.textSecondary }]}
                  >
                    Save or share bikes, intervals, logs & upgrade notes
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={colors.textTertiary}
                />
              </Pressable>

              <Pressable
                onPress={handleImport}
                disabled={backupBusy}
                style={({ pressed }) => [
                  styles.backupRow,
                  {
                    borderTopWidth: 1,
                    borderTopColor: colors.separator,
                    opacity: pressed || backupBusy ? 0.7 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.backupIcon,
                    { backgroundColor: colors.goodSoft },
                  ]}
                >
                  <Ionicons
                    name="download-outline"
                    size={20}
                    color={colors.good}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.backupTitle, { color: colors.text }]}>
                    Import Backup JSON
                  </Text>
                  <Text
                    style={[styles.backupSub, { color: colors.textSecondary }]}
                  >
                    Restore local SQLite database from a JSON file
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={colors.textTertiary}
                />
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* TAB 4: SETTINGS */}
        {profileTab === 'settings' ? (
          <View style={styles.tabBody}>
            <View
              style={[
                styles.settingsCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text
                style={[styles.tabSubTitle, { color: colors.textSecondary }]}
              >
                APPEARANCE
              </Text>
              <SegmentedControl<ThemeMode>
                options={[
                  { value: 'dark', label: 'Dark' },
                  { value: 'light', label: 'Light' },
                ]}
                value={mode}
                onChange={setMode}
              />
            </View>

            <View
              style={[
                styles.settingsRowCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.backupTitle, { color: colors.text }]}>
                  Local Maintenance Reminders
                </Text>
                <Text
                  style={[styles.backupSub, { color: colors.textSecondary }]}
                >
                  Offline Android alerts at 9:00 AM on due-soon & due dates
                </Text>
              </View>
              <Switch
                value={remindersOn}
                onValueChange={handleToggleReminders}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.switchThumb}
              />
            </View>

            <Text style={[styles.footerNote, { color: colors.textTertiary }]}>
              ALAGA · 100% Offline SQLite · Units: km & ₱ · No login required
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <BikeFormSheet
        visible={bikeSheetOpen}
        editingBike={editingBike}
        onClose={() => setBikeSheetOpen(false)}
        onSaved={refreshAll}
      />

      <EditIntervalSheet
        visible={intervalSheetOpen}
        bikeId={activeBike?.id ?? null}
        bikeOdometer={activeBike?.odometer_km ?? 0}
        item={editingInterval}
        onClose={() => setIntervalSheetOpen(false)}
        onSaved={refreshAll}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  profileHeader: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.lg,
    borderBottomWidth: 1,
    gap: SPACING.md + 2,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  avatarPressable: {
    position: 'relative',
  },
  cameraBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileStats: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  profileStatCol: {
    alignItems: 'center',
  },
  profileStatNum: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  profileStatLbl: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  profileIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  profileSub: {
    fontSize: 12,
    marginTop: 2,
  },
  addBikePill: {
    minHeight: 44,
    paddingHorizontal: SPACING.md + 4,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addBikePillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  iconTabStrip: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  iconTabBtn: {
    flex: 1,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    position: 'relative',
  },
  iconTabLabel: {
    fontSize: 10,
  },
  iconTabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    height: 2.5,
    borderRadius: 2,
  },
  tabBody: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  tabSubHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xs,
  },
  tabSubTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  inlineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
  },
  inlineLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  flatGroup: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bikeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md + 2,
    paddingRight: SPACING.md + 2,
    paddingLeft: SPACING.sm + 2,
    gap: SPACING.md,
  },
  accentStrip: {
    width: 3.5,
    alignSelf: 'stretch',
    borderRadius: RADIUS.pill,
    marginVertical: 2,
  },
  bikeTapArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  bikeAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bikeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  bikeName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  activeTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  activeTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  bikeMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  bikeAlertMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  editBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intervalRow: {
    minHeight: 58,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  intervalName: {
    fontSize: 15,
    fontWeight: '700',
  },
  intervalMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  backupRow: {
    minHeight: 68,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  backupIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backupTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  backupSub: {
    fontSize: 12,
    marginTop: 2,
  },
  settingsCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  settingsRowCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  emptyProfileState: {
    paddingVertical: SPACING.xxl + 12,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  emptyCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: SPACING.sm,
    minHeight: 46,
    paddingHorizontal: SPACING.xxl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: '800',
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11,
    marginTop: SPACING.sm,
  },
});
