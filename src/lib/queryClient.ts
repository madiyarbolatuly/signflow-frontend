import { QueryClient } from "@tanstack/react-query";

/**
 * Как часто перечитывать то, что меняют другие люди: списки и карточку в
 * согласовании. На скрытой вкладке опрос не идёт.
 */
export const LIVE_MS = 20_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Состояние маршрута меняют другие люди, поэтому список и карточка
      // перечитываются при возврате на вкладку.
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});
