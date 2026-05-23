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
        H_BELL["BellIcon → Icon(bell)"]
        H_TILES["Tile Grid → Icon(*)"]
        H_NATIVE["NativeButton\n(Logout)"]
    end

    subgraph TAB_ATT["Attendance Screen"]
        A_GLASS["GlassContainer\n(status card)"]
        A_ICON["Icon\n(status indicators)"]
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

    subgraph CHAT_DETAIL["/chat/[id] Screen"]
        CD_ICON["Icon\n(send, image, menu)"]
        CD_FLAT["FlatList\n(messages)"]
        CD_INPUT["TextInput\n(composer)"]
    end

    subgraph PROFILE_SCR["/profile Screen"]
        P_AVATAR["Avatar (self)"]
        P_NATIVE["NativeButton"]
    end

    subgraph ENROLL_SCR["/enroll Screen"]
        E_FIELD["Field (×N)\n(form inputs)"]
        E_NATIVE["NativeButton\n(Next / Submit)"]
    end

    STACK --> CHAT_DETAIL
    STACK --> PROFILE_SCR
    STACK --> ENROLL_SCR

    style ROOT_PROVIDERS fill:#34495E,color:#fff
    style TAB_HOME fill:#2ECC71,color:#fff
    style TAB_ATT fill:#3498DB,color:#fff
    style TAB_CHAT fill:#9B59B6,color:#fff
    style TAB_CAL fill:#E67E22,color:#fff
```

---

## 5. Core Component Registry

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
        +title: string
        +subtitle: string
        +leading: ReactNode
        +trailing: ReactNode
        +onBack: function
        +dense: boolean
        +transparent: boolean
        Used by: Calendar
    }

    class Avatar {
        +name: string
        +size: number
        +url: string
        Used by: Chat, GroupInfo, Team, Profile
    }

    class GlassContainer {
        +children: ReactNode
        +style: ViewStyle
        +intensity: number
        +padded: boolean
        Used by: Home, Attendance
    }

    class NativeButton {
        +title: string
        +onPress: function
        +disabled: boolean
        Platform: iOS=SwiftUI, Android=Compose
        Used by: Profile, Attendance, Approvals, Enroll
    }

    class Field {
        +label: string
        +value: string
        +onChange: function
        +placeholder: string
        +multiline: boolean
        +keyboardType: string
        Used by: Enroll, ProfileEdit
    }

    class NativeInput {
        Native text input wrapper
        Used by: Various forms
    }

    class PunchFlow {
        +open: boolean
        +mode: PunchMode
        Camera + Geolocation + S3 Upload
        Offline queue fallback
        Used by: Attendance
    }

    class UpgradeRequired {
        Full-screen upgrade blocker
        Used by: RootLayout (gate)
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

    subgraph INFRA["Infrastructure"]
        API["api/client.ts\n(Axios instance)"]
        QC["api/queryClient.ts\n(React Query)"]
        AUTH["store/useAuthStore.ts\n(Zustand + SecureStore)"]
        DB["db/client.ts\n(SQLite)"]
        THEME["theme/tokens.ts\nunistyles.config.ts"]
        PERF["perf/markers.ts"]
        VER["hooks/useVersionCheck.ts"]
    end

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

| Route Path | Screen Title | Presentation | Auth Required | Role Gate | Components Used |
|---|---|---|---|---|---|
| `/` | — | Redirect | Yes | — | — |
| `/login` | Login | Stack (no header) | No | — | Icon |
| `/(tabs)` | — | Tab Navigator | Yes | — | Icon (tab bar) |
| `/(tabs)/index` | Home | Tab | Yes | — | GlassContainer, Icon, NativeButton, BellIcon |
| `/(tabs)/attendance` | Attendance | Tab | Yes | — | GlassContainer, Icon, PunchFlow |
| `/(tabs)/chat` | Chat | Tab | Yes | — | Avatar |
| `/(tabs)/calendar` | Calendar | Tab (custom header) | Yes | — | AppBar, Icon |
| `/notifications` | Notifications | **Modal** | Yes | — | Icon |
| `/tasks` | Tasks | Stack | Yes | — | Icon, NativeButton |
| `/leaves` | Leaves | Stack | Yes | — | Icon, NativeButton |
| `/announcements` | Announcements | Stack | Yes | — | Icon |
| `/payroll` | Salary Slips | Stack | Yes | — | Icon |
| `/documents` | My Documents | Stack | Yes | — | Icon |
| `/holidays` | Holidays | Stack | Yes | — | Icon |
| `/team` | My Team | Stack | Yes | — | Avatar, Icon |
| `/help` | Help & Support | Stack | Yes | — | Icon |
| `/profile` | Profile | Stack | Yes | — | Avatar, NativeButton |
| `/profile-edit` | Edit Profile | Stack | Yes | — | Field, NativeButton |
| `/change-password` | Change Password | Stack | Yes | — | NativeButton |
| `/chat/[id]` | Chat | Stack | Yes | — | Icon, FlatList |
| `/chat/group-info` | Group Info | Stack | Yes | — | Avatar |
| `/approvals` | Approvals | Stack | Yes | **HR/Admin** | NativeButton |
| `/employees` | Employees | Stack | Yes | **HR/Admin** | Avatar, NativeButton |
| `/enroll` | Enroll Employee | Stack | Yes | **HR/Admin** | Field, NativeButton |
| `/salary-config` | Salary Config | Stack | Yes | **HR/Admin** | Field, NativeButton |

---

## 8. File Tree Overview

```
hrms-mobile/
├── app/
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
│   ├── tasks.tsx
│   ├── leaves.tsx
│   ├── announcements.tsx
│   ├── payroll.tsx
│   ├── documents.tsx
│   ├── holidays.tsx
│   ├── team.tsx
│   ├── help.tsx
│   ├── notifications.tsx        ← Modal presentation
│   ├── profile.tsx
│   ├── profile-edit.tsx
│   ├── change-password.tsx
│   ├── approvals.tsx            ← HR/Admin only
│   ├── employees.tsx            ← HR/Admin only
│   ├── enroll.tsx               ← HR/Admin only
│   └── salary-config.tsx        ← HR/Admin only
├── src/
│   ├── api/
│   │   ├── client.ts            ← Axios instance + interceptors
│   │   └── queryClient.ts       ← React Query client
│   ├── components/
│   │   ├── core/
│   │   │   ├── Icon.tsx         ← 45 SVG line icons
│   │   │   ├── AppBar.tsx       ← Custom header bar
│   │   │   ├── Avatar.tsx       ← User avatar
│   │   │   ├── GlassContainer.tsx ← Glass morphism card
│   │   │   ├── NativeButton.tsx ← SwiftUI / Compose button
│   │   │   ├── Field.tsx        ← Form input wrapper
│   │   │   └── NativeInput.tsx  ← Native text input
│   │   ├── layout/
│   │   │   └── UpgradeRequired.tsx ← Version gate blocker
│   │   └── punch/
│   │       └── PunchFlow.tsx    ← Camera + geo + upload modal
│   ├── services/               ← API service modules (18 files)
│   ├── store/
│   │   └── useAuthStore.ts      ← Zustand auth state
│   ├── hooks/
│   │   └── useVersionCheck.ts   ← App version validation
│   ├── db/
│   │   └── client.ts            ← SQLite setup
│   ├── theme/
│   │   ├── tokens.ts            ← Design tokens
│   │   └── unistyles.config.ts  ← Unistyles setup
│   └── perf/
│       └── markers.ts           ← Performance instrumentation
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
