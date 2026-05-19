import { QueryClient } from '@tanstack/react-query';

// Single shared QueryClient. Defaults tuned for mobile:
// - staleTime 30s avoids refetch storms on quick screen revisits
// - gcTime 5m keeps recently-seen data warm
// - retry 1 stops infinite spinners on flaky cellular
// - refetchOnWindowFocus disabled because RN AppState is too coarse to use
//   as a focus signal without producing surprise network on every backgrounding
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
});
