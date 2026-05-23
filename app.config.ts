/**
 * Dynamic Expo config — switches package id / bundle id / display name
 * by APP_VARIANT so dev, preview, and production builds can coexist on the
 * same device without conflicting.
 *
 * Usage:
 *   APP_VARIANT=dev     bunx expo run:android --variant release   → com.smartxalgo.hrms.dev
 *   APP_VARIANT=preview bunx expo run:android --variant release   → com.smartxalgo.hrms.preview
 *   bunx expo run:android --variant release                       → com.smartxalgo.hrms
 *
 * Switching variants requires a fresh `bunx expo prebuild --clean --platform android`
 * because the package name is baked into android/ during prebuild.
 *
 * Read APP_VARIANT before this module is consumed by `expo prebuild` /
 * `expo start`. PowerShell: `$env:APP_VARIANT='dev'; bunx expo …`.
 * bash/zsh: `APP_VARIANT=dev bunx expo …`.
 */
import type { ExpoConfig, ConfigContext } from 'expo/config';

type Variant = 'dev' | 'preview' | 'production';

const BASE_PACKAGE = 'com.smartxalgo.hrms';
const BASE_NAME = 'SmartX HRMS';

function resolveVariant(): Variant {
  const v = (process.env.APP_VARIANT ?? '').toLowerCase();
  if (v === 'dev' || v === 'development') return 'dev';
  if (v === 'preview' || v === 'staging') return 'preview';
  return 'production';
}

function variantSuffix(v: Variant): string {
  return v === 'production' ? '' : `.${v}`;
}

function variantName(v: Variant): string {
  return v === 'production' ? BASE_NAME : `${BASE_NAME} (${v[0].toUpperCase() + v.slice(1)})`;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = resolveVariant();
  const pkg = BASE_PACKAGE + variantSuffix(variant);
  const displayName = variantName(variant);

  return {
    ...config,
    name: displayName,
    slug: 'mobile',
    scheme: 'smartxalgohrms',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    experiments: {
      reactCompiler: true,
    },
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: pkg,
      infoPlist: {
        NSCameraUsageDescription:
          'We need camera access to capture selfies during punch in/out.',
        NSLocationWhenInUseUsageDescription:
          'We need your location to verify office geofence during punch in/out.',
      },
    },
    android: {
      package: pkg,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#ffffff',
      },
      predictiveBackGestureEnabled: false,
      permissions: [
        'android.permission.CAMERA',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
      ],
    },
    web: { favicon: './assets/favicon.png' },
    plugins: [
      'expo-router',
      'expo-sqlite',
      'expo-secure-store',
      'expo-notifications',
      [
        'expo-camera',
        {
          cameraPermission:
            'We need camera access to capture selfies during punch in/out.',
        },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'We need your location to verify office geofence during punch in/out.',
        },
      ],
      [
        'expo-navigation-bar',
        {
          enforceContrast: false,
        },
      ],
    ],
    extra: {
      variant,
      eas: {
        projectId: '01a66109-20f6-4e95-a054-036324acb3b6',
      },
    },
  };
};
