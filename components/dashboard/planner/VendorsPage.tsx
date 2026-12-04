"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AtSign, Mail, Pencil, Phone, Plus, Store, Trash2, Wallet } from "lucide-react";
import type { DashboardSummary } from "../types";
import {
  Badge,
  Field,
  FormError,
  Modal,
  ModalActions,
  PageHeader,
  Panel,
  PrimaryButton,
  SearchInput,
  Segmented,
  StatTile,
  inputClass,
  useDebounced,
  type BadgeTone,
  type SectionProps,
} from "../ui";
import { adminMutate, errorMessage, useAdminData } from "../useAdminData";
import { formatRupiah, whatsappLink } from "../format";
import { MoneyInput, PillChoice, ProgressBar, deleteButtonClass, iconButtonClass, parseRupiah } from "./budget/shared";

const OUT = [0.19, 1, 0.22, 1] as const;

type VendorStatus = "searching" | "contacted" | "booked" | "cancelled";

interface Vendor {
  id: string;
  name: string;
  category: string;
  contact: string | null;
  price: number;
  /** Dihitung backend dari item Anggaran tertaut yang berstatus Lunas */
  paidAmount: number;
  /** Harga − sudah dibayar */
  remaining: number;
  /** Jumlah item Anggaran tertaut (selain yang batal) */
  linkedItems: number;
  status: VendorStatus;
  notes: string | null;
  createdAt: string;
}

const STATUS_LABEL: Record<VendorStatus, string> = {
  searching: "Mencari",
  contacted: "Dihubungi",
  booked: "Booked",
  cancelled: "Batal",
};
const STATUS_TONE: Record<VendorStatus, BadgeTone> = {
  searching: "cream",
  contacted: "sage",
  booked: "moss",
  cancelled: "neutral",
};
/** Warna segmen pipeline (palet undangan). */
const STATUS_COLOR: Record<VendorStatus, string> = {
  searching: "#E6DECF",
  contacted: "#B5CCA9",
  booked: "#777956",
  cancelled: "#C9C5B5",
};
const STATUS_ORDER: VendorStatus[] = ["searching", "contacted", "booked", "cancelled"];

const CATEGORIES = [
  "Venue",
  "Katering",
  "Fotografer",
  "Videografer",
  "MUA",
  "Dekorasi",
  "Busana",
  "Musik/Hiburan",
  "Undangan",
  "Lainnya",
];

// ---------- Kontak ----------

/** Kontak bebas → tautan yang sesuai: nomor HP ke WhatsApp, @akun ke Instagram, email ke mailto. */
function ContactLink({ contact }: { contact: string }) {
  const trimmed = contact.trim();
  let href: string | null = null;
  let Icon = Phone;
  if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(trimmed)) {
    href = `mailto:${trimmed}`;
    Icon = Mail;
  } else if (/^@[\w.]+$/.test(trimmed)) {
    href = `https://instagram.com/${trimmed.slice(1)}`;
    Icon = AtSign;
  } else if (/^\+?[\d\s-]{8,}$/.test(trimmed)) {
    href = whatsappLink(trimmed);
  }

  const body = (
    <>
      <Icon size={12} className="shrink-0" />
      <span className="truncate">{trimmed}</span>
    </>
  );
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-sans text-xs text-olive/60 underline-offset-2 hover:text-olive hover:underline"
    >
      {body}
    </a>
  ) : (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-sans text-xs text-olive/60">{body}</span>
  );
}

// ---------- Modal ----------

interface Draft {
  name: string;
  category: string;
  contact: string;
  price: string;
  status: VendorStatus;
  notes: string;
}

