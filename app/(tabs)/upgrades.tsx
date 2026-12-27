import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import {
  Image,
  LayoutAnimation,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UpgradeNoteSheet } from '../../src/components/modals/UpgradeNoteSheet';
import { UpgradeStatusBadge } from '../../src/components/StatusBadge';
import { TactilePressable } from '../../src/components/TactilePressable';
import { useGarage } from '../../src/context/GarageContext';
import { toggleUpgradePin, updateUpgradeNote } from '../../src/db/repository';
import { RADIUS, SPACING } from '../../src/theme/colors';
import { useTheme } from '../../src/theme/ThemeContext';
import { UpgradeNote, UpgradeStatus } from '../../src/types/models';
import { formatPhp } from '../../src/utils/formatters';

type StatusFilter = 'all' | UpgradeStatus;

export default function UpgradesScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    activeBike,
    upgradeNotes,
    openLogServiceModal,
    refreshAll,
    showToast,
  } = useGarage();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<UpgradeNote | null>(null);
  const [previewNote, setPreviewNote] = useState<UpgradeNote | null>(null);

  const filteredNotes = useMemo(() => {
    if (statusFilter === 'all') return upgradeNotes;
    return upgradeNotes.filter((n) => n.status === statusFilter);
  }, [upgradeNotes, statusFilter]);

  const pinnedNotes = useMemo(
    () => filteredNotes.filter((n) => Boolean(n.is_pinned)),
    [filteredNotes]
  );

  const regularNotes = useMemo(
    () => filteredNotes.filter((n) => !n.is_pinned),
    [filteredNotes]
  );

  const { plannedTotal, pendingCount } = useMemo(() => {
    const pending = upgradeNotes.filter(
      (n) => !n.converted_log_id && n.status !== 'installed'
    );
    const total = pending.reduce(
      (sum, n) => sum + (Number(n.estimated_cost_php) || 0),
      0
    );
    return { plannedTotal: total, pendingCount: pending.length };
  }, [upgradeNotes]);

  const handleOpenNew = () => {
    setEditingNote(null);
    setSheetVisible(true);
  };

  const handleEdit = (note: UpgradeNote) => {
    setEditingNote(note);
    setSheetVisible(true);
  };

  const handleTogglePin = async (note: UpgradeNote) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    await toggleUpgradePin(note.id, Boolean(note.is_pinned));
    await refreshAll();
  };

  const handleCycleStatus = async (note: UpgradeNote) => {
    const nextOrder: Record<UpgradeStatus, UpgradeStatus> = {
      planned: 'bought',
      bought: 'installed',
      installed: 'planned',
    };
    const nextStatus = nextOrder[note.status];
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    await updateUpgradeNote(note.id, {
      title: note.title,
      details: note.details,
      estimated_cost_php: note.estimated_cost_php,
      status: nextStatus,
      photo_uri: note.photo_uri,
      is_pinned: Boolean(note.is_pinned),
    });
    await refreshAll();
    const label =
      nextStatus === 'planned'
        ? 'Planned'
        : nextStatus === 'bought'
        ? 'Bought'
        : 'Installed';
    showToast(`${note.title} → ${label}`);
  };

  const handleConvert = (note: UpgradeNote) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    openLogServiceModal({
      prefillTitle: note.title,
      prefillCost: note.estimated_cost_php,
      prefillNotes: note.details,
      sourceUpgradeNote: note,
    });
  };

  const renderNoteCard = (note: UpgradeNote) => (
    <Pressable
      key={note.id}
      onPress={() => handleEdit(note)}
      style={({ pressed }) => [
        styles.noteCard,
        {
          backgroundColor: colors.surface,
          borderColor: note.is_pinned ? colors.primary : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.noteTop}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.noteTitle, { color: colors.text }]}>
            {note.title}
          </Text>
          {note.details ? (
            <Text
              style={[styles.noteDetails, { color: colors.textSecondary }]}
              numberOfLines={3}
            >
              {note.details}
            </Text>
          ) : null}
        </View>

        <Pressable
          onPress={() => handleTogglePin(note)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={note.is_pinned ? 'Unpin note' : 'Pin note'}
          style={({ pressed }) => [
            styles.pinBtn,
            {
              backgroundColor: note.is_pinned
                ? colors.primarySoft
                : colors.inputBackground,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <Ionicons
            name={note.is_pinned ? 'pin' : 'pin-outline'}
            size={15}
            color={note.is_pinned ? colors.primaryText : colors.textSecondary}
          />
        </Pressable>
      </View>

      {note.photo_uri ? (
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setPreviewNote(note);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Preview ${note.title} photo`}
          style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
        >
          <Image
            source={{ uri: note.photo_uri }}
            style={[styles.partPhoto, { borderColor: colors.border }]}
            resizeMode="cover"
          />
          <View style={styles.photoZoomBadge}>
            <Ionicons name="expand-outline" size={14} color="#FFFFFF" />
          </View>
        </Pressable>
      ) : null}

      <View style={[styles.noteBottom, { borderTopColor: colors.separator }]}>
        <View style={styles.badgeGroup}>
          <Pressable
            onPress={() => handleCycleStatus(note)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Change ${note.title} status`}
            style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
          >
            <UpgradeStatusBadge status={note.status} />
          </Pressable>
          {note.estimated_cost_php > 0 ? (
            <Text style={[styles.costText, { color: colors.text }]}>
              {formatPhp(note.estimated_cost_php)}
            </Text>
          ) : null}
        </View>

        {note.converted_log_id ? (
          <View
            style={[styles.loggedPill, { backgroundColor: colors.goodSoft }]}
          >
            <Ionicons name="checkmark" size={14} color={colors.good} />
            <Text style={[styles.loggedText, { color: colors.good }]}>
              Logged
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={() => handleConvert(note)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Convert ${note.title} to service log`}
            style={({ pressed }) => [
              styles.convertPillBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.convertPillText,
                { color: colors.primaryText },
              ]}
            >
              Convert to Log
            </Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header Summary */}
        <View
          style={[
            styles.summaryHeader,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.summaryLabel, { color: colors.textSecondary }]}
            >
              PLANNED BUDGET
            </Text>
            <Text
              style={[styles.summaryAmount, { color: colors.primaryText }]}
            >
              {formatPhp(plannedTotal)}
            </Text>
            <Text style={[styles.summarySub, { color: colors.textSecondary }]}>
              {pendingCount} pending · {upgradeNotes.length} total ·{' '}
              {activeBike?.name ?? 'Garage'}
            </Text>
          </View>

          <TactilePressable
            onPress={handleOpenNew}
            disabled={!activeBike}
            pressScale={0.94}
            haptic="light"
            style={[
              styles.addPillBtn,
              {
                backgroundColor: activeBike
                  ? colors.primary
                  : colors.surfaceSecondary,
              },
            ]}
          >
            <Ionicons
              name="add"
              size={18}
              color={activeBike ? colors.onPrimary : colors.textTertiary}
            />
            <Text
              style={[
                styles.addPillText,
                { color: activeBike ? colors.onPrimary : colors.textTertiary },
              ]}
            >
              Add Upgrade
            </Text>
          </TactilePressable>
        </View>

        {/* Status Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { value: 'all', label: 'All' },
              { value: 'planned', label: 'Planned' },
              { value: 'bought', label: 'Bought' },
              { value: 'installed', label: 'Installed' },
            ] as { value: StatusFilter; label: string }[]
          ).map((f) => {
            const active = statusFilter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setStatusFilter(f.value)}
                hitSlop={4}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? colors.primarySoft
                      : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color: active ? colors.primaryText : colors.textSecondary,
                      fontWeight: active ? '700' : '600',
                    },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filteredNotes.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons
              name="sparkles-outline"
              size={34}
              color={colors.textTertiary}
            />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No Upgrades or Notes
            </Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              Track part wishlists, mechanic notes, and estimated peso budgets
              per motorcycle.
            </Text>
          </View>
        ) : (
          <>
            {pinnedNotes.length > 0 ? (
              <View style={styles.section}>
                <Text
                  style={[styles.sectionTitle, { color: colors.textSecondary }]}
                >
                  PINNED ({pinnedNotes.length})
                </Text>
                <View style={styles.cardList}>
                  {pinnedNotes.map(renderNoteCard)}
                </View>
              </View>
            ) : null}

            {regularNotes.length > 0 ? (
              <View style={styles.section}>
                <Text
                  style={[styles.sectionTitle, { color: colors.textSecondary }]}
                >
                  WISHLIST & MECHANIC NOTES ({regularNotes.length})
                </Text>
                <View style={styles.cardList}>
                  {regularNotes.map(renderNoteCard)}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <UpgradeNoteSheet
        visible={sheetVisible}
        bikeId={activeBike?.id ?? null}
        bikeName={activeBike?.name}
        editingNote={editingNote}
        onClose={() => setSheetVisible(false)}
        onSaved={refreshAll}
      />

      {/* Full-Screen Part Photo Preview Modal */}
      <Modal
        visible={Boolean(previewNote?.photo_uri)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPreviewNote(null)}
      >
        <View style={styles.lightboxBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setPreviewNote(null)}
          />
          <View
            style={[
              styles.lightboxHeader,
              { paddingTop: insets.top + SPACING.md },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.lightboxTitle} numberOfLines={1}>
                {previewNote?.title}
              </Text>
              {previewNote && previewNote.estimated_cost_php > 0 ? (
                <Text style={styles.lightboxSub}>
                  {formatPhp(previewNote.estimated_cost_php)}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => setPreviewNote(null)}
              accessibilityRole="button"
              accessibilityLabel="Close photo preview"
              style={({ pressed }) => [
                styles.lightboxCloseBtn,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>
          </View>

          {previewNote?.photo_uri ? (
            <Image
              source={{ uri: previewNote.photo_uri }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: 40,
    gap: SPACING.lg,
  },
  summaryHeader: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.lg + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  summaryAmount: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.7,
    marginTop: 2,
  },
  summarySub: {
    fontSize: 12,
    marginTop: 2,
  },
  addPillBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.md + 4,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addPillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  filterRow: {
    gap: SPACING.sm,
  },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: SPACING.md + 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 13,
  },
  section: {
    gap: SPACING.sm + 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: SPACING.xs,
  },
  cardList: {
    gap: SPACING.md,
  },
  noteCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  noteTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  noteTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  noteDetails: {
    fontSize: 13,
    lineHeight: 19,
  },
  partPhoto: {
    width: '100%',
    height: 148,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  photoZoomBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(13, 17, 23, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 14, 20, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    gap: SPACING.md,
  },
  lightboxTitle: {
    color: '#F4F6F8',
    fontSize: 17,
    fontWeight: '800',
  },
  lightboxSub: {
    color: '#F8C61E',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  lightboxCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImage: {
    width: '92%',
    height: '72%',
  },
  pinBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    borderTopWidth: 1,
    paddingTop: SPACING.md,
  },
  badgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  costText: {
    fontSize: 14,
    fontWeight: '700',
  },
  convertPillBtn: {
    minHeight: 34,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  convertPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  loggedPill: {
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  loggedText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
