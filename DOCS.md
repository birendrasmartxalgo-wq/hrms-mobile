# Mobile Client Phase 0: Documentation & Discovery

This document serves as the technical foundation for the Expo 55 mobile client. It defines the specific tools, libraries, and patterns that will be used to fulfill the requirements, ensuring zero technical ambiguity during implementation.

---

## 1. Expo 55 & Project Initialization

### Approved Tools
- **Framework:** Expo SDK 55
- **Routing:** Expo Router
- **Package Manager:** Bun (monorepo integration)

### Setup Commands
To initialize the project within the Bun monorepo, use the following commands from the project root:
```bash
bunx create-expo-app@latest apps/mobile -t expo-template-blank-typescript
```
After initialization, the `package.json` inside `apps/mobile` should include:
```json
"dependencies": {
  "@hrms/contracts": "workspace:*",
  "expo": "~55.0.0",
  "expo-router": "~4.0.0",
  ...
}
```

### App Configuration (`app.json`)
The `app.json` file must define the bundle identifiers, versioning, and required plugins:
```json
{
  "expo": {
    "name": "SmartX HRMS",
    "slug": "smartx-hrms-mobile",
    "version": "1.0.0",
    "ios": {
      "bundleIdentifier": "com.smartxalgo.hrms"
    },
    "android": {
      "package": "com.smartxalgo.hrms"
    },
    "plugins": [
      "expo-router",
      "expo-camera",
      "expo-sqlite",
      "expo-font",
      "expo-secure-store"
    ]
  }
}
```

---

## 2. UI/UX & Styling

### Approved Tools
- **Theming:** NativeWind v4 (TailwindCSS) utilizing CSS Variables for a single-file theme approach, combined with `react-native-reanimated` for micro-animations.
- **Glass Effects:** `expo-glass-effect` (uses iOS native `UIVisualEffectView` and Android fallbacks).

### Single-File Theme (CSS Variables)
With NativeWind v4, you can define colors in a global `global.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: #f8fafc;
    --foreground: #0f172a;
    --primary: #4f46e5;
    --primary-foreground: #ffffff;
    --card: rgba(255, 255, 255, 0.7);
  }
  .dark {
    --background: #0f172a;
    --foreground: #f8fafc;
    --primary: #6366f1;
    --primary-foreground: #ffffff;
    --card: rgba(30, 41, 59, 0.7);
  }
}
```

### Glass Effect Component
Using `expo-glass-effect`:
```tsx
import { GlassView } from 'expo-glass-effect';
import { View, Text } from 'react-native';

export function GlassCard({ children }) {
  return (
    <View className="overflow-hidden rounded-2xl">
      <GlassView style={{ position: 'absolute', width: '100%', height: '100%' }} glassEffectStyle="regular" />
      <View className="p-4">{children}</View>
    </View>
  );
}
```

---

## 3. Eden Treaty & Data Fetching

### Approved Tools
- **API Client:** Eden Treaty (`@elysiajs/eden`)
- **Shared Types:** `@hrms/contracts` (Workspace package)

### Setup
Ensure the local `@hrms/contracts` is linked. In `apps/mobile/src/api/client.ts`:
```ts
import { treaty } from '@elysiajs/eden';
import type { App } from '@hrms/contracts';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000'; // 10.0.2.2 for Android emulator

export const api = treaty<App>(API_URL, {
  onRequest: async (path, options) => {
    const token = await SecureStore.getItemAsync('hrms_token');
    if (token) {
      options.headers = {
        ...options.headers,
        Authorization: `Bearer ${token}`
      };
    }
  }
});
```
*Usage Example:*
```ts
const { data, error } = await api.api.v1.auth.me.get();
```

---

## 4. Offline Support & SQLite Sync

### Approved Tools
- **Local DB:** `expo-sqlite`
- **Sync Strategy:** Hydrate SQLite cache on app startup; queue `POST`/`PUT` actions in an `offline_actions` table if network is down.

### SQLite Setup (`src/db/client.ts`)
```ts
import * as SQLite from 'expo-sqlite';

export async function initDb() {
  const db = await SQLite.openDatabaseAsync('hrms_cache.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS attendance_cache (
      id TEXT PRIMARY KEY,
      date TEXT,
      status TEXT,
      synced INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS offline_actions (
      id TEXT PRIMARY KEY,
      type TEXT,
      payload TEXT,
      createdAt TEXT
    );
  `);
  return db;
}
```

---

## 5. Native Device Features

### Camera (Selfies)
Using `expo-camera`:
```tsx
import { CameraView, useCameraPermissions } from 'expo-camera';

export function PunchInCamera() {
  const [permission, requestPermission] = useCameraPermissions();
  if (!permission?.granted) return <Button title="Grant Camera" onPress={requestPermission} />;
  
  return (
    <CameraView style={{ flex: 1 }} facing="front">
      <Button title="Take Selfie" onPress={handleSnap} />
    </CameraView>
  );
}
```

### Push Notifications
Using `expo-notifications`:
```ts
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotifications() {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;
  const token = (await Notifications.getExpoPushTokenAsync()).data;
  return token;
}
```

### Presigned S3 Uploads (fetch/XHR)
To bypass the backend for heavy files:
```ts
async function uploadToS3(fileUri: string, presignedUrl: string) {
  const response = await fetch(fileUri);
  const blob = await response.blob();
  
  await fetch(presignedUrl, {
    method: 'PUT',
    body: blob,
    headers: {
      'Content-Type': blob.type,
    },
  });
}
```

---

## 6. Versioning & Mandatory Upgrades

### Strategy
1. The API exposes `GET /api/v1/config/mobile-version` returning `{ minVersion: "1.2.0", currentVersion: "1.3.0" }`.
2. On app mount in `app/_layout.tsx`, the app compares `Constants.expoConfig.version` to `minVersion`.
3. If the local version is lower, it intercepts routing and displays an un-dismissible `UpgradeScreen` with store links.

### Version Check Snippet
```ts
import Constants from 'expo-constants';
import * as Application from 'expo-application';

const localVersion = Constants.expoConfig?.version || Application.nativeApplicationVersion;

// Basic semver check
if (isVersionLower(localVersion, remoteConfig.minVersion)) {
  // Show Upgrade Blocking UI
}
```