function VendorModal({
  vendor,
  onClose,
  onSave,
}: {
  /** null = vendor baru */
  vendor: Vendor | null;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft>({
    name: vendor?.name ?? "",
    category: vendor?.category ?? CATEGORIES[0],
    contact: vendor?.contact ?? "",
    price: vendor ? String(vendor.price || "") : "",
    status: vendor?.status ?? "searching",
    notes: vendor?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  // Kategori lama yang tidak ada di daftar tetap bisa dipilih
  const categoryOptions = CATEGORIES.includes(draft.category) ? CATEGORIES : [draft.category, ...CATEGORIES];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({
        name: draft.name.trim(),
        category: draft.category,
        contact: draft.contact.trim() || null,
        price: parseRupiah(draft.price),
        status: draft.status,
        notes: draft.notes.trim() || null,
      });
    } catch (err) {
      setError(errorMessage(err, "Gagal menyimpan vendor."));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={vendor ? "Ubah Vendor" : "Tambah Vendor"}
      onClose={onClose}
      footer={<ModalActions form="vendor-form" onCancel={onClose} saving={saving} disabled={!draft.name.trim()} />}
    >
      <form id="vendor-form" onSubmit={submit} className="space-y-4">
        <Field label="Nama Vendor" htmlFor="vendor-name">
          <input
            id="vendor-name"
            value={draft.name}
            onChange={(e) => set("name", e.target.value)}
            maxLength={150}
            placeholder="cth. Studio Foto XYZ"
            required
            className={inputClass}
          />
        </Field>
        <Field label="Kategori" htmlFor="vendor-category">
          <select
            id="vendor-category"
            value={draft.category}
            onChange={(e) => set("category", e.target.value)}
            className={`${inputClass} appearance-none`}
          >
            {categoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kontak" htmlFor="vendor-contact" hint="No. HP / @instagram / email">
          <input
            id="vendor-contact"
            value={draft.contact}
            onChange={(e) => set("contact", e.target.value)}
            maxLength={150}
            placeholder="0812xxxxxxx"
            className={inputClass}
          />
        </Field>
        <Field label="Harga" htmlFor="vendor-price">
          <MoneyInput id="vendor-price" value={draft.price} onChange={(v) => set("price", v)} />
        </Field>
        {/* Pembayaran tidak diisi di sini: dihitung dari item Anggaran yang tertaut */}
        <div className="flex items-start gap-3 rounded-xl bg-sage-light/30 px-4 py-3">
          <Wallet size={16} className="mt-0.5 shrink-0 text-olive/60" />
          <p className="font-sans text-xs leading-relaxed text-olive/70">
            {vendor && vendor.linkedItems > 0 ? (
              <>
                Sudah dibayar <strong className="font-medium text-olive">{formatRupiah(vendor.paidAmount)}</strong> dari{" "}
                {vendor.linkedItems} item di Anggaran.{" "}
              </>
            ) : null}
            DP &amp; pelunasan dicatat sebagai item di{" "}
            <a href="#budget" className="font-medium text-olive underline underline-offset-2">
              Anggaran
            </a>{" "}
            dengan memilih vendor ini — statusnya <em>Lunas</em> otomatis terhitung sebagai pembayaran.
          </p>
        </div>
        <Field label="Status">
          <PillChoice
            columns={4}
            value={draft.status}
            onChange={(v) => set("status", v)}
            options={STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
          />
        </Field>
        <Field label="Catatan" htmlFor="vendor-notes">
          <textarea
            id="vendor-notes"
            value={draft.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            maxLength={5000}
            placeholder="Catatan tentang vendor…"
            className={`${inputClass} resize-none`}
          />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

// ---------- Pipeline status ----------

function StatusPipeline({ vendors }: { vendors: Vendor[] }) {
  const counts = STATUS_ORDER.map((s) => ({ status: s, count: vendors.filter((v) => v.status === s).length }));
  const total = vendors.length;

  return (
    <Panel className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg text-olive">Progres Vendor</h2>
        <p className="font-sans text-xs text-olive/50">{total} vendor</p>
      </div>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-olive/[0.06]">
        {total > 0 &&
          counts.map(
            ({ status, count }, i) =>
              count > 0 && (
                <motion.div
                  key={status}
                  initial={{ width: 0 }}
                  animate={{ width: `${(count / total) * 100}%` }}
                  transition={{ duration: 0.9, ease: OUT, delay: i * 0.08 }}
                  className="h-full"
                  style={{ background: STATUS_COLOR[status] }}
                  title={`${STATUS_LABEL[status]}: ${count}`}
                />
              ),
          )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
        {counts.map(({ status, count }) => (
          <div key={status} className="flex items-center gap-2 font-sans text-xs text-olive/70">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[status] }} />
            {STATUS_LABEL[status]}
            <span className="ml-auto text-olive/45 sm:ml-0">{count}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// ---------- Halaman ----------

type StatusFilter = "all" | VendorStatus;

export function VendorsPage({ token, onUnauthorized }: SectionProps & { summary: DashboardSummary | null }) {
  const vendorsQ = useAdminData<Vendor[]>("/admin/vendors", token, onUnauthorized);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 200);
  const [editing, setEditing] = useState<Vendor | null | undefined>(undefined); // undefined = modal tertutup

  const vendors = useMemo(() => vendorsQ.data ?? [], [vendorsQ.data]);
  const active = vendors.filter((v) => v.status !== "cancelled");
  const totalPrice = active.reduce((s, v) => s + v.price, 0);
  const totalPaid = active.reduce((s, v) => s + v.paidAmount, 0);
  const bookedCount = vendors.filter((v) => v.status === "booked").length;

  const filtered = vendors.filter((v) => {
    if (filter !== "all" && v.status !== filter) return false;
    if (q) {
      const needle = q.toLowerCase();
      return v.name.toLowerCase().includes(needle) || v.category.toLowerCase().includes(needle);
    }
    return true;
  });

  const save = async (body: Record<string, unknown>) => {
    if (editing) {
      await adminMutate(`/admin/vendors/${editing.id}`, "PATCH", token, onUnauthorized, body);
    } else {
      await adminMutate("/admin/vendors", "POST", token, onUnauthorized, body);
    }
    setEditing(undefined);
    vendorsQ.reload();
  };

  const remove = async (vendor: Vendor) => {
    const note = vendor.linkedItems
      ? `\n\n${vendor.linkedItems} item Anggaran yang tertaut tetap ada, hanya tidak lagi terhubung ke vendor ini.`
      : "";
    if (!window.confirm(`Hapus vendor "${vendor.name}"?${note}`)) return;
    try {
      await adminMutate(`/admin/vendors/${vendor.id}`, "DELETE", token, onUnauthorized);
      vendorsQ.setData((prev) => (prev ?? []).filter((v) => v.id !== vendor.id));
    } catch (err) {
      window.alert(errorMessage(err, "Gagal menghapus vendor."));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vendor"
        description="Kelola vendor pernikahan kalian"
        action={
          <PrimaryButton onClick={() => setEditing(null)}>
            <Plus size={15} /> Tambah Vendor
          </PrimaryButton>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile tone="olive" label="Total Vendor" value={vendors.length} detail={`${bookedCount} sudah booked`} />
        <StatTile label="Total Harga" value={formatRupiah(totalPrice)} detail="Tanpa vendor batal" />
        <StatTile
          tone="moss"
          label="Sudah Dibayar"
          value={formatRupiah(totalPaid)}
          detail={`Sisa ${formatRupiah(Math.max(0, totalPrice - totalPaid))} · dari Anggaran`}
        />
      </div>

      {vendors.length > 0 && <StatusPipeline vendors={vendors} />}

      <div className="flex flex-col gap-2 lg:flex-row">
        <SearchInput value={search} onChange={setSearch} placeholder="Cari nama atau kategori vendor…" />
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[{ value: "all" as StatusFilter, label: "Semua" }, ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]}
        />
      </div>

      {vendorsQ.error ? (
        <Panel>
          <p className="px-5 py-12 text-center font-sans text-sm text-red-600">{vendorsQ.error}</p>
        </Panel>
      ) : vendorsQ.loading && !vendorsQ.data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-48 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Panel>
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <Store size={26} className="text-olive/30" />
            <p className="mt-3 font-serif text-lg italic text-olive/50">
              {vendors.length ? "Tidak ada vendor yang cocok" : "Belum ada vendor"}
            </p>
          </div>
        </Panel>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {filtered.map((v, i) => {
              const paidPct = v.price > 0 ? Math.min(100, Math.round((v.paidAmount / v.price) * 100)) : 0;
              return (
                <motion.article
                  key={v.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.45, ease: OUT, delay: i * 0.03 }}
                  className={`flex flex-col rounded-2xl border border-olive/10 bg-ivory-light p-5 ${
                    v.status === "cancelled" ? "opacity-70" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-sans text-sm font-medium text-olive">{v.name}</h3>
                      <p className="mt-0.5 font-sans text-xs text-olive/50">{v.category}</p>
                    </div>
                    <Badge tone={STATUS_TONE[v.status]}>{STATUS_LABEL[v.status]}</Badge>
                  </div>

                  {v.price > 0 ? (
                    <p className="mt-3 font-display text-2xl leading-none text-olive">{formatRupiah(v.price)}</p>
                  ) : (
                    <p className="mt-3 font-serif text-lg italic text-olive/45">Harga belum ditentukan</p>
                  )}

                  {v.price > 0 && (
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between font-sans text-[11px] text-olive/55">
                        <span>Dibayar {formatRupiah(v.paidAmount)}</span>
                        <span>{paidPct}%</span>
                      </div>
                      <ProgressBar pct={paidPct} color={paidPct >= 100 ? "#353A20" : "#777956"} />
                      <p className="mt-1.5 font-sans text-[11px] text-olive/45">
                        {v.remaining > 0 ? `Sisa ${formatRupiah(v.remaining)}` : "Lunas"}
                        {" · "}
                        <a href="#budget" className="underline-offset-2 hover:text-olive hover:underline">
                          {v.linkedItems ? `${v.linkedItems} item di Anggaran` : "Belum ada item di Anggaran"}
                        </a>
                      </p>
                    </div>
                  )}

                  {(v.contact || v.notes) && (
                    <div className="mt-3 space-y-1.5">
                      {v.contact && <ContactLink contact={v.contact} />}
                      {v.notes && (
                        <p className="line-clamp-2 whitespace-pre-line font-serif text-[15px] italic leading-snug text-olive/65">
                          {v.notes}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Aksi selalu di dasar kartu agar sejajar antar kartu */}
                  <div className="min-h-4 flex-1" />
                  <div className="flex items-center justify-end gap-0.5 border-t border-olive/10 pt-2">
                    <button type="button" onClick={() => setEditing(v)} aria-label={`Ubah ${v.name}`} className={iconButtonClass}>
                      <Pencil size={14} />
                    </button>
                    <button type="button" onClick={() => remove(v)} aria-label={`Hapus ${v.name}`} className={deleteButtonClass}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {editing !== undefined && <VendorModal vendor={editing} onClose={() => setEditing(undefined)} onSave={save} />}
      </AnimatePresence>
    </div>
  );
}
