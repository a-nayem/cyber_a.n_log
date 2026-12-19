// Google redirects here after the owner approves access. The signed `state` value proves which
// signed-in owner started the flow; the refresh token is stored server-side and never shown.
import { createFileRoute } from "@tanstack/react-router";

const back = (origin: string, result: string) =>
  new Response(null, {
    status: 302,
    headers: {
      location: `${origin}/settings?tab=integrations&google=${result}`,
    },
  });

export const Route = createFileRoute("/api/google/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const s = await import("@/lib/empire/integrations.server");
        const url = new URL(request.url);
        const origin = s.appOrigin(request);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        if (url.searchParams.get("error") || !code || !state) return back(origin, "denied");
        const userId = await s.verifyState(state);
        if (!userId) return back(origin, "invalid");
        try {
          await s.saveGoogleRow(userId, await s.exchangeGoogleCode(code, request));
        } catch (e) {
          console.error("[google-callback]", e);
          return back(origin, "failed");
        }
        return back(origin, "connected");
      },
    },
  },
});
