# HRMS Mobile — Architecture & Route Map

> Auto-generated traversable architecture reference using Mermaid diagrams.

---

## 1. App Boot & Auth Flow

```mermaid
flowchart TD
    LAUNCH["App Launch"] --> ROOT["_layout.tsx\n(RootLayout)"]
    ROOT --> QCP["QueryClientProvider"]
    QCP --> INNER["RootLayoutInner"]

    INNER --> HYDRATE{"useAuthStore.hydrate()\nisHydrated?"}
    HYDRATE -- No --> SPLASH["⏳ Splash / Loading"]
    HYDRATE -- Yes --> VCHECK{"useVersionCheck()\nisUpgradeRequired?"}

    VCHECK -- Yes --> UPGRADE["UpgradeRequired\n(full-screen block)"]
    VCHECK -- No --> AUTH{"token exists?"}

    AUTH -- No --> LOGIN["/login"]
    AUTH -- Yes --> TABS["/(tabs)"]

    LOGIN -- "router.replace('/(tabs)')" --> TABS
    TABS -- "logout → router.replace('/login')" --> LOGIN

    subgraph "Boot Services"
        INITDB["initDb()"]
        DRAIN["drainQueue()\n(on AppState → active)"]
        PERF["mark('app:tti')"]
    end

    INNER -.-> INITDB
    INNER -.-> DRAIN
    INNER -.-> PERF

    style LAUNCH fill:#4A90D9,color:#fff
    style LOGIN fill:#E74C3C,color:#fff
    style TABS fill:#27AE60,color:#fff
    style UPGRADE fill:#F39C12,color:#fff
```

---

## 2. Complete Route Hierarchy

```mermaid
flowchart TD
    ROOT["/ (index.tsx)\nRedirect"]
    ROOT -- "token?" --> TABS
    ROOT -- "no token" --> LOGIN

    subgraph STACK["Stack Navigator (_layout.tsx)"]
        direction TB

        LOGIN["/login\n🔒 Auth Screen"]

        subgraph TABS["/(tabs) — Bottom Tab Navigator"]
            direction LR
            TAB_HOME["🏠 Home\n/(tabs)/index"]
            TAB_ATT["⏰ Attendance\n/(tabs)/attendance"]
            TAB_CHAT["💬 Chat\n/(tabs)/chat"]
            TAB_CAL["📅 Calendar\n/(tabs)/calendar"]
        end

        subgraph EMPLOYEE_ROUTES["Employee Routes (Stack Screens)"]
            direction TB
            TASKS["/tasks\nTasks"]
            LEAVES["/leaves\nLeaves"]
            ANNOUNCE["/announcements\nAnnouncements"]
            PAYROLL["/payroll\nSalary Slips"]
            DOCS["/documents\nMy Documents"]
            HOLIDAYS["/holidays\nHolidays"]
            TEAM["/team\nMy Team"]
            HELP["/help\nHelp & Support"]
            PROFILE["/profile\nProfile"]
            PROFILE_EDIT["/profile-edit\nEdit Profile"]
            CHANGE_PW["/change-password\nChange Password"]
        end

        subgraph CHAT_ROUTES["Chat Routes (Stack Screens)"]
            direction TB
            CHAT_ID["/chat/[id]\nChat Conversation"]
            GROUP_INFO["/chat/group-info\nGroup Info"]
        end

        subgraph HR_ROUTES["HR / Admin Routes (Stack Screens)"]
            direction TB
            APPROVALS["/approvals\nApprovals"]
            EMPLOYEES["/employees\nEmployees"]
            ENROLL["/enroll\nEnroll Employee"]
            SALARY_CFG["/salary-config\nSalary Config"]
        end

        NOTIF["/notifications\n🔔 Modal Presentation"]
    end

    style TABS fill:#2ECC71,color:#fff
    style EMPLOYEE_ROUTES fill:#3498DB,color:#fff
    style CHAT_ROUTES fill:#9B59B6,color:#fff
    style HR_ROUTES fill:#E67E22,color:#fff
    style NOTIF fill:#E74C3C,color:#fff
    style LOGIN fill:#95A5A6,color:#fff
```

