import { QueryClient } from "@tanstack/react-query";

export const monitoringQueryOptions = {
  refetchInterval: 2000,
  refetchOnMount: "always",
  retry: false,
} as const;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 60_000,
    },
    mutations: {
      retry: 0,
    },
  },
});
