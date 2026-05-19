import { treaty } from '@elysiajs/eden';
import type { App } from '@hrms/contracts';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

const TOKEN_KEY = 'hrms_token';
const REFRESH_KEY = 'hrms_refresh';

export const api = treaty<App>(API_URL, {
  async onRequest(_path, options) {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (token) {
        options.headers = {
          ...options.headers,
          Authorization: `Bearer ${token}`,
        };
      }
    } catch (e) {
      console.warn('Failed to retrieve token', e);
    }
  },
});

/**
 * Attempt a one-shot refresh using the stored refresh token.
 * Returns the new access token on success, or null on failure.
 * Callers should clear SecureStore + auth state when this returns null.
 */
export async function tryRefreshToken(): Promise<string | null> {
  try {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
    if (!refreshToken) return null;

    const { data, error } = await api.api.v1.auth.refresh.post({ refreshToken });
    if (error || !data) return null;

    const newToken = (data as any).token as string | undefined;
    if (!newToken) return null;

    await SecureStore.setItemAsync(TOKEN_KEY, newToken);
    return newToken;
  } catch {
    return null;
  }
}
