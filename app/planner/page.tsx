"use client";

import { useCallback, useEffect, useState } from "react";
import Dashboard from "@/components/dashboard/Dashboard";
import LoginForm from "@/components/dashboard/LoginForm";
import type { AdminProfile } from "@/components/dashboard/types";

const SESSION_KEY = "invitation-admin-session";

interface Session {
  token: string;
  admin: AdminProfile;
}

// Sesi disimpan di localStorage; bisa gagal di mode privat, jadi selalu dibungkus try/catch
function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function writeSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // abaikan: sesi tetap berlaku sampai tab ditutup
  }
}

export default function DashboardInvitationPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSession(readSession());
    setReady(true);
  }, []);

  const handleLogin = (token: string, admin: AdminProfile) => {
    const next = { token, admin };
    writeSession(next);
    setSession(next);
  };

  const handleLogout = useCallback(() => {
    writeSession(null);
    setSession(null);
  }, []);

  if (!ready) return null;
  if (!session) return <LoginForm onLogin={handleLogin} />;
  return <Dashboard token={session.token} admin={session.admin} onLogout={handleLogout} />;
}