---

## 3. Navigation Graph (Who navigates where)

```mermaid
flowchart LR
    HOME["🏠 Home\n/(tabs)/index"]

    HOME -->|"tile"| TASKS["/tasks"]
    HOME -->|"tile"| LEAVES["/leaves"]
    HOME -->|"tile"| ANNOUNCE["/announcements"]
    HOME -->|"tile"| PAYROLL["/payroll"]
    HOME -->|"tile"| DOCS["/documents"]
    HOME -->|"tile"| HOLIDAYS["/holidays"]
    HOME -->|"tile"| TEAM["/team"]
    HOME -->|"tile"| HELP["/help"]
    HOME -->|"tile"| PROFILE["/profile"]
    HOME -->|"🔔 bell"| NOTIF["/notifications"]
    HOME -->|"HR tile"| APPROVALS["/approvals"]
    HOME -->|"HR tile"| EMPLOYEES["/employees"]

    PROFILE -->|"edit"| PROFILE_EDIT["/profile-edit"]
    PROFILE -->|"password"| CHANGE_PW["/change-password"]

    CHAT_TAB["💬 Chat Tab\n/(tabs)/chat"] -->|"tap row"| CHAT_ID["/chat/[id]"]
    CHAT_ID -->|"group info btn"| GROUP_INFO["/chat/group-info"]

    EMPLOYEES -->|"Enroll btn"| ENROLL["/enroll"]
    EMPLOYEES -->|"tap emp"| SALARY_CFG["/salary-config"]

    style HOME fill:#2ECC71,color:#fff
    style NOTIF fill:#E74C3C,color:#fff
    style APPROVALS fill:#E67E22,color:#fff
    style EMPLOYEES fill:#E67E22,color:#fff
```

---

## 4. Component Mount Tree

```mermaid
flowchart TD
    subgraph ROOT_PROVIDERS["Root Providers"]
        QCP["QueryClientProvider"]
        STATUS["StatusBar"]
    end

    QCP --> LAYOUT["RootLayoutInner"]
    LAYOUT --> STACK["Stack Navigator"]

    STACK --> TABS_LAYOUT["TabLayout\n(tabs)/_layout.tsx"]

    subgraph TAB_HOME["Home Screen"]
        H_GLASS["GlassContainer\n(welcome card)"]
        H_SECTION["SectionHeader (HR / Workspace)"]
        H_TILES["Tile Grid → Icon(*)"]
        H_NATIVE["NativeButton\n(Logout)"]
    end

    subgraph TAB_ATT["Attendance Screen"]
        A_GLASS["GlassContainer\n(status card)"]
        A_BANNER["Banner\n(queue / repunch status)"]
        A_PUNCH["PunchFlow\n(modal component)"]
    end

    subgraph TAB_CHAT["Chat List Screen"]
        C_AVATAR["Avatar\n(per conversation)"]
    end

    subgraph TAB_CAL["Calendar Screen"]
        CAL_APPBAR["AppBar\n(custom header)"]
        CAL_ICON["Icon\n(chevrons, dots)"]
    end

    TABS_LAYOUT --> TAB_HOME
    TABS_LAYOUT --> TAB_ATT
    TABS_LAYOUT --> TAB_CHAT
    TABS_LAYOUT --> TAB_CAL

    subgraph TEAM_SCR["/team Screen"]
        T_SEARCH["SearchBar"]
        T_LISTCARD["ListCard"]
        T_AVSTAT["AvatarWithStatus"]
        T_ACTION["ActionButton (chat/phone)"]
    end

    subgraph LEAVES_SCR["/leaves Screen"]
        L_CHIPGRP["ChipGroup + Chip"]
        L_MODAL["ModalSheet"]
        L_FOOTER["ActionFooter"]
        L_EMPTY["EmptyState"]
    end

    subgraph APPROVALS_SCR["/approvals Screen"]
        AP_SECTION["SectionHeader"]
        AP_BADGE["StatusBadge"]
        AP_MODAL["ModalSheet"]
        AP_EMPTY["EmptyState"]
    end

    STACK --> TEAM_SCR
    STACK --> LEAVES_SCR
    STACK --> APPROVALS_SCR

    style ROOT_PROVIDERS fill:#34495E,color:#fff
    style TAB_HOME fill:#2ECC71,color:#fff
    style TAB_ATT fill:#3498DB,color:#fff
    style TAB_CHAT fill:#9B59B6,color:#fff
    style TAB_CAL fill:#E67E22,color:#fff
```

