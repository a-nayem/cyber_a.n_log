import { useEffect, useState } from "react";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/empire/AppShell";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: "/auth" });
  },
  component: Layout,
});

function Layout() {
  // Pages depend on the local date and time, so they render in the browser only.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <AppShell>{mounted ? <Outlet /> : null}</AppShell>;
}
