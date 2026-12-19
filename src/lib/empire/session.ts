import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

export type AppUser = {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
};

export type AppSession = { user: AppUser };

function toAppSession(session: Session | null): AppSession | null {
  if (!session) return null;
  const meta = (session.user.user_metadata ?? {}) as Record<string, unknown>;
  const name =
    typeof meta["full_name"] === "string"
      ? meta["full_name"]
      : typeof meta["name"] === "string"
        ? meta["name"]
        : null;
  const image = typeof meta["avatar_url"] === "string" ? meta["avatar_url"] : null;
  return { user: { id: session.user.id, email: session.user.email ?? null, name, image } };
}

/** Browser-only Supabase session. `isPending` is true until the stored session has been read. */
export function useSession(): { data: AppSession | null; isPending: boolean } {
  const [state, setState] = useState<{ data: AppSession | null; isPending: boolean }>({
    data: null,
    isPending: true,
  });

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setState({ data: toAppSession(data.session), isPending: false });
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setState({ data: toAppSession(session), isPending: false });
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return state;
}