---

## 5. Component Registry

### 5a. Core Components (`src/components/core/`)

Platform primitives that wrap native APIs or provide foundational building blocks.

```mermaid
classDiagram
    class Icon {
        +name: IconName (45 icons)
        +size: number
        +color: string
        +stroke: number
        Used by: ALL screens
    }

    class AppBar {
        +title +subtitle
        +leading +trailing: ReactNode
        +onBack +dense +transparent
        Used by: Calendar
    }

    class Avatar {
        +name +size +url
        Color hash from name
        Used by: Chat, Profile
    }

    class GlassContainer {
        +children +style
        +intensity +padded
        iOS: expo-glass-effect
        Used by: Home, Attendance, Leaves, Tasks
    }

    class NativeButton {
        +title +onPress +disabled
        iOS=SwiftUI, Android=Compose
        Used by: ActionFooter, Modals
    }

    class Field {
        +label +hint +error +required
        Form input wrapper
        Used by: Enroll, ProfileEdit
    }

    class NativeInput {
        Native text input
        Used by: Various forms
    }

    class PunchFlow {
        +open +mode +employeeId
        Camera + Geo + S3 Upload
        Offline queue fallback
        Used by: Attendance
    }

    class UpgradeRequired {
        Full-screen version gate
        Used by: RootLayout
    }
```

### 5b. Design System Components (`src/components/ui/`)

Shared, theme-aware UI primitives used across all screens. Changing a component here updates every screen that uses it.

```mermaid
classDiagram
    class SectionHeader {
        +children: ReactNode
        +paddingHorizontal: boolean
        12 screens
    }

    class StatusBadge {
        +label +variant +size +uppercase
        variant: success|danger|warn|info|primary|muted
        8 screens
    }

    class ListCard {
        +children +shadow +dimmed
        Auto hairline dividers
        10+ screens
    }

    class DataRow {
        +label +value +divider
        Label-value pair
        10+ screens
    }

    class EmptyState {
        +icon +title +subtitle +action
        Centered no-data message
        8+ screens
    }

    class Button {
        +title +onPress +variant +size
        +fullWidth +disabled +loading +icon
        variant: primary|secondary|ghost|danger
        15+ screens
    }

    class ChipGroup {
        +scrollable +children
        Wraps Chip components
        8+ screens
    }

    class Chip {
        +label +active +onPress
        +disabled +leading
        Filter/toggle pill
    }

    class Banner {
        +variant +icon +children
        variant: info|success|warn|danger
        5+ screens
    }

    class ModalSheet {
        +open +onClose +title +subtitle
        +children +footer
        Bottom sheet with grabber
        4+ screens
    }

    class ActionFooter {
        +cancelLabel +confirmLabel
        +onCancel +onConfirm +loading
        Cancel + Confirm pair
        5+ screens
    }

    class SearchBar {
        +placeholder +value +onChangeText
        Input with search icon
        3+ screens
    }

    class AvatarWithStatus {
        +name +size +status
        Avatar + colored status dot
        5 screens
    }

    class ActionButton {
        +icon +onPress +size +tint
        Small circular icon button
        6 screens
    }

    class HeadingBlock {
        +title +subtitle +align +size
        Title + subtitle combo
        8+ screens
    }

    class Divider {
        +spacing
        Hairline separator
    }
```

