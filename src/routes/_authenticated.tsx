import { useEffect, useState } from "react";
import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";

import { AppShell } from "@/components/empire/AppShell";
import { useSession } from "@/lib/empire/session";

export const Route = createFileRoute("/_authenticated")({
  component: Layout,
});

function Layout() {
  // The Supabase session lives in the browser, so the guard and the pages render client-side only.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (mounted && !isPending && !session) void navigate({ to: "/auth", replace: true });
  }, [mounted, isPending, session, navigate]);

  if (!mounted || isPending || !session) return null;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
