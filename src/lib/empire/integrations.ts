// Browser hooks for the server-side integrations. Data is fetched through server functions,
// so tokens and API keys never reach the browser.
import { useQuery } from "@tanstack/react-query";

import {
  getAiUsage,
  getCalendarEvents,
  getGithubInbox,
  getIntegrationStatus,
  getReplyQueue,
} from "./integrations.functions";

const MIN = 60_000;

export function useIntegrationStatus() {
  return useQuery({
    queryKey: ["integrations", "status"],
    queryFn: async () => {
      const status = await getIntegrationStatus();
      // A server function that answers with nothing means the request never reached its handler.
      if (!status) {
        throw new Error(
          "The integrations service returned no data. Check that the latest deploy finished and that SUPABASE_SERVICE_ROLE_KEY is set on Vercel.",
        );
      }
      return status;
    },
    staleTime: 5 * MIN,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useCalendarEvents(enabled: boolean) {
  return useQuery({
    queryKey: ["integrations", "calendar"],
    queryFn: () => getCalendarEvents(),
    enabled,
    staleTime: 5 * MIN,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useReplyQueue(enabled: boolean) {
  return useQuery({
    queryKey: ["integrations", "gmail"],
    queryFn: () => getReplyQueue(),
    enabled,
    staleTime: 5 * MIN,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useGithubInbox(enabled: boolean) {
  return useQuery({
    queryKey: ["integrations", "github-inbox"],
    queryFn: () => getGithubInbox(),
    enabled,
    staleTime: 5 * MIN,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useAiUsage(enabled: boolean) {
  return useQuery({
    queryKey: ["integrations", "ai-usage"],
    queryFn: () => getAiUsage(),
    enabled,
    staleTime: 30 * MIN,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export const usd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n < 10 ? 2 : 0,
  }).format(n);
