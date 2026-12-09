import { QueryClient } from "@tanstack/react-query";

/**
 * Reusable TanStack QueryClient with production-safe defaults:
 * - staleTime: 2 minutes (avoids aggressive re-fetching)
 * - gcTime: 10 minutes (retains cached data in memory)
 * - retry: 1 (re-attempts failed network queries once)
 * - refetchOnWindowFocus: false (avoids duplicate session checks on window focus)
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 10,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
});