---

## 6. Data Flow & Service Layer

```mermaid
flowchart TB
    subgraph SCREENS["Screens (app/)"]
        S1["Home"]
        S2["Attendance"]
        S3["Chat"]
        S4["Calendar"]
        S5["Tasks"]
        S6["Leaves"]
        S7["Payroll"]
        S8["Documents"]
        S9["Holidays"]
        S10["Team"]
        S11["Approvals"]
        S12["Notifications"]
        S13["Profile"]
        S14["Enroll"]
    end

    subgraph SERVICES["Service Layer (src/services/)"]
        SVC_CHAT["chatApi.ts\nchatSocket.ts"]
        SVC_ATT["attendanceCache.ts\nofflineQueue.ts"]
        SVC_LEAVE["leavesApi.ts"]
        SVC_TASK["tasksApi.ts"]
        SVC_PAY["payrollApi.ts"]
        SVC_DOC["documentsApi.ts"]
        SVC_HOL["holidaysApi.ts"]
        SVC_TEAM["teamApi.ts"]
        SVC_CAL["calendarApi.ts"]
        SVC_NOTIF["notificationsApi.ts"]
        SVC_APPR["approvalsApi.ts"]
        SVC_ANN["announcementsApi.ts"]
        SVC_PROF["profileApi.ts"]
        SVC_UPLOAD["presignedUpload.ts"]
        SVC_GEO["geofence.ts"]
        SVC_PUSH["pushNotifications.ts"]
    end

    subgraph DESIGN["Design System (src/theme/ + src/components/ui/)"]
        TOKENS["theme/tokens.ts\ncolors, spacing, radii, shadows,\nopacity, zIndex, gradients,\nstatus color map"]
        HELPERS["theme/helpers.ts\nstatusColor()"]
        UNICONFIG["unistyles.config.ts\nlight + dark themes"]
        UICOMPS["components/ui/\n15 shared components"]
    end

    subgraph INFRA["Infrastructure"]
        API["api/client.ts\n(fetch + auth)"]
        QC["api/queryClient.ts\n(React Query)"]
        AUTH["store/useAuthStore.ts\n(Zustand + SecureStore)\nEmployee + User types\ngetEmployee() / getEmployeeId()"]
        DB["db/client.ts\n(SQLite)"]
        PERF["perf/markers.ts"]
        VER["hooks/useVersionCheck.ts"]
    end

    TOKENS --> UNICONFIG
    TOKENS --> HELPERS
    UNICONFIG --> UICOMPS

    S1 --> SVC_NOTIF
    S2 --> SVC_ATT
    S2 --> SVC_GEO
    S3 --> SVC_CHAT
    S4 --> SVC_CAL
    S4 --> SVC_HOL
    S5 --> SVC_TASK
    S6 --> SVC_LEAVE
    S7 --> SVC_PAY
    S8 --> SVC_DOC
    S9 --> SVC_HOL
    S10 --> SVC_TEAM
    S11 --> SVC_APPR
    S12 --> SVC_NOTIF
    S13 --> SVC_PROF
    S14 --> SVC_UPLOAD

    SVC_CHAT --> API
    SVC_LEAVE --> API
    SVC_TASK --> API
    SVC_PAY --> API
    SVC_DOC --> API
    SVC_HOL --> API
    SVC_TEAM --> API
    SVC_CAL --> API
    SVC_NOTIF --> API
    SVC_APPR --> API
    SVC_ANN --> API
    SVC_PROF --> API
    SVC_UPLOAD --> API
    SVC_ATT --> DB

    API --> AUTH

    style SCREENS fill:#2ECC71,color:#fff
    style SERVICES fill:#3498DB,color:#fff
    style INFRA fill:#8E44AD,color:#fff
```

