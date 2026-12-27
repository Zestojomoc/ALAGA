import { Platform } from 'react-native';
import {
  getAllEnabledMaintenanceItems,
  getAppSetting,
  setAppSetting,
} from '../db/repository';
import { addDaysISO, parseISODate } from './formatters';

const REMINDERS_KEY = 'reminders_enabled';

interface NotificationsModule {
  setNotificationHandler: (handler: unknown) => void;
  setNotificationChannelAsync: (
    channelId: string,
    channel: Record<string, unknown>
  ) => Promise<unknown>;
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
  cancelAllScheduledNotificationsAsync: () => Promise<void>;
  scheduleNotificationAsync: (request: {
    content: {
      title: string;
      body: string;
      sound?: boolean;
    };
    trigger: {
      type: string;
      date: Date;
      channelId?: string;
    };
  }) => Promise<string>;
}

function getNotificationsModule(): NotificationsModule | null {
  // Keep null until `npx expo install expo-notifications` is installed so Metro
  // never triggers an unknown-module RedBox in dev mode.
  return null;
}

export function isNotificationsAvailable(): boolean {
  return getNotificationsModule() !== null;
}

export async function getRemindersEnabled(): Promise<boolean> {
  const val = await getAppSetting(REMINDERS_KEY);
  return val === '1';
}

export async function setRemindersEnabled(
  enabled: boolean
): Promise<{ ok: boolean; reason?: string; scheduledCount?: number }> {
  if (!enabled) {
    await setAppSetting(REMINDERS_KEY, '0');
    const Notifications = getNotificationsModule();
    if (Notifications) {
      await Notifications.cancelAllScheduledNotificationsAsync().catch(
        () => {}
      );
    }
    return { ok: true, scheduledCount: 0 };
  }

  const Notifications = getNotificationsModule();
  if (!Notifications) {
    return {
      ok: false,
      reason:
        'Run "npx expo install expo-notifications" in your terminal (when online) to enable Android local push reminders.',
    };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('alaga-maintenance', {
      name: 'Maintenance Reminders',
      importance: 4, // HIGH
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#F8C61E',
    }).catch(() => {});
  }

  const current = await Notifications.getPermissionsAsync();
  let finalStatus = current.status;
  if (finalStatus !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    finalStatus = req.status;
  }

  if (finalStatus !== 'granted') {
    return {
      ok: false,
      reason: 'Notification permission was denied in Android settings.',
    };
  }

  await setAppSetting(REMINDERS_KEY, '1');
  const count = await syncMaintenanceReminders();
  return { ok: true, scheduledCount: count };
}

export async function syncMaintenanceReminders(): Promise<number> {
  const enabled = await getRemindersEnabled();
  const Notifications = getNotificationsModule();
  if (!enabled || !Notifications) return 0;

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    await Notifications.cancelAllScheduledNotificationsAsync();

    const items = await getAllEnabledMaintenanceItems();
    const now = Date.now();
    let scheduled = 0;

    for (const item of items) {
      if (item.interval_days <= 0 || !item.last_service_date) continue;

      const dueISO = addDaysISO(item.last_service_date, item.interval_days);
      const dueDate = parseISODate(dueISO);
      dueDate.setHours(9, 0, 0, 0);

      // Schedule Due-Soon reminder
      if (item.due_soon_days > 0) {
        const soonISO = addDaysISO(dueISO, -item.due_soon_days);
        const soonDate = parseISODate(soonISO);
        soonDate.setHours(9, 0, 0, 0);

        if (soonDate.getTime() > now) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `${item.bike_name} · ${item.name} Due Soon`,
              body: `Scheduled in ${item.due_soon_days} days (${dueISO}). Tap ALAGA to log when serviced.`,
              sound: true,
            },
            trigger: {
              type: 'date',
              date: soonDate,
              channelId: 'alaga-maintenance',
            },
          });
          scheduled++;
        }
      }

      // Schedule Due-Date reminder
      if (dueDate.getTime() > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${item.bike_name} · ${item.name} Due Today`,
            body: `Time to service ${item.name} on ${item.bike_name}.`,
            sound: true,
          },
          trigger: {
            type: 'date',
            date: dueDate,
            channelId: 'alaga-maintenance',
          },
        });
        scheduled++;
      }
    }

    return scheduled;
  } catch {
    return 0;
  }
}
