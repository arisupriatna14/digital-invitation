"use client";

import { Lock } from "lucide-react";

/**
 * Input nama tamu. Bila tamu membuka link personal (`locked`), nama sudah terisi
 * dari daftar tamu dan tidak bisa diubah.
 */
export default function GuestNameInput({
  value,
  onChange,
  locked,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  locked: boolean;
  id?: string;
}) {
  if (!locked) {
    return (
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Nama Anda"
        required
        className="input-olive"
      />
    );
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        value={value}
        readOnly
        aria-readonly="true"
        className="input-olive cursor-not-allowed bg-ivory pr-10 text-olive/80 focus:ring-0"
      />
      <Lock size={15} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-olive/40" />
    </div>
  );
}