---

## 7. Route Reference Table

| Route Path | Screen Title | Presentation | Auth | Role Gate | Core Components | UI Components |
|---|---|---|---|---|---|---|
| `/` | — | Redirect | Yes | — | — | — |
| `/login` | Login | Stack (no header) | No | — | Icon | — |
| `/(tabs)` | — | Tab Navigator | Yes | — | Icon (tab bar) | — |
| `/(tabs)/index` | Home | Tab | Yes | — | GlassContainer, Icon | SectionHeader |
| `/(tabs)/attendance` | Attendance | Tab | Yes | — | GlassContainer, Icon, PunchFlow | Banner |
| `/(tabs)/chat` | Chat | Tab | Yes | — | Avatar | — |
| `/(tabs)/calendar` | Calendar | Tab (custom header) | Yes | — | AppBar, Icon | — |
| `/notifications` | Notifications | **Modal** | Yes | — | GlassContainer | EmptyState |
| `/tasks` | Tasks | Stack | Yes | — | GlassContainer, Icon | ChipGroup, Chip, EmptyState |
| `/leaves` | Leaves | Stack | Yes | — | GlassContainer, Icon | ModalSheet, ChipGroup, Chip, ActionFooter, EmptyState |
| `/announcements` | Announcements | Stack | Yes | — | GlassContainer | StatusBadge, EmptyState |
| `/payroll` | Salary Slips | Stack | Yes | — | GlassContainer | EmptyState |
| `/documents` | My Documents | Stack | Yes | — | Icon | ChipGroup, Chip, Banner, ListCard, EmptyState |
| `/holidays` | Holidays | Stack | Yes | — | — | SectionHeader, ListCard |
| `/team` | My Team | Stack | Yes | — | — | SearchBar, ListCard, AvatarWithStatus, ActionButton, Banner, EmptyState |
| `/help` | Help & Support | Stack | Yes | — | Icon | SectionHeader, ListCard |
| `/profile` | Profile | Stack | Yes | — | GlassContainer, NativeButton | DataRow, ListCard |
| `/profile-edit` | Edit Profile | Stack | Yes | — | Field, NativeButton | — |
| `/change-password` | Change Password | Stack | Yes | — | NativeButton | — |
| `/chat/[id]` | Chat | Stack | Yes | — | Icon | — |
| `/chat/group-info` | Group Info | Stack | Yes | — | Avatar | — |
| `/approvals` | Approvals | Stack | Yes | **HR/Admin** | Icon | SectionHeader, StatusBadge, ModalSheet, EmptyState |
| `/employees` | Employees | Stack | Yes | **HR/Admin** | Icon | SearchBar, ListCard, AvatarWithStatus, StatusBadge, Banner, EmptyState |
| `/enroll` | Enroll Employee | Stack | Yes | **HR/Admin** | Field, NativeButton | — |
| `/salary-config` | Salary Config | Stack | Yes | **HR/Admin** | Field, NativeButton | — |

---

## 8. File Tree Overview

