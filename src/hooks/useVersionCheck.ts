import { useState, useEffect } from 'react';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { api } from '../api/client';

export function useVersionCheck() {
  const [isChecking, setIsChecking] = useState(true);
  const [isUpgradeRequired, setIsUpgradeRequired] = useState(false);

  useEffect(() => {
    async function checkVersion() {
      try {
        const { data, error } = await api.get<{ minVersion: string; currentVersion: string }>(
          '/config/mobile-version',
        );
        if (error || !data) {
          // Fail open on the version gate: if the API is unreachable we don't
          // want to brick the app on first launch. Server-side auth/health
          // checks will catch genuine outages.
          setIsUpgradeRequired(false);
          return;
        }

        const { minVersion } = data as { minVersion: string; currentVersion: string };
        const localVersion =
          Constants.expoConfig?.version ||
          Application.nativeApplicationVersion ||
          '1.0.0';

        if (isVersionLower(localVersion, minVersion)) {
          setIsUpgradeRequired(true);
        }
      } catch (e) {
        console.warn('Failed to check app version:', e);
      } finally {
        setIsChecking(false);
      }
    }

    checkVersion();
  }, []);

  return { isChecking, isUpgradeRequired };
}

function isVersionLower(local: string, required: string): boolean {
  const v1Parts = local.split('.').map(Number);
  const v2Parts = required.split('.').map(Number);

  for (let i = 0; i < Math.max(v1Parts.length, v2Parts.length); ++i) {
    const p1 = v1Parts[i] || 0;
    const p2 = v2Parts[i] || 0;
    if (p1 < p2) return true;
    if (p1 > p2) return false;
  }
  return false;
}
