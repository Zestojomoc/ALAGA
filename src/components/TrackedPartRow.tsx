import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { RADIUS, SPACING } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { MaintenanceItemWithStatus } from '../types/models';
import { formatNumber } from '../utils/formatters';

function shortenPartName(name: string): string {
  const map: Record<string, string> = {
    'Flyball/Rollers & Springs': 'Flyball & Springs',
    'Clutch Lining & Bell': 'Clutch & Bell',
    'Chain and Sprocket': 'Chain & Sprocket',
    'Brake Pads/Fluid': 'Brakes & Fluid',
  };
  return map[name] ?? name;
}

function formatCompactRemaining(item: MaintenanceItemWithStatus): string {
  if (item.remainingKm !== null) {
    if (item.remainingKm < 0) {
      return `${formatNumber(Math.abs(item.remainingKm))} km overdue`;
    }
    if (item.remainingKm === 0) {
      return 'Due now';
    }
    return `${formatNumber(item.remainingKm)} km left`;
  }
  if (item.remainingDays !== null) {
    if (item.remainingDays < 0) {
      return `${Math.abs(item.remainingDays)}d overdue`;
    }
    if (item.remainingDays === 0) {
      return 'Due today';
    }
    return `${item.remainingDays}d left`;
  }
  return 'No interval';
}

const SWIPE_THRESHOLD = -64;

interface TrackedPartRowProps {
  item: MaintenanceItemWithStatus;
  showDivider: boolean;
  onLogPress: (item: MaintenanceItemWithStatus) => void;
}

export function TrackedPartRow({
  item,
  showDivider,
  onLogPress,
}: TrackedPartRowProps) {
  const { colors } = useTheme();

  const progressAnim = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const didSwipeTrigger = useRef(false);

  const targetProgress = Math.max(0.05, Math.min(1, item.progress));

  useEffect(() => {
    progressAnim.setValue(0);
    Animated.timing(progressAnim, {
      toValue: targetProgress,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progressAnim, targetProgress, item.bike_id, item.id]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 12 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4 &&
        gesture.dx < 0,
      onPanResponderGrant: () => {
        didSwipeTrigger.current = false;
      },
      onPanResponderMove: (_, gesture) => {
        const clamped = Math.max(-108, Math.min(0, gesture.dx));
        translateX.setValue(clamped);
        if (clamped <= SWIPE_THRESHOLD && !didSwipeTrigger.current) {
          didSwipeTrigger.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
            () => {}
          );
        }
      },
      onPanResponderRelease: (_, gesture) => {
        const triggered = gesture.dx <= SWIPE_THRESHOLD;
        Animated.spring(translateX, {
          toValue: 0,
          friction: 7,
          tension: 80,
          useNativeDriver: true,
        }).start();
        if (triggered) {
          onLogPress(item);
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          friction: 7,
          tension: 80,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const statusColor =
    item.status === 'overdue'
      ? colors.overdue
      : item.status === 'due_soon'
      ? colors.dueSoon
      : colors.good;

  const animatedWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={[
        styles.rowContainer,
        showDivider && {
          borderTopWidth: 1,
          borderTopColor: colors.separator,
        },
      ]}
    >
      {/* Swipe-to-Log Revealed Action */}
      <View
        style={[
          styles.swipeActionBg,
          { backgroundColor: colors.primary },
        ]}
      >
        <Ionicons name="checkmark-done" size={16} color={colors.onPrimary} />
        <Text style={[styles.swipeActionText, { color: colors.onPrimary }]}>
          Log
        </Text>
      </View>

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.foreground,
          {
            backgroundColor: colors.surface,
            transform: [{ translateX }],
          },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onLogPress(item);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Log ${item.name}`}
          style={({ pressed }) => [
            styles.trackedRow,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <View style={styles.trackedTop}>
            <View style={styles.trackedLeft}>
              <View
                style={[styles.tinyDot, { backgroundColor: statusColor }]}
              />
              <Text
                style={[styles.trackedName, { color: colors.text }]}
                numberOfLines={1}
              >
                {shortenPartName(item.name)}
              </Text>
            </View>

            <View style={styles.trackedRight}>
              <Text
                style={[
                  styles.trackedRemaining,
                  {
                    color:
                      item.status === 'good'
                        ? colors.textSecondary
                        : statusColor,
                  },
                ]}
                numberOfLines={1}
              >
                {formatCompactRemaining(item)}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={15}
                color={colors.textTertiary}
              />
            </View>
          </View>

          <View
            style={[
              styles.slimProgressTrack,
              { backgroundColor: colors.inputBackground },
            ]}
          >
            <Animated.View
              style={[
                styles.slimProgressFill,
                {
                  backgroundColor: statusColor,
                  width: animatedWidth,
                },
              ]}
            />
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowContainer: {
    position: 'relative',
    overflow: 'hidden',
  },
  swipeActionBg: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingRight: SPACING.xl,
    gap: 6,
  },
  swipeActionText: {
    fontSize: 13,
    fontWeight: '800',
  },
  foreground: {
    width: '100%',
  },
  trackedRow: {
    paddingVertical: SPACING.md + 2,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  trackedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  trackedLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  tinyDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  trackedName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  trackedRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trackedRemaining: {
    fontSize: 12,
    fontWeight: '600',
  },
  slimProgressTrack: {
    height: 3,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  slimProgressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
});
