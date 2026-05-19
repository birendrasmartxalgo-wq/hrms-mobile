import { Redirect } from 'expo-router';
import { useAuthStore } from '../src/store/useAuthStore';

export default function IndexScreen() {
  const { isHydrated, token } = useAuthStore();
  if (!isHydrated) return null;
  return <Redirect href={token ? '/(tabs)' : '/login'} />;
}
