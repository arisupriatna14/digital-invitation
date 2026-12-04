"use client";

import { useEffect, useState } from "react";

/** Tamu yang membuka undangan lewat link personal (?to=Nama&g=kode). */
export interface InvitedGuest {
  name: string;
  /** Kode dari daftar tamu; menautkan form ke tamu ini di backend */
  code?: string;
}

/** Baca tamu dari URL. Null bila undangan dibuka tanpa nama (tamu umum). */
export function useInvitedGuest(): InvitedGuest | null {
  const [guest, setGuest] = useState<InvitedGuest | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const name = params.get("to")?.trim();
    if (name) setGuest({ name, code: params.get("g")?.trim() || undefined });
  }, []);

  return guest;
}
