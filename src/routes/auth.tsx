import { useEffect, useState } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { error?: string; error_description?: string } => {
    const e = s["error"];
    const dsc = s["error_description"];
    return {
      ...(typeof e === "string" ? { error: e } : {}),
      ...(typeof dsc === "string" ? { error_description: dsc } : {}),
    };
  },
  beforeLoad: ({ context }) => {
    if (context.session) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Sign in — EMPIRE" },
      { name: "description", content: "Sign in to EMPIRE, a personal web workspace." },
      { property: "og:title", content: "Sign in — EMPIRE" },
      { property: "og:description", content: "Sign in to EMPIRE, a personal web workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const { data: session } = lovable.auth.useSession();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (session) void router.invalidate();
  }, [session, router]);

  const denied = search.error === "access_denied";
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-3xl border bg-card glow-soft p-6">
        <p className="font-mono text-sm font-semibold tracking-[0.2em] text-primary">EMPIRE</p>
        <h1 className="mt-3 text-lg font-semibold">Sign in to your workspace</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This workspace is private. New accounts cannot be created here.
        </p>
        {search.error || failed ? (
          <div role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
            <p className="text-destructive">Sign-in did not complete.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {denied ? "This account does not have access to this workspace." : (search.error_description ?? "Start again to retry.")}
            </p>
          </div>
        ) : null}
        <Button
          className="mt-5 w-full"
          onClick={async () => {
            const { error } = await lovable.auth.signIn({ callbackURL: "/", errorCallbackURL: "/auth", locale: "en" });
            if (error) setFailed(true);
            else await router.invalidate();
          }}
        >
          {search.error || failed ? "Try signing in again" : "Sign in"}
        </Button>
      </div>
    </div>
  );
}
