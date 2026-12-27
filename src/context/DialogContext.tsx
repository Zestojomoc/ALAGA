import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { createContext, useCallback, useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { RADIUS, SPACING } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

export interface DialogAction {
  label: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void | Promise<void>;
}

export interface DialogOptions {
  title: string;
  message?: string;
  tone?: 'default' | 'warning' | 'destructive';
  actions?: DialogAction[];
}

interface DialogContextValue {
  showDialog: (options: DialogOptions) => void;
}

const DialogContext = createContext<DialogContextValue>({
  showDialog: () => {},
});

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const [dialog, setDialog] = useState<DialogOptions | null>(null);

  const showDialog = useCallback((options: DialogOptions) => {
    setDialog(options);
  }, []);

  const closeDialog = useCallback(() => {
    setDialog(null);
  }, []);

  const handleActionPress = async (action: DialogAction) => {
    Haptics.selectionAsync().catch(() => {});
    setDialog(null);
    if (action.onPress) {
      await action.onPress();
    }
  };

  const actions: DialogAction[] =
    dialog?.actions && dialog.actions.length > 0
      ? dialog.actions
      : [{ label: 'OK', style: 'default' }];

  const tone = dialog?.tone ?? (actions.some((a) => a.style === 'destructive') ? 'destructive' : 'default');
  const iconConfig =
    tone === 'destructive'
      ? { name: 'trash-outline' as const, color: colors.overdue, bg: colors.overdueSoft }
      : tone === 'warning'
      ? { name: 'alert-circle-outline' as const, color: colors.dueSoon, bg: colors.dueSoonSoft }
      : { name: 'information-circle-outline' as const, color: colors.primaryText, bg: colors.primarySoft };

  return (
    <DialogContext.Provider value={{ showDialog }}>
      {children}

      <Modal
        visible={Boolean(dialog)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDialog}
      >
        <View style={styles.root}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
            onPress={closeDialog}
          />

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: iconConfig.bg }]}>
              <Ionicons
                name={iconConfig.name}
                size={24}
                color={iconConfig.color}
              />
            </View>

            <Text style={[styles.title, { color: colors.text }]}>
              {dialog?.title}
            </Text>

            {dialog?.message ? (
              <Text style={[styles.message, { color: colors.textSecondary }]}>
                {dialog.message}
              </Text>
            ) : null}

            <View style={styles.actionsRow}>
              {actions.map((action, idx) => {
                const isDestructive = action.style === 'destructive';
                const isCancel = action.style === 'cancel';
                const bg = isDestructive
                  ? colors.overdue
                  : isCancel
                  ? colors.inputBackground
                  : colors.primary;
                const fg = isDestructive
                  ? colors.onDestructive
                  : isCancel
                  ? colors.text
                  : colors.onPrimary;

                return (
                  <Pressable
                    key={`${action.label}-${idx}`}
                    onPress={() => handleActionPress(action)}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      {
                        backgroundColor: bg,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.actionLabel, { color: fg }]}>
                      {action.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  return useContext(DialogContext);
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 22,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: SPACING.sm + 2,
    marginTop: SPACING.md,
  },
  actionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
});
