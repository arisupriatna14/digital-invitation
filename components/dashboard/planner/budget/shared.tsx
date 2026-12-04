"use client";

// Komponen kecil yang dipakai halaman Anggaran & Vendor.

import { motion } from "framer-motion";
import { inputClass } from "../../ui";

const OUT = [0.19, 1, 0.22, 1] as const;

/** Rupiah ringkas untuk label grafik: "Rp 25 jt", "Rp 1,2 M". */
export function formatRupiahShort(n: number): string {
  const abs = Math.abs(n);
  const fmt = (v: number) => v.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  if (abs >= 1e9) return `Rp ${fmt(n / 1e9)} M`;
  if (abs >= 1e6) return `Rp ${fmt(n / 1e6)} jt`;
  if (abs >= 1e3) return `Rp ${fmt(n / 1e3)} rb`;
  return `Rp ${n}`;
}

/** Ubah teks input (mis. "25.000.000") menjadi angka rupiah. */
export const parseRupiah = (text: string) => Number(text.replace(/\D/g, "")) || 0;

/**
 * Input nominal rupiah dengan pemisah ribuan. `value` berupa teks mentah agar
 * field boleh kosong (mis. biaya aktual yang belum diketahui).
 */
export function MoneyInput({
  id,
  value,
  onChange,
  placeholder = "0",
}: {
  id?: string;
  value: string;
  onChange: (raw: string) => void;
  placeholder?: string;
}) {
  const digits = value.replace(/\D/g, "");
  const display = digits ? Number(digits).toLocaleString("id-ID") : "";
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-sans text-sm text-olive/45">Rp</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={display}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        placeholder={placeholder}
        className={`${inputClass} pl-11`}
      />
    </div>
  );
}

/** Pilihan berbentuk pil (status, dll). */
export function PillChoice<T extends string>({
  options,
  value,
  onChange,
  columns = 3,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  columns?: 2 | 3 | 4;
}) {
  const cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4" }[columns];
  return (
    <div className={`grid gap-2 ${cols}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-full border px-2 py-2.5 font-sans text-xs transition ${
            value === o.value ? "border-moss bg-moss text-ivory-light" : "border-olive/15 bg-white text-olive/65 hover:border-olive/40"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Batang progres tipis beranimasi. */
export function ProgressBar({
  pct,
  color,
  track = "bg-olive/[0.08]",
  delay = 0,
}: {
  pct: number;
  /** Warna isi (hex) */
  color: string;
  track?: string;
  delay?: number;
}) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full ${track}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(pct, 100))}%` }}
        transition={{ duration: 0.9, ease: OUT, delay }}
        className="h-full rounded-full"
        style={{ background: color }}
      />
    </div>
  );
}

export const iconButtonClass =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-olive/40 transition hover:bg-olive/10 hover:text-olive";
export const deleteButtonClass = `${iconButtonClass} hover:bg-red-50 hover:text-red-600`;
