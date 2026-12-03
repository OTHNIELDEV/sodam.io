import type { Session } from "@supabase/supabase-js";
import type { Tables } from "@sodam/shared";
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { clearPhotoCache } from "./photos";
import { supabase } from "./supabase";

type AccountState = {
  session: Session | null;
  user: Tables<"users"> | null;
  profile: Tables<"profiles"> | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const SessionContext = createContext<AccountState | null>(null);

/** 가입 단계: 로그인 → 본인인증 → 프로필 → 메인 탭. 각 단계는 RLS 와 같은 조건으로 판단한다. */
export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<Tables<"users"> | null>(null);
  const [profile, setProfile] = useState<Tables<"profiles"> | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    const [{ data: u }, { data: p }] = await Promise.all([
      supabase.from("users").select("*").eq("id", s.user.id).maybeSingle(),
      supabase.from("profiles").select("*").eq("user_id", s.user.id).maybeSingle(),
    ]);
    setUser(u);
    setProfile(p);
    setLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // 다른 계정의 사진 서명 URL 이 남지 않게
      if (event === "SIGNED_OUT" || event === "SIGNED_IN") clearPhotoCache();
      load(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await load(data.session);
  }, [load]);

  return (
    <SessionContext.Provider value={{ session, user, profile, loading, refresh }}>{children}</SessionContext.Provider>
  );
}

export function useAccount(): AccountState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useAccount must be used within SessionProvider");
  return ctx;
}