```
hrms-mobile/
├── app/                          ← Screens (Expo Router)
│   ├── _layout.tsx              ← Root Stack + auth guard + version gate
│   ├── index.tsx                ← Redirect (token → tabs, else → login)
│   ├── login.tsx                ← Email/password login
│   ├── (tabs)/
│   │   ├── _layout.tsx          ← Bottom Tab Navigator (4 tabs)
│   │   ├── index.tsx            ← Home / Dashboard
│   │   ├── attendance.tsx       ← Punch in/out + PunchFlow modal
│   │   ├── chat.tsx             ← Conversation list
│   │   └── calendar.tsx         ← Monthly attendance calendar
│   ├── chat/
│   │   ├── [id].tsx             ← Chat conversation (dynamic route)
│   │   └── group-info.tsx       ← Group metadata
│   ├── tasks.tsx, leaves.tsx, announcements.tsx, payroll.tsx
│   ├── documents.tsx, holidays.tsx, team.tsx, help.tsx
│   ├── notifications.tsx        ← Modal presentation
│   ├── profile.tsx, profile-edit.tsx, change-password.tsx
│   ├── approvals.tsx            ← HR/Admin only
│   ├── employees.tsx            ← HR/Admin only
│   ├── enroll.tsx               ← HR/Admin only
│   └── salary-config.tsx        ← HR/Admin only
├── src/
│   ├── api/
│   │   ├── client.ts            ← fetch wrapper + token refresh
│   │   └── queryClient.ts       ← React Query client
│   ├── components/
│   │   ├── core/                ← Platform primitives (7 components)
│   │   │   ├── Icon.tsx         ← 45 SVG line icons
│   │   │   ├── AppBar.tsx       ← Custom header bar
│   │   │   ├── Avatar.tsx       ← User avatar (initials + color hash)
│   │   │   ├── GlassContainer.tsx ← Glass morphism card (expo-glass-effect)
│   │   │   ├── NativeButton.tsx ← SwiftUI / Compose button (@expo/ui)
│   │   │   ├── Field.tsx        ← Form input wrapper
│   │   │   └── NativeInput.tsx  ← Native text input
│   │   ├── ui/                  ← Design system components (15 components)
│   │   │   ├── index.ts         ← Barrel export
│   │   │   ├── SectionHeader.tsx ← Uppercase muted label
│   │   │   ├── StatusBadge.tsx  ← Colored status pill (success/danger/warn/...)
│   │   │   ├── ListCard.tsx     ← Surface card with auto hairline dividers
│   │   │   ├── DataRow.tsx      ← Label-value pair row
│   │   │   ├── EmptyState.tsx   ← Centered no-data message + icon
│   │   │   ├── Button.tsx       ← Styled button (primary/secondary/ghost/danger)
│   │   │   ├── ChipGroup.tsx    ← Filter/toggle pill group + Chip
│   │   │   ├── Banner.tsx       ← Inline alert card (info/success/warn/danger)
│   │   │   ├── ModalSheet.tsx   ← Bottom sheet with grabber + header + footer
│   │   │   ├── ActionFooter.tsx ← Cancel + Confirm button pair
│   │   │   ├── SearchBar.tsx    ← Text input with search icon
│   │   │   ├── AvatarWithStatus.tsx ← Avatar + colored status dot
│   │   │   ├── ActionButton.tsx ← Small circular icon button
│   │   │   ├── HeadingBlock.tsx ← Title + subtitle combo
│   │   │   └── Divider.tsx      ← Hairline separator
│   │   ├── layout/
│   │   │   └── UpgradeRequired.tsx ← Version gate blocker
│   │   └── punch/
│   │       └── PunchFlow.tsx    ← Camera + geo + upload modal
│   ├── services/                ← API service modules (18 files)
│   │   ├── announcementsApi.ts  ← GET /announcements
│   │   ├── approvalsApi.ts      ← Leaves + onboarding + repunch approvals
│   │   ├── attendanceCache.ts   ← SQLite today-snapshot cache
│   │   ├── calendarApi.ts       ← GET /attendance/monthly
│   │   ├── chatApi.ts           ← GET /chat/list, messages, upload
│   │   ├── chatSocket.ts        ← WebSocket real-time messaging
│   │   ├── documentsApi.ts      ← GET /employees/:id/documents
│   │   ├── geofence.ts          ← GET /config/office-location + haversine
│   │   ├── holidaysApi.ts       ← GET /config/holidays
│   │   ├── leavesApi.ts         ← Leaves CRUD + balance
│   │   ├── notificationsApi.ts  ← Notifications CRUD (body→message mapping)
│   │   ├── offlineQueue.ts      ← SQLite offline punch queue
│   │   ├── payrollApi.ts        ← GET /payroll/my + PDF download
│   │   ├── presignedUpload.ts   ← S3 presigned URL signing + upload
│   │   ├── profileApi.ts        ← Profile update + avatar upload
│   │   ├── pushNotifications.ts ← Expo push token registration
│   │   ├── tasksApi.ts          ← GET /tasks/list, create, update
│   │   └── teamApi.ts           ← GET /employees (typed TeamMember mapping)
│   ├── store/
│   │   └── useAuthStore.ts      ← Zustand auth state + Employee/User types
│   │                               + getEmployee() / getEmployeeId() helpers
│   ├── types/
│   │   ├── index.ts             ← Barrel re-export
│   │   ├── chat.ts              ← Conversation, ChatMessage, ChatParticipant
│   │   ├── leaves.ts            ← Leave, LeaveType, LeaveStatus, ApplyLeavePayload
│   │   ├── payroll.ts           ← SalarySlip
│   │   └── tasks.ts             ← Task, TaskStatus, TaskPriority, CreateTaskPayload
│   ├── hooks/
│   │   └── useVersionCheck.ts   ← App version validation
│   ├── config/
│   │   └── env.ts               ← API_URL, API_BASE from env vars
│   ├── db/
│   │   └── client.ts            ← SQLite setup
│   ├── theme/
│   │   ├── tokens.ts            ← Design tokens (colors, spacing, radii,
│   │   │                           shadows, typography, motion, opacity,
│   │   │                           zIndex, gradients, status color map)
│   │   ├── helpers.ts           ← statusColor(key, theme) utility
│   │   └── unistyles.config.ts  ← Unistyles v3 light/dark theme setup
│   └── perf/
│       └── markers.ts           ← Performance instrumentation
├── docs/
│   ├── api-responses/           ← Captured API response samples (13 modules)
│   └── API_EXPECTATIONS.md      ← Mobile app API contract expectations
```

