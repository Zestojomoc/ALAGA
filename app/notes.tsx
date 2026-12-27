import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDialog } from '../src/context/DialogContext';
import {
  createFreeNote,
  deleteFreeNote,
  getAllFreeNotes,
  toggleFreeNotePin,
  updateFreeNote,
} from '../src/db/repository';
import { RADIUS, SPACING } from '../src/theme/colors';
import { useTheme } from '../src/theme/ThemeContext';
import { FreeNote } from '../src/types/models';

function formatNoteTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatEditorTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Just now';
  return d.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function NotesScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showDialog } = useDialog();

  const [notes, setNotes] = useState<FreeNote[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Editor state: null => list view; 'new' => creating; FreeNote => editing
  const [activeEditor, setActiveEditor] = useState<'new' | FreeNote | null>(
    null
  );
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftPinned, setDraftPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const screenWidth = Dimensions.get('window').width;
  const editorSlide = useRef(new Animated.Value(screenWidth)).current;

  const animateEditorIn = useCallback(() => {
    editorSlide.setValue(screenWidth);
    Animated.timing(editorSlide, {
      toValue: 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [editorSlide, screenWidth]);

  const animateEditorOut = useCallback(
    (onDone: () => void) => {
      Keyboard.dismiss();
      Animated.timing(editorSlide, {
        toValue: screenWidth,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        onDone();
      });
    },
    [editorSlide, screenWidth]
  );

  const loadNotes = useCallback(async () => {
    const list = await getAllFreeNotes();
    setNotes(list);
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    );
  }, [notes, searchQuery]);

  const pinnedNotes = useMemo(
    () => filteredNotes.filter((n) => Boolean(n.is_pinned)),
    [filteredNotes]
  );

  const regularNotes = useMemo(
    () => filteredNotes.filter((n) => !n.is_pinned),
    [filteredNotes]
  );

  const openNewNote = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setDraftTitle('');
    setDraftBody('');
    setDraftPinned(false);
    setActiveEditor('new');
    animateEditorIn();
  };

  const openEditNote = (note: FreeNote) => {
    Haptics.selectionAsync().catch(() => {});
    setDraftTitle(note.title);
    setDraftBody(note.body);
    setDraftPinned(Boolean(note.is_pinned));
    setActiveEditor(note);
    animateEditorIn();
  };

  const saveAndCloseEditor = useCallback(async () => {
    if (!activeEditor || saving) return;
    const cleanTitle = draftTitle.trim();
    const cleanBody = draftBody.trim();

    if (!cleanTitle && !cleanBody) {
      animateEditorOut(() => setActiveEditor(null));
      return;
    }

    const finalTitle =
      cleanTitle || cleanBody.split('\n')[0].slice(0, 60).trim() || 'Untitled';

    setSaving(true);
    try {
      if (activeEditor === 'new') {
        await createFreeNote({
          title: finalTitle,
          body: draftBody,
          is_pinned: draftPinned,
        });
      } else {
        await updateFreeNote(activeEditor.id, {
          title: finalTitle,
          body: draftBody,
          is_pinned: draftPinned,
        });
      }
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      await loadNotes();
      animateEditorOut(() => setActiveEditor(null));
    } catch {
      showDialog({
        title: 'Save Failed',
        message: 'Unable to save this note. Please try again.',
        tone: 'warning',
      });
    } finally {
      setSaving(false);
    }
  }, [
    activeEditor,
    saving,
    draftTitle,
    draftBody,
    draftPinned,
    loadNotes,
    animateEditorOut,
  ]);

  useEffect(() => {
    if (activeEditor === null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      saveAndCloseEditor();
      return true;
    });
    return () => sub.remove();
  }, [activeEditor, saveAndCloseEditor]);

  const handleDeleteFromEditor = () => {
    if (!activeEditor || activeEditor === 'new') {
      setActiveEditor(null);
      return;
    }
    const target = activeEditor;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    showDialog({
      title: 'Delete Note',
      message: `Delete "${target.title || 'this note'}" permanently?`,
      tone: 'destructive',
      actions: [
        { label: 'Cancel', style: 'cancel' },
        {
          label: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFreeNote(target.id);
              await loadNotes();
              animateEditorOut(() => setActiveEditor(null));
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

  const handleTogglePinInList = async (note: FreeNote) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    await toggleFreeNotePin(note.id, Boolean(note.is_pinned));
    await loadNotes();
  };

  // ---------------- FULL-SCREEN APPLE NOTES EDITOR ----------------
  const editorOverlay =
    activeEditor !== null ? (
      <Animated.View
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: colors.background,
            transform: [{ translateX: editorSlide }],
            zIndex: 20,
          },
        ]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.screen, { backgroundColor: colors.background }]}
        >
          {/* Editor Top Bar */}
          <View
            style={[
              styles.topBar,
              {
                paddingTop: insets.top + SPACING.xs + 2,
                backgroundColor: colors.chrome,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Pressable
              onPress={saveAndCloseEditor}
              accessibilityRole="button"
              accessibilityLabel="Back to Notes"
              style={({ pressed }) => [
                styles.backBtn,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <Ionicons
                name="chevron-back"
                size={22}
                color={colors.primaryText}
              />
              <Text style={[styles.backText, { color: colors.primaryText }]}>
                Notes
              </Text>
            </Pressable>

            <View style={styles.editorRightActions}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setDraftPinned((p) => !p);
                }}
                accessibilityRole="button"
                accessibilityLabel={draftPinned ? 'Unpin note' : 'Pin note'}
                style={({ pressed }) => [
                  styles.headerIconBtn,
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <Ionicons
                  name={draftPinned ? 'pin' : 'pin-outline'}
                  size={20}
                  color={draftPinned ? colors.primaryText : colors.textSecondary}
                />
              </Pressable>

              {activeEditor !== 'new' ? (
                <Pressable
                  onPress={handleDeleteFromEditor}
                  accessibilityRole="button"
                  accessibilityLabel="Delete note"
                  style={({ pressed }) => [
                    styles.headerIconBtn,
                    { opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <Ionicons
                    name="trash-outline"
                    size={20}
                    color={colors.overdue}
                  />
                </Pressable>
              ) : null}

              <Pressable
                onPress={saveAndCloseEditor}
                disabled={saving}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Done editing note"
                style={({ pressed }) => [
                  styles.donePill,
                  {
                    backgroundColor: pressed
                      ? colors.primaryPressed
                      : colors.primary,
                  },
                ]}
              >
                <Text
                  style={[styles.donePillText, { color: colors.onPrimary }]}
                >
                  Done
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Distraction-Free Writing Canvas */}
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={[
              styles.editorScroll,
              { paddingBottom: Math.max(insets.bottom, SPACING.xl) + 40 },
            ]}
          >
            <Text
              style={[styles.editorTimestamp, { color: colors.textTertiary }]}
            >
              {activeEditor !== 'new'
                ? formatEditorTimestamp(activeEditor.updated_at)
                : 'New Note'}
            </Text>

            <TextInput
              value={draftTitle}
              onChangeText={setDraftTitle}
              placeholder="Title"
              placeholderTextColor={colors.textTertiary}
              style={[styles.editorTitleInput, { color: colors.text }]}
              autoFocus={activeEditor === 'new'}
              returnKeyType="next"
            />

            <TextInput
              value={draftBody}
              onChangeText={setDraftBody}
              placeholder="Write anything — tire pressure, torque specs, shop contacts, ride checklist..."
              placeholderTextColor={colors.textTertiary}
              multiline
              textAlignVertical="top"
              style={[styles.editorBodyInput, { color: colors.text }]}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    ) : null;

  // ---------------- APPLE NOTES LIST VIEW ----------------
  const renderNoteRow = (note: FreeNote, idx: number) => {
    const snippet = note.body.replace(/\s+/g, ' ').trim();
    return (
      <Pressable
        key={note.id}
        onPress={() => openEditNote(note)}
        style={({ pressed }) => [
          styles.noteRow,
          idx > 0 && {
            borderTopWidth: 1,
            borderTopColor: colors.separator,
          },
          { opacity: pressed ? 0.72 : 1 },
        ]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            style={[styles.noteRowTitle, { color: colors.text }]}
            numberOfLines={1}
          >
            {note.title || 'Untitled'}
          </Text>
          <View style={styles.noteRowMeta}>
            <Text style={[styles.noteDate, { color: colors.textSecondary }]}>
              {formatNoteTimestamp(note.updated_at)}
            </Text>
            {snippet ? (
              <Text
                style={[styles.noteSnippet, { color: colors.textTertiary }]}
                numberOfLines={1}
              >
                {snippet}
              </Text>
            ) : null}
          </View>
        </View>

        <Pressable
          onPress={() => handleTogglePinInList(note)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={note.is_pinned ? 'Unpin note' : 'Pin note'}
          style={({ pressed }) => [
            styles.rowPinBtn,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons
            name={note.is_pinned ? 'pin' : 'pin-outline'}
            size={16}
            color={note.is_pinned ? colors.primaryText : colors.textTertiary}
          />
        </Pressable>
      </Pressable>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + SPACING.xs + 2,
            backgroundColor: colors.chrome,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.back();
          }}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => [
            styles.backBtn,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <Ionicons name="chevron-back" size={22} color={colors.primaryText} />
          <Text style={[styles.backText, { color: colors.primaryText }]}>
            Back
          </Text>
        </Pressable>

        <Text style={[styles.screenTitle, { color: colors.text }]}>Notes</Text>

        <Pressable
          onPress={openNewNote}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="New note"
          style={({ pressed }) => [
            styles.newNoteCircle,
            {
              backgroundColor: pressed ? colors.primaryPressed : colors.primary,
            },
          ]}
        >
          <Ionicons name="create-outline" size={19} color={colors.onPrimary} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.listScroll,
          { paddingBottom: Math.max(insets.bottom, SPACING.xl) + 32 },
        ]}
      >
        {/* Search Bar */}
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.inputBackground,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color={colors.textSecondary}
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search notes..."
            placeholderTextColor={colors.textTertiary}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchQuery.length > 0 ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
          ) : null}
        </View>

        {filteredNotes.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.emptyIconWrap,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="document-text-outline"
                size={28}
                color={colors.primaryText}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {searchQuery ? 'No matching notes' : 'No Notes Yet'}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Jot down anything freely — tire PSI, mechanic contacts, torque
              specs, or ride checklists.
            </Text>
            {!searchQuery ? (
              <Pressable
                onPress={openNewNote}
                style={({ pressed }) => [
                  styles.emptyBtn,
                  {
                    backgroundColor: pressed
                      ? colors.primaryPressed
                      : colors.primary,
                  },
                ]}
              >
                <Text
                  style={[styles.emptyBtnText, { color: colors.onPrimary }]}
                >
                  + New Note
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {pinnedNotes.length > 0 ? (
              <View style={styles.groupSection}>
                <Text
                  style={[styles.groupLabel, { color: colors.textSecondary }]}
                >
                  PINNED
                </Text>
                <View
                  style={[
                    styles.groupCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {pinnedNotes.map(renderNoteRow)}
                </View>
              </View>
            ) : null}

            {regularNotes.length > 0 ? (
              <View style={styles.groupSection}>
                <Text
                  style={[styles.groupLabel, { color: colors.textSecondary }]}
                >
                  NOTES ({regularNotes.length})
                </Text>
                <View
                  style={[
                    styles.groupCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {regularNotes.map(renderNoteRow)}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {editorOverlay}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 2,
    borderBottomWidth: 1,
  },
  backBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: SPACING.sm,
    gap: 2,
  },
  backText: {
    fontSize: 15,
    fontWeight: '700',
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  newNoteCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerIconBtn: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donePill: {
    minHeight: 36,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  donePillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  listScroll: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  searchBox: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
  },
  groupSection: {
    gap: SPACING.sm,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: SPACING.xs,
  },
  groupCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md + 2,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  noteRowTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  noteRowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  noteDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  noteSnippet: {
    flex: 1,
    fontSize: 12,
  },
  rowPinBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  editorScroll: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    gap: SPACING.md,
  },
  editorTimestamp: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  editorTitleInput: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    paddingVertical: 4,
  },
  editorBodyInput: {
    fontSize: 16,
    lineHeight: 24,
    minHeight: 360,
    paddingVertical: 4,
  },
});
