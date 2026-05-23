import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { api, tryRefreshToken } from '../api/client';
import { registerForPushNotifications, unregisterPushNotifications } from '../services/pushNotifications';

export interface Employee {
  _id: string;
  empId?: string;
  name?: string;
  designation?: string;
  department?: { _id: string; name: string } | string;
  phone?: string;
  personalEmail?: string;
  address?: string;
  dateOfJoining?: string;
  dateOfBirth?: string | null;
  status?: string;
  bloodGroup?: string;
  emergencyContact?: string;
  linkedIn?: string;
  bio?: string;
  avatar?: string;
  avatarUrl?: string;
  canMarkAttendance?: boolean;
  onboardingStatus?: string;
}

export interface User {
  _id: string;
  email: string;
  role: 'admin' | 'hr' | 'employee';
  name?: string;
  employee?: Employee | string;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  isHydrated: boolean;
  login: (token: string, refreshToken: string, user: User) => Promise<void>;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
}

export function getEmployee(user: User | null): Employee {
  if (!user?.employee) return {} as Employee;
  if (typeof user.employee === 'string') return { _id: user.employee } as Employee;
  return user.employee;
}

export function getEmployeeId(user: User | null): string | undefined {
  if (!user?.employee) return undefined;
  if (typeof user.employee === 'string') return user.employee;
  return user.employee._id;
}

const TOKEN_KEY = 'hrms_token';
const REFRESH_KEY = 'hrms_refresh';

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  refreshToken: null,
  user: null,
  isHydrated: false,

  login: async (token, refreshToken, user) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
    set({ token, refreshToken, user });
    // Best-effort push registration (silent on emulator / declined permission)
    registerForPushNotifications().catch((e) => console.warn('push registration failed', e));
  },

  logout: async () => {
    await unregisterPushNotifications().catch(() => {});
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
    set({ token: null, refreshToken: null, user: null });
  },

  hydrate: async () => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);

      if (!token) {
        set({ isHydrated: true });
        return;
      }

      set({ token, refreshToken });

      let { data, error } = await api.get<{ user: User }>('/auth/me');

      if (error && refreshToken) {
        const newToken = await tryRefreshToken();
        if (newToken) {
          set({ token: newToken });
          ({ data, error } = await api.get<{ user: User }>('/auth/me'));
        }
      }

      if (error || !data) {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
        await SecureStore.deleteItemAsync(REFRESH_KEY);
        set({ token: null, refreshToken: null, user: null, isHydrated: true });
        return;
      }

      set({ user: (data as { user: User }).user, isHydrated: true });
      // Token is valid → make sure push registration is current
      registerForPushNotifications().catch(() => {});
    } catch (e) {
      console.warn('Hydration failed', e);
      set({ isHydrated: true });
    }
  },
}));
