import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { APP_CONFIG } from '../constants/config';
import { useSettingsStore } from '../store/useSettingsStore';

const REST_TIMER_CHANNEL_ID = 'ironpulse-rest-timer';
let handlerConfigured = false;
let channelConfigured = false;

export function configureRestTimerNotifications(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const soundEnabled = useSettingsStore.getState().settings.timer_sound_enabled;
      const isForeground = AppState.currentState === 'active';
      return {
        shouldShowBanner: !isForeground,
        shouldShowList: !isForeground,
        shouldPlaySound: soundEnabled,
        shouldSetBadge: false,
      };
    },
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelConfigured) return;
  channelConfigured = true;
  try {
    await Notifications.setNotificationChannelAsync(REST_TIMER_CHANNEL_ID, {
      name: 'Rest Timer Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
      vibrationPattern: [0, 250, 150, 250],
      sound: 'default',
    });
  } catch {
    // Ignore channel setup errors on unsupported environments
  }
}

async function ensurePermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function scheduleRestEndNotification(params: {
  endTimestamp: number;
  exerciseName?: string | null;
}): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const remainingMs = params.endTimestamp - Date.now();
  if (remainingMs <= 800) return null;

  configureRestTimerNotifications();
  const hasPermission = await ensurePermissions();
  if (!hasPermission) return null;

  await ensureAndroidChannel();

  const soundEnabled = useSettingsStore.getState().settings.timer_sound_enabled;

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `${APP_CONFIG.APP_NAME} • Rest Complete`,
        body: params.exerciseName
          ? `Time for your next set of ${params.exerciseName}.`
          : 'Rest timer finished — ready for your next set.',
        sound: soundEnabled ? 'default' : false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(params.endTimestamp),
        channelId: Platform.OS === 'android' ? REST_TIMER_CHANNEL_ID : undefined,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function cancelRestEndNotification(notificationId: string | null): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Ignore if already delivered or cancelled
  }
}