---

## 9. Role-Based Access Map

```mermaid
flowchart TD
    subgraph ALL_USERS["All Authenticated Users"]
        TABS["Tab Bar: Home, Attendance, Chat, Calendar"]
        EMP_ROUTES["Tasks, Leaves, Announcements, Payroll,\nDocuments, Holidays, Team, Help,\nProfile, Notifications"]
    end

    subgraph HR_ADMIN["HR / Admin Only"]
        HR1["/approvals"]
        HR2["/employees"]
        HR3["/enroll"]
        HR4["/salary-config"]
    end

    USER["Authenticated User"] --> ALL_USERS
    USER -->|"role = hr | admin"| HR_ADMIN

    GUEST["Unauthenticated"] --> LOGIN["/login"]

    style ALL_USERS fill:#2ECC71,color:#fff
    style HR_ADMIN fill:#E67E22,color:#fff
    style LOGIN fill:#E74C3C,color:#fff
```

---

## 10. Screen Lifecycle & Data Dependencies

```mermaid
sequenceDiagram
    participant U as User
    participant R as Router
    participant S as Screen
    participant Q as React Query
    participant API as Backend API
    participant C as Cache/Store

    U->>R: Navigate to screen
    R->>S: Mount screen component
    S->>C: Check local cache (if applicable)
    S->>Q: useQuery() / useMutation()
    Q->>API: GET /api/v1/...
    API-->>Q: JSON response
    Q-->>S: data, isLoading, error
    S-->>U: Render UI

    Note over S,C: useFocusEffect() refetches on tab re-focus
    Note over C: attendanceCache → SQLite
    Note over C: offlineQueue → SecureStore
    Note over C: authStore → Zustand + SecureStore
```

---

## 11. Design System Architecture

The design system follows a **tokens → components → screens** layering. Changing a token or component file propagates to every screen that uses it.

