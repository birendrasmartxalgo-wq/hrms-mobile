import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';
const REGISTERED_TOKEN_KEY = 'hrms_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function getProjectId(): Promise<string | undefined> {
  return (
    Constants?.expoConfig?.extra?.eas?.projectId ||
    (Constants as any)?.easConfig?.projectId
  );
}

/**
 * Request permission, fetch the Expo push token, and POST it to the API.
 * Idempotent — if the same token was already registered for this device, skips the POST.
 *
 * Returns the token (or null on failure / declined permission).
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    // Push tokens only work on physical devices — emulators silently fail otherwise.
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  let granted = existing.granted;
  if (!granted) {
    const req = await Notifications.requestPermissionsAsync();
    granted = req.granted;
  }
  if (!granted) return null;

  let token: string;
  try {
    const projectId = await getProjectId();
    const result = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    token = result.data;
  } catch (e) {
    console.warn('getExpoPushTokenAsync failed', e);
    return null;
  }

  const alreadyRegistered = await SecureStore.getItemAsync(REGISTERED_TOKEN_KEY);
  if (alreadyRegistered === token) return token;

  const authToken = await SecureStore.getItemAsync('hrms_token');
  if (!authToken) {
    // Not logged in — defer registration to next launch after login.
    return token;
  }

  try {
    const res = await fetch(`${API_URL}/api/v1/profile/push-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        token,
        platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
      }),
    });
    if (res.ok) {
      await SecureStore.setItemAsync(REGISTERED_TOKEN_KEY, token);
    }
  } catch (e) {
    console.warn('Failed to register push token', e);
  }

  return token;
}

export async function unregisterPushNotifications(): Promise<void> {
  const token = await SecureStore.getItemAsync(REGISTERED_TOKEN_KEY);
  if (!token) return;
  const authToken = await SecureStore.getItemAsync('hrms_token');
  if (!authToken) {
    await SecureStore.deleteItemAsync(REGISTERED_TOKEN_KEY);
    return;
  }
  try {
    await fetch(`${API_URL}/api/v1/profile/push-token`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ token }),
    });
  } catch (e) {
    console.warn('Failed to unregister push token', e);
  } finally {
    await SecureStore.deleteItemAsync(REGISTERED_TOKEN_KEY);
  }
}
