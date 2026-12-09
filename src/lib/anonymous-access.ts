import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

let pendingAccount: Promise<User> | null = null;

/** Anonymous Supabase users keep their own RLS-protected data on this device. */
export function isAnonymousUser(user: User | null | undefined) {
  return user?.is_anonymous === true;
}

/** Reuses the current account, or creates one anonymous session per device. */
export function ensureDeviceAccount(currentUser: User | null): Promise<User> {
  if (currentUser) return Promise.resolve(currentUser);
  if (pendingAccount) return pendingAccount;

  pendingAccount = (async () => {
    try {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error || !data.user) throw new Error("No pudimos crear la cuenta anónima de este dispositivo. Intentá nuevamente.");
      return data.user;
    } finally {
      pendingAccount = null;
    }
  })();
  return pendingAccount;
}
