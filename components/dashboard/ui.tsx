"use client";

// Komponen dasar dashboard: header halaman, panel, tabel responsif, filter, badge.

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ExternalLink, ImageIcon, Loader2, Search, X } from "lucide-react";
import type { PageMeta } from "@/lib/api";

export interface SectionProps {
  token: string;
  onUnauthorized: () => void;
  /** Dipanggil setelah data berubah agar ringkasan & angka di navigasi ikut diperbarui */
  onChanged?: () => void;
}

export function useDebounced(value: string, ms = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

// ---------- Tata letak ----------

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[28px] leading-tight text-olive sm:text-3xl">{title}</h1>
        <p className="mt-1 font-serif text-base italic text-olive/60">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Panel({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-2xl border border-olive/10 bg-ivory-light shadow-[0_1px_2px_rgba(53,58,32,0.04)] ${className}`}>
      {children}
    </div>
  );
}

export function PrimaryButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full bg-olive px-4 py-2.5 font-sans text-xs font-medium text-ivory-light shadow-sm transition hover:bg-olive-light"
    >
      {children}
    </button>
  );
}

/** Kartu angka ringkas di atas halaman data. */
export function StatTile({
  label,
  value,
  detail,
  tone = "light",
}: {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  tone?: "light" | "moss" | "petal" | "olive";
}) {
  const tones = {
    light: "border border-olive/10 bg-ivory-light text-olive",
    moss: "bg-moss text-ivory-light",
    petal: "bg-petal text-olive",
    olive: "bg-olive text-ivory-light",
  };
  return (
    <div className={`rounded-2xl p-4 sm:p-5 ${tones[tone]}`}>
      <p className="font-sans text-[10px] uppercase tracking-[0.2em] opacity-60">{label}</p>
      <p className="mt-2 font-display text-2xl leading-none sm:text-[28px]">{value}</p>
      {detail && <div className="mt-2 font-sans text-[11px] opacity-70">{detail}</div>}
    </div>
  );
}

// ---------- Filter ----------

export function SearchInput({
  value,
  onChange,
  placeholder = "Cari nama tamu…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-olive/40" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-full border border-olive/10 bg-white py-2.5 pl-10 pr-4 font-sans text-sm text-olive placeholder-olive/35 transition focus:border-olive/30 focus:outline-none focus:ring-2 focus:ring-olive/15"
      />
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="no-scrollbar flex max-w-full shrink-0 overflow-x-auto rounded-full border border-olive/10 bg-white p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-sans text-xs transition ${
            value === o.value ? "bg-moss text-ivory-light" : "text-olive/55 hover:text-olive"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SelectFilter<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="relative shrink-0">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full appearance-none rounded-full border border-olive/10 bg-white py-2.5 pl-4 pr-9 font-sans text-xs text-olive focus:outline-none focus:ring-2 focus:ring-olive/15"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDownTiny />
    </label>
  );
}

function ChevronDownTiny() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-olive/50"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

// ---------- Identitas & badge ----------

// Warna avatar inisial, bergilir dari palet undangan
const AVATAR_TONES = [
  "bg-moss text-ivory-light",
  "bg-petal text-blossom-dark",
  "bg-sage-light/60 text-olive",
  "bg-olive text-ivory-light",
  "bg-blossom-light/70 text-olive",
];

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const tone = AVATAR_TONES[name.split("").reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  const dim = size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-display ${dim} ${tone}`}>
      {initials || "?"}
    </span>
  );
}

export type BadgeTone = "moss" | "petal" | "neutral" | "sage" | "cream";

const BADGE_TONES: Record<BadgeTone, string> = {
  moss: "bg-moss/15 text-olive",
  petal: "bg-petal text-blossom-dark",
  neutral: "bg-olive/[0.07] text-olive/65",
  sage: "bg-sage-light/40 text-olive",
  cream: "bg-ivory-dark/70 text-olive/70",
};

export function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 font-sans text-[10px] font-medium uppercase tracking-[0.08em] ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function AttendBadge({ attending }: { attending: boolean }) {
  return <Badge tone={attending ? "moss" : "petal"}>{attending ? "Hadir" : "Tidak Hadir"}</Badge>;
}

