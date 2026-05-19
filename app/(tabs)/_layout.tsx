import { Tabs } from 'expo-router';
import { Icon, type IconName } from '../../src/components/core/Icon';
import { useUnistyles } from 'react-native-unistyles';

type TabConfig = { name: string; title: string; icon: IconName; headerShown?: boolean };

const TABS: TabConfig[] = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'attendance', title: 'Attendance', icon: 'clock' },
  { name: 'chat', title: 'Chat', icon: 'chat' },
  // Calendar renders its own AppBar to match the prototype faithfully.
  { name: 'calendar', title: 'Calendar', icon: 'calendar', headerShown: false },
];

export default function TabLayout() {
  const { theme } = useUnistyles();
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textSoft,
        tabBarStyle: {
          backgroundColor: theme.colors.navBg,
          borderTopColor: theme.colors.border,
        },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            ...(t.headerShown === false ? { headerShown: false } : {}),
            tabBarIcon: ({ color, focused }) => (
              <Icon name={t.icon} size={22} color={color} stroke={focused ? 2 : 1.7} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
