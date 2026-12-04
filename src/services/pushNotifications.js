import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './api';

const EXPO_TOKEN_STORAGE_KEY = 'expo_push_token_registered';
const EAS_PROJECT_ID =
  Constants.expoConfig?.extra?.eas?.projectId ||
  Constants.easConfig?.projectId ||
  'a59ae5de-5e4a-467f-8319-84c244806aa7';

// Configure OS-level foreground banner + sound behavior
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch (err) {
  console.warn('[Push] NotificationHandler setup skipped:', err.message);
}

/**
 * Configure MAX-importance Android Notification Channels so alerts wake
 * locked/screen-off devices, ring clearly, and bypass gentle battery Doze throttling.
 */
export async function setupAndroidNotificationChannels() {
  if (Platform.OS !== 'android') return;

  // expo-notifications NotificationChannelManager enums: AndroidImportance.MAX = 7, PUBLIC = 1
  const importanceMax = 7;
  const visibilityPublic = 1;

  try {
    await Notifications.setNotificationChannelAsync('lead-alerts-max', {
      name: 'Urgent Meta & Lead Alerts',
      importance: importanceMax,
      vibrationPattern: [0, 300, 150, 300, 150, 400],
      lightColor: '#2563EB',
      enableLights: true,
      enableVibrate: true,
      showBadge: true,
      bypassDnd: true,
      lockscreenVisibility: visibilityPublic,
      sound: 'default',
    });

    await Notifications.setNotificationChannelAsync('followup-alerts-max', {
      name: 'Scheduled Follow-Up Reminders',
      importance: importanceMax,
      vibrationPattern: [0, 250, 200, 250],
      lightColor: '#EA580C',
      enableLights: true,
      enableVibrate: true,
      showBadge: true,
      bypassDnd: true,
      lockscreenVisibility: visibilityPublic,
      sound: 'default',
    });
  } catch (err) {
    console.warn('[Push] Channel creation warning:', err.message);
  }
}

/**
 * Requests OS permission, extracts Expo Push Token + Native FCM Token, and persists
 * them to MongoDB via /api/notifications/register-token for Screen-OFF push delivery.
 */
export async function registerDeviceForPushNotifications() {
  if (Platform.OS === 'web') {
    return { supported: false, reason: 'Web platform uses live in-app polling' };
  }

  await setupAndroidNotificationChannels();

  if (!Device.isDevice) {
    return { supported: false, reason: 'Physical Android/iOS device required for FCM/APNs push tokens' };
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowCriticalAlerts: true,
        },
      });
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return { supported: true, granted: false, reason: 'Notification permission denied by user' };
    }

    let expoPushToken = '';
    try {
      const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID });
      expoPushToken = tokenRes?.data || '';
    } catch (expoErr) {
      console.warn('[Push] Expo token fetch warning (check FCM/google-services.json on EAS):', expoErr.message);
    }

    let devicePushToken = '';
    try {
      const devTokenRes = await Notifications.getDevicePushTokenAsync();
      devicePushToken = devTokenRes?.data ? String(devTokenRes.data) : '';
    } catch {
      // Optional native FCM token fallback
    }

    if (expoPushToken || devicePushToken) {
      await AsyncStorage.setItem(EXPO_TOKEN_STORAGE_KEY, expoPushToken || devicePushToken);
      await api.post('/notifications/register-token', {
        expoPushToken,
        devicePushToken,
        platform: Platform.OS,
        deviceName: `${Device.brand || ''} ${Device.modelName || ''}`.trim() || 'Mobile Device',
      });
    }

    return {
      supported: true,
      granted: true,
      expoPushToken,
      devicePushToken,
    };
  } catch (err) {
    console.warn('[Push] Registration failed:', err.message);
    return { supported: true, granted: false, error: err.message };
  }
}

export async function unregisterDevicePushToken() {
  try {
    const savedToken = await AsyncStorage.getItem(EXPO_TOKEN_STORAGE_KEY);
    if (savedToken) {
      await api.delete('/notifications/register-token', { data: { expoPushToken: savedToken } }).catch(() => {});
      await AsyncStorage.removeItem(EXPO_TOKEN_STORAGE_KEY);
    }
  } catch {}
}

/**
 * Triggers a local high-priority test notification (or backend remote push test)
 * so agents can verify lockscreen & audio delivery immediately.
 */
export async function triggerPushVerificationTest() {
  await setupAndroidNotificationChannels();
  try {
    const remoteRes = await api.post('/notifications/test-push');
    if (remoteRes?.data?.pushResult?.sent > 0) {
      return { mode: 'REMOTE_FCM_PUSH', ...remoteRes.data };
    }
  } catch {}

  if (Platform.OS !== 'web') {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'KisanConnect Alert Active',
        body: 'Lockscreen & Sound Channel ("lead-alerts-max") verified ready for Meta Lead notifications.',
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'TEST_PUSH' },
      },
      trigger: null,
    });
  }
  return { mode: 'LOCAL_CHANNEL_VERIFIED' };
}