/** Nama + baris kedua (mis. nomor HP), dengan avatar. */
export function PersonCell({ name, sub, badge }: { name: string; sub?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {badge ?? <Avatar name={name} />}
      <div className="min-w-0">
        <p className="truncate font-sans text-sm font-medium text-olive">{name}</p>
        {sub && <div className="truncate font-sans text-xs text-olive/50">{sub}</div>}
      </div>
    </div>
  );
}

// ---------- Tabel responsif ----------

export interface Column<T> {
  header: string;
  cell: (item: T) => React.ReactNode;
  className?: string;
  align?: "left" | "right";
}

/**
 * Daftar data berhalaman: tabel di layar lebar, kartu di HP.
 * Menangani status memuat / error / kosong dan navigasi halaman.
 */
export function DataTable<T>({
  items,
  columns,
  getKey,
  mobileCard,
  loading,
  error,
  meta,
  page,
  setPage,
  empty,
}: {
  items: T[];
  columns: Column<T>[];
  getKey: (item: T) => string;
  mobileCard: (item: T) => React.ReactNode;
  loading: boolean;
  error: string;
  meta: PageMeta | null;
  page: number;
  setPage: (p: number) => void;
  empty: string;
}) {
  let body: React.ReactNode;
  if (error) {
    body = <p className="px-5 py-12 text-center font-sans text-sm text-red-600">{error}</p>;
  } else if (loading && !meta) {
    body = (
      <div className="space-y-3 p-5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-12 rounded-xl" />
        ))}
      </div>
    );
  } else if (!items.length) {
    body = <EmptyState text={empty} />;
  } else {
    body = (
      <>
        {/* Tabel (tablet & desktop) */}
        <table className="hidden w-full md:table">
          <thead>
            <tr className="border-b border-olive/10 bg-paper/60">
              {columns.map((c) => (
                <th
                  key={c.header}
                  scope="col"
                  className={`px-5 py-3 font-sans text-[10px] font-medium uppercase tracking-[0.18em] text-olive/50 ${
                    c.align === "right" ? "text-right" : "text-left"
                  } ${c.className ?? ""}`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={getKey(item)} className="border-b border-olive/[0.06] transition-colors last:border-b-0 hover:bg-paper/60">
                {columns.map((c) => (
                  <td
                    key={c.header}
                    className={`px-5 py-3.5 align-middle ${c.align === "right" ? "text-right" : ""} ${c.className ?? ""}`}
                  >
                    {c.cell(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Kartu (HP) */}
        <div className="divide-y divide-olive/[0.07] md:hidden">
          {items.map((item) => (
            <div key={getKey(item)} className="px-4 py-4">
              {mobileCard(item)}
            </div>
          ))}
        </div>
      </>
    );
  }

  const from = meta && meta.totalItems ? (meta.page - 1) * meta.limit + 1 : 0;
  const to = meta ? Math.min(meta.page * meta.limit, meta.totalItems) : 0;

  return (
    <Panel className={`overflow-hidden transition-opacity ${loading && meta ? "opacity-60" : ""}`}>
      {body}
      {meta && meta.totalItems > 0 && !error && (
        <Pagination from={from} to={to} total={meta.totalItems} meta={meta} page={page} setPage={setPage} />
      )}
    </Panel>
  );
}

export function Pagination({
  from,
  to,
  total,
  meta,
  page,
  setPage,
}: {
  from: number;
  to: number;
  total: number;
  meta: PageMeta;
  page: number;
  setPage: (p: number) => void;
}) {
  return (
    <div className="flex items-center justify-between border-t border-olive/10 px-5 py-3">
      <span className="font-sans text-[11px] text-olive/50">
        {from}–{to} dari {total}
      </span>
      <div className="flex items-center gap-1">
        <span className="mr-2 font-sans text-[11px] text-olive/40">
          Hal. {meta.page} / {Math.max(meta.totalPages, 1)}
        </span>
        <button
          type="button"
          aria-label="Halaman sebelumnya"
          disabled={!meta.hasPrevPage}
          onClick={() => setPage(page - 1)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-olive/10 bg-white text-olive transition hover:border-moss disabled:opacity-30"
        >
          <ChevronLeft size={15} />
        </button>
        <button
          type="button"
          aria-label="Halaman berikutnya"
          disabled={!meta.hasNextPage}
          onClick={() => setPage(page + 1)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-olive/10 bg-white text-olive transition hover:border-moss disabled:opacity-30"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center px-5 py-14 text-center">
      <Image src="/images/flowers/leaf-sage-sprig.png" alt="" aria-hidden width={210} height={370} className="h-auto w-9 opacity-60" />
      <p className="mt-3 font-serif text-lg italic text-olive/50">{text}</p>
    </div>
  );
}

// ---------- Gambar bukti ----------

export function ImageButton({ url, label, onOpen }: { url: string; label: string; onOpen: (url: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(url)}
      className="inline-flex items-center gap-1.5 rounded-full border border-olive/15 bg-white px-3 py-1.5 font-sans text-[11px] text-olive transition hover:border-moss hover:bg-moss hover:text-ivory-light"
    >
      <ImageIcon size={13} /> {label}
    </button>
  );
}

/** Pratinjau gambar bukti/foto layar penuh. */
export function ImagePreview({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau gambar"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-olive/80 p-4 backdrop-blur-sm"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup"
        className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-ivory-light text-olive"
      >
        <X size={18} />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt="Bukti"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85svh] max-w-full rounded-lg bg-white object-contain"
      />
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-5 inline-flex items-center gap-1.5 rounded-full bg-ivory-light px-4 py-2 font-sans text-xs text-olive"
      >
        <ExternalLink size={13} /> Buka file asli
      </a>
    </div>
  );
}

// ---------- Form & modal (dipakai semua halaman planner) ----------

/** Kelas input standar dashboard (teks, angka, tanggal, select, textarea). */
export const inputClass =
  "w-full rounded-xl border border-olive/15 bg-white px-4 py-2.5 font-sans text-sm text-olive placeholder-olive/35 transition focus:border-olive/35 focus:outline-none focus:ring-2 focus:ring-olive/15";

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block font-sans text-[10px] uppercase tracking-[0.2em] text-olive/60">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 font-sans text-[11px] text-olive/45">{hint}</p>}
    </div>
  );
}

/**
 * Modal standar: bottom sheet di HP, dialog di tengah di layar lebar.
 * Bungkus dengan <AnimatePresence> agar animasi keluar berjalan.
 */
export function Modal({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Tombol aksi di bawah (mis. Batal / Simpan) */
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-olive/60 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className={`relative flex max-h-[92svh] w-full flex-col rounded-t-[28px] bg-paper shadow-2xl sm:rounded-[28px] ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-6 pb-3 pt-6">
          <h3 className="font-display text-2xl leading-tight text-olive">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-olive/10 text-olive transition hover:bg-olive/20"
          >
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 pb-4">{children}</div>
        {footer && <div className="flex gap-2 border-t border-olive/10 px-6 py-4">{footer}</div>}
      </motion.div>
    </motion.div>
  );
}

/** Pasangan tombol Batal / Simpan untuk footer modal. */
export function ModalActions({
  onCancel,
  saving,
  submitLabel = "Simpan",
  disabled,
  form,
}: {
  onCancel: () => void;
  saving: boolean;
  submitLabel?: string;
  disabled?: boolean;
  /** id <form> yang disubmit */
  form: string;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onCancel}
        className="flex-1 rounded-full border border-olive/15 bg-white py-3 font-sans text-sm text-olive/70 transition hover:border-olive/40"
      >
        Batal
      </button>
      <button
        type="submit"
        form={form}
        disabled={saving || disabled}
        className="flex flex-1 items-center justify-center gap-2 rounded-full bg-olive py-3 font-sans text-sm text-ivory-light transition hover:bg-olive-light disabled:opacity-50"
      >
        {saving && <Loader2 size={15} className="animate-spin" />}
        {submitLabel}
      </button>
    </>
  );
}

/** Pesan error kecil di dalam form / modal. */
export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return <p className="rounded-xl bg-petal px-4 py-2.5 text-center font-sans text-xs text-blossom-dark">{message}</p>;
}