```mermaid
flowchart TD
    subgraph TOKENS["Design Tokens (src/theme/tokens.ts)"]
        direction LR
        COLORS["Colors\n(brand, semantic, status map,\noverlays, disabled)"]
        SPACING["Spacing\n(xs→3xl, 4→48)"]
        TYPO["Typography\n(size, weight, letterSpacing)"]
        RADII["Radii\n(sm→pill)"]
        SHADOW["Shadows\n(s1, s2, s3, primary)"]
        OTHER["Opacity, zIndex,\nGradients, Motion"]
    end

    subgraph THEMES["Theme Variants"]
        LIGHT["Light Theme"]
        DARK["Dark Theme"]
    end

    subgraph HELPERS["Helpers (src/theme/helpers.ts)"]
        SC["statusColor(key, theme)\n→ { fg, bg }"]
    end

    subgraph CORE["Core Components (7)"]
        C1["Icon, AppBar, Avatar"]
        C2["GlassContainer, NativeButton"]
        C3["Field, NativeInput"]
    end

    subgraph UI["UI Components (15)"]
        U1["Layout: SectionHeader, ListCard,\nDivider, HeadingBlock"]
        U2["Data: DataRow, StatusBadge,\nEmptyState, Banner"]
        U3["Input: Button, ChipGroup/Chip,\nSearchBar, ActionButton"]
        U4["Overlay: ModalSheet, ActionFooter"]
        U5["Composite: AvatarWithStatus"]
    end

    subgraph SCREENS["24 Screens"]
        S["All screens import from\nsrc/components/ui/ barrel"]
    end

    TOKENS --> LIGHT
    TOKENS --> DARK
    TOKENS --> HELPERS
    LIGHT --> CORE
    DARK --> CORE
    LIGHT --> UI
    DARK --> UI
    HELPERS --> UI
    CORE --> SCREENS
    UI --> SCREENS

    style TOKENS fill:#F39C12,color:#fff
    style THEMES fill:#8E44AD,color:#fff
    style CORE fill:#2ECC71,color:#fff
    style UI fill:#3498DB,color:#fff
    style SCREENS fill:#E74C3C,color:#fff
```

### Token quick reference

| Category | Keys | Example |
|----------|------|---------|
| **Colors** | `primary`, `success`, `danger`, `warn`, `info`, `pink`, `orange`, `violet` + `50`/`100`/`600`/`700` tints | `theme.colors.primary` |
| **Status map** | `present`, `absent`, `leave`, `half`, `late`, `pending`, `approved`, `rejected`, `unknown` | `theme.colors.status.present.fg` |
| **Spacing** | `none`, `xs`(4), `sm`(8), `md`(12), `lg`(16), `xl`(24), `2xl`(32), `3xl`(48) | `theme.spacing.lg` |
| **Radii** | `sm`(8), `md`(12), `lg`(16), `xl`(20), `2xl`(24), `pill`(9999) | `theme.radii.pill` |
| **Opacity** | `pressed`(0.85), `disabled`(0.5), `dimmed`(0.7) | `theme.opacity.pressed` |
| **zIndex** | `base`(0), `raised`(1), `appBar`(2), `dropdown`(10), `modal`(50), `overlay`(100), `toast`(200) | `theme.zIndex.modal` |
| **Gradients** | `brand`: `['#5B5BF5', '#7C3AED']` | `theme.gradients.brand` |

### How to add a new screen

1. Import shared components: `import { SectionHeader, EmptyState, ListCard } from '../src/components/ui'`
2. Use `useUnistyles()` for theme access in dynamic styles
3. Use `StyleSheet.create((theme) => ({ ... }))` for static styles
4. Use `statusColor(key, theme)` from `../src/theme/helpers` for status-based coloring
5. Use `getEmployee(user)` / `getEmployeeId(user)` from `../src/store/useAuthStore` instead of `as any` casts
