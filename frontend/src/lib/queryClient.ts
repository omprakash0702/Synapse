import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime:        60 * 1000,   // 1 min — replay data doesn't change often
      retry:            1,
      refetchOnWindowFocus: false,
    },
  },
});
