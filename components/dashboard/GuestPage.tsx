"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Copy, FileSpreadsheet, Loader2, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import { copyToClipboard } from "@/lib/utils";
import { formatDateTime, formatShortDate } from "./format";
import type { DashboardSummary, Guest, GuestRsvpStatus, GuestSide } from "./types";
import {
  Avatar,
  Badge,
  DataTable,
  PageHeader,
  PrimaryButton,
  SearchInput,
  Segmented,
  SelectFilter,
  StatTile,
  useDebounced,
  type BadgeTone,
  type Column,
  type SectionProps,
} from "./ui";
import { usePagedList } from "./usePagedList";
import { invitationMessage, whatsappInviteUrl } from "./whatsapp";
import { GuestImportModal } from "./GuestImportModal";
import { SIDE_LABEL, STATUS_LABEL } from "./guestLabels";

const OUT = [0.19, 1, 0.22, 1] as const;

export { SIDE_LABEL, STATUS_LABEL };

const STATUS_TONE: Record<GuestRsvpStatus, string> = {
  pending: "bg-olive/[0.07] text-olive/65",
  attending: "bg-moss/15 text-olive",
  not_attending: "bg-petal text-blossom-dark",
};

const SIDE_TONE: Record<GuestSide, BadgeTone> = {
  bride: "petal",
  groom: "sage",
  both: "cream",
};

// ---------- Form tambah / ubah ----------

interface GuestDraft {
  name: string;
  phone: string;
  side: GuestSide;
  rsvpStatus: GuestRsvpStatus;
}

function PillChoice<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Record<T, string>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(Object.keys(options) as T[]).map((key) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          className={`rounded-full border px-2 py-2.5 font-sans text-xs transition ${
            value === key ? "border-moss bg-moss text-ivory-light" : "border-olive/15 bg-white text-olive/65 hover:border-olive/40"
          }`}
        >
          {options[key]}
        </button>
      ))}
    </div>
  );
}

function GuestFormModal({
  guest,
  token,
  onClose,
  onSaved,
  onUnauthorized,
}: {
  /** null = tambah tamu baru */
  guest: Guest | null;
  token: string;
  onClose: () => void;
  onSaved: () => void;
  onUnauthorized: () => void;
}) {
  const [draft, setDraft] = useState<GuestDraft>({
    name: guest?.name ?? "",
    phone: guest?.phone ?? "",
    side: guest?.side ?? "groom",
    rsvpStatus: guest?.rsvpStatus ?? "pending",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = <K extends keyof GuestDraft>(key: K, value: GuestDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = JSON.stringify({ ...draft, name: draft.name.trim(), phone: draft.phone.trim() });
      await apiFetch(guest ? `/admin/guests/${guest.id}` : "/admin/guests", {
        method: guest ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body,
        token,
      });
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan tamu.");
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-olive/60 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-label={guest ? "Ubah tamu" : "Tambah tamu"}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="relative w-full max-w-md rounded-t-[28px] bg-paper px-6 pb-8 pt-6 shadow-2xl sm:rounded-[28px]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-olive/10 text-olive transition hover:bg-olive/20"
        >
          <X size={16} />
        </button>
        <h3 className="font-script text-4xl leading-tight text-olive">{guest ? "Ubah Tamu" : "Tambah Tamu"}</h3>

        <label htmlFor="guest-name" className="mt-5 block font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60">
          Nama Lengkap
        </label>
        <input
          id="guest-name"
          value={draft.name}
          onChange={(e) => set("name", e.target.value)}
          required
          maxLength={100}
          placeholder="Nama sesuai undangan"
          className="input-olive mt-2 rounded-full px-5"
        />

        <label htmlFor="guest-phone" className="mt-4 block font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60">
          Nomor WhatsApp
        </label>
        <input
          id="guest-phone"
          type="tel"
          inputMode="tel"
          value={draft.phone}
          onChange={(e) => set("phone", e.target.value)}
          required
          placeholder="08xxxxxxxxxx"
          className="input-olive mt-2 rounded-full px-5"
        />

        <p className="mt-4 font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60">Sisi</p>
        <div className="mt-2">
          <PillChoice options={SIDE_LABEL} value={draft.side} onChange={(v) => set("side", v)} />
        </div>

        <p className="mt-4 font-sans text-[10px] uppercase tracking-[0.25em] text-olive/60">Status RSVP</p>
        <div className="mt-2">
          <PillChoice options={STATUS_LABEL} value={draft.rsvpStatus} onChange={(v) => set("rsvpStatus", v)} />
        </div>

        {error && <p className="mt-4 rounded-full bg-petal px-4 py-2 text-center font-sans text-xs text-blossom-dark">{error}</p>}

        <button
          type="submit"
          disabled={saving || !draft.name.trim() || !draft.phone.trim()}
          className="btn-olive mt-6 w-full rounded-full py-3"
        >
          {saving && <Loader2 size={15} className="animate-spin" />}
          {guest ? "Simpan Perubahan" : "Tambah Tamu"}
        </button>
      </motion.form>
    </motion.div>
  );
}

// ---------- Komponen baris ----------

function StatusSelect({
  value,
  disabled,
  onChange,
}: {
  value: GuestRsvpStatus;
  disabled: boolean;
  onChange: (v: GuestRsvpStatus) => void;
}) {
  return (
    <label className={`relative inline-flex items-center rounded-full ${STATUS_TONE[value]}`}>
      <span className="sr-only">Status RSVP</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as GuestRsvpStatus)}
        className="appearance-none rounded-full bg-transparent py-1 pl-2.5 pr-6 font-sans text-[10px] font-medium uppercase tracking-[0.08em] focus:outline-none focus:ring-2 focus:ring-olive/25"
      >
        {(Object.keys(STATUS_LABEL) as GuestRsvpStatus[]).map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-2" />
    </label>
  );
}

/** Avatar dengan centang bila undangan sudah dikirim. */
function GuestAvatar({ guest }: { guest: Guest }) {
  return (
    <div className="relative h-10 w-10 shrink-0">
      <Avatar name={guest.name} />
      {guest.inviteSentAt && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-moss text-ivory-light ring-2 ring-ivory-light">
          <Check size={11} strokeWidth={3} />
        </span>
      )}
    </div>
  );
}

/** Status kirim: "Terkirim" (ketuk untuk batal) atau "Belum dikirim" (ketuk untuk tandai). */
function SentToggle({ guest, busy, onToggle }: { guest: Guest; busy: boolean; onToggle: () => void }) {
  if (guest.inviteSentAt) {
    return (
      <button
        type="button"
        onClick={onToggle}
        disabled={busy}
        title={`Dikirim ${formatDateTime(guest.inviteSentAt)} · ketuk untuk menandai belum terkirim`}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-moss/15 px-2.5 py-1 font-sans text-[10px] font-medium text-olive transition hover:bg-moss/25"
      >
        <Check size={12} strokeWidth={3} /> Terkirim · {formatShortDate(guest.inviteSentAt)}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      title="Sudah dikirim manual? Ketuk untuk menandai terkirim"
      className="whitespace-nowrap rounded-full px-1 font-sans text-[10px] text-olive/40 underline decoration-dotted underline-offset-2 transition hover:text-olive"
    >
      Belum dikirim
    </button>
  );
}

function GuestActions({
  guest,
  busy,
  onSend,
  onEdit,
  onDelete,
  layout,
}: {
  guest: Guest;
  busy: boolean;
  onSend: () => void;
  onEdit: () => void;
  onDelete: () => void;
  layout: "row" | "stack";
}) {
  const sent = !!guest.inviteSentAt;
  const [copied, setCopied] = useState(false);

  // Salin isi undangan (beserta link personal) untuk dikirim manual di aplikasi lain
  const handleCopy = async () => {
    if (!(await copyToClipboard(invitationMessage(guest)))) {
      window.alert("Gagal menyalin. Silakan coba lagi.");
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const iconBtn =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-olive/40 transition hover:bg-olive/10 hover:text-olive";

  return (
    <div className={layout === "row" ? "flex items-center justify-end gap-1.5" : "flex flex-wrap items-center gap-1.5"}>
      <button
        type="button"
        onClick={onSend}
        disabled={busy}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 font-sans text-[11px] font-medium transition disabled:opacity-50 ${
          sent ? "border border-olive/20 bg-white text-olive hover:border-moss" : "bg-moss text-ivory-light shadow-sm hover:bg-olive"
        }`}
      >
        <Send size={12} /> {sent ? "Kirim Ulang" : "Kirim WA"}
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 font-sans text-[11px] transition ${
          copied ? "border-moss bg-moss/15 text-olive" : "border-olive/15 bg-white text-olive/70 hover:border-moss hover:text-olive"
        }`}
      >
        {copied ? <Check size={12} strokeWidth={3} /> : <Copy size={12} />}
        {copied ? "Tersalin" : "Salin"}
      </button>
      <button type="button" onClick={onEdit} aria-label={`Ubah ${guest.name}`} className={iconBtn}>
        <Pencil size={14} />
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        aria-label={`Hapus ${guest.name}`}
        className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

// ---------- Halaman ----------

type StatusFilter = "all" | GuestRsvpStatus;
type SideFilter = "all" | GuestSide;
type SentFilter = "all" | "unsent" | "sent";

export function GuestPage({ token, onUnauthorized, onChanged, summary }: SectionProps & { summary: DashboardSummary | null }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [side, setSide] = useState<SideFilter>("all");
  const [sent, setSent] = useState<SentFilter>("all");
  const [editing, setEditing] = useState<Guest | null | undefined>(undefined); // undefined = modal tertutup
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const q = useDebounced(search);

  const list = usePagedList<Guest>(
    "/admin/guests",
    {
      search: q,
      rsvpStatus: status === "all" ? undefined : status,
      side: side === "all" ? undefined : side,
      inviteSent: sent === "all" ? undefined : String(sent === "sent"),
    },
    token,
    onUnauthorized,
  );

  const refresh = () => {
    list.reload();
    onChanged?.();
  };

  const patch = async (guest: Guest, body: Record<string, unknown>) => {
    setBusyId(guest.id);
    try {
      await apiFetch(`/admin/guests/${guest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        token,
      });
      refresh();
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
      window.alert(err instanceof ApiError ? err.message : "Gagal memperbarui tamu.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSend = (guest: Guest) => {
    // Buka WhatsApp langsung di dalam klik (agar tidak diblokir popup blocker),
    // lalu tandai terkirim. WhatsApp tidak memberi kabar balik apakah pesan benar
    // terkirim, jadi tanda centang masih bisa dibatalkan dengan mengetuknya.
    window.open(whatsappInviteUrl(guest), "_blank", "noopener,noreferrer");
    if (!guest.inviteSentAt) patch(guest, { inviteSent: true });
  };

  // Tandai terkirim (mis. setelah disalin & dikirim manual) atau batalkan tanda
  const handleToggleSent = (guest: Guest) => {
    if (guest.inviteSentAt) {
      if (!window.confirm(`Tandai undangan untuk "${guest.name}" sebagai belum terkirim?`)) return;
      patch(guest, { inviteSent: false });
    } else {
      patch(guest, { inviteSent: true });
    }
  };

  const handleDelete = async (guest: Guest) => {
    if (!window.confirm(`Hapus "${guest.name}" dari daftar tamu?`)) return;
    setBusyId(guest.id);
    try {
      await apiFetch<void>(`/admin/guests/${guest.id}`, { method: "DELETE", token });
      refresh();
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
      window.alert(err instanceof ApiError ? err.message : "Gagal menghapus tamu.");
    } finally {
      setBusyId(null);
    }
  };

  const actions = (g: Guest, layout: "row" | "stack") => (
    <GuestActions
      guest={g}
      busy={busyId === g.id}
      layout={layout}
      onSend={() => handleSend(g)}
      onEdit={() => setEditing(g)}
      onDelete={() => handleDelete(g)}
    />
  );

  const columns: Column<Guest>[] = [
    {
      header: "Tamu",
      cell: (g) => (
        <div className="flex min-w-0 items-center gap-3">
          <GuestAvatar guest={g} />
          <div className="min-w-0">
            <p className="truncate font-sans text-sm font-medium text-olive">{g.name}</p>
            <p className="font-sans text-xs text-olive/50">{g.phone}</p>
          </div>
        </div>
      ),
    },
    { header: "Sisi", cell: (g) => <Badge tone={SIDE_TONE[g.side]}>{SIDE_LABEL[g.side]}</Badge> },
    {
      header: "Status RSVP",
      cell: (g) => <StatusSelect value={g.rsvpStatus} disabled={busyId === g.id} onChange={(s) => patch(g, { rsvpStatus: s })} />,
    },
    { header: "Undangan", cell: (g) => <SentToggle guest={g} busy={busyId === g.id} onToggle={() => handleToggleSent(g)} /> },
    { header: "Aksi", align: "right", cell: (g) => actions(g, "row") },
  ];

  const isFiltered = !!q || status !== "all" || side !== "all" || sent !== "all";
  const s = summary?.guests;
  const sentPct = s?.total ? Math.round((s.sent / s.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daftar Tamu"
        description="Kelola tamu undangan dan kirim undangan personal lewat WhatsApp"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setImporting(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-olive/15 bg-white px-4 py-2.5 font-sans text-xs font-medium text-olive/70 shadow-sm transition hover:border-moss hover:text-olive"
            >
              <FileSpreadsheet size={15} /> Impor CSV
            </button>
            <PrimaryButton onClick={() => setEditing(null)}>
              <Plus size={15} /> Tambah Tamu
            </PrimaryButton>
          </div>
        }
      />

      <AnimatePresence>
        {notice && (
          <motion.p
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className="flex items-center gap-2 rounded-2xl bg-moss/15 px-4 py-3 font-sans text-sm text-olive"
          >
            <Check size={15} strokeWidth={3} /> {notice}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 rounded-2xl bg-moss p-4 text-ivory-light sm:p-5">
          <p className="font-sans text-[10px] uppercase tracking-[0.2em] opacity-70">Undangan Terkirim</p>
          <p className="mt-2 font-display text-2xl leading-none sm:text-[28px]">
            {s?.sent ?? "–"}
            <span className="font-serif text-lg italic opacity-70"> / {s?.total ?? 0} tamu</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ivory-light/20">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${sentPct}%` }}
              transition={{ duration: 1.2, ease: OUT }}
              className="h-full rounded-full bg-ivory-light"
            />
          </div>
        </div>
        <StatTile label="Menunggu RSVP" value={s?.pending ?? "–"} />
        <StatTile
          tone="petal"
          label="Hadir · Tidak"
          value={
            <>
              {s?.attending ?? "–"}
              <span className="text-blossom-dark/70"> · {s?.notAttending ?? "–"}</span>
            </>
          }
        />
      </div>

      <div className="flex flex-col gap-2 2xl:flex-row">
        <SearchInput value={search} onChange={setSearch} />
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Segmented
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "Semua" },
              { value: "pending", label: "Menunggu" },
              { value: "attending", label: "Hadir" },
              { value: "not_attending", label: "Tidak Hadir" },
            ]}
          />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <SelectFilter
              label="Filter status undangan"
              value={sent}
              onChange={setSent}
              options={[
                { value: "all", label: "Semua undangan" },
                { value: "unsent", label: "Belum dikirim" },
                { value: "sent", label: "Sudah dikirim" },
              ]}
            />
            <SelectFilter
              label="Filter sisi"
              value={side}
              onChange={setSide}
              options={[
                { value: "all", label: "Semua sisi" },
                ...(Object.keys(SIDE_LABEL) as GuestSide[]).map((k) => ({ value: k, label: SIDE_LABEL[k] })),
              ]}
            />
          </div>
        </div>
      </div>

      <DataTable
        {...list}
        columns={columns}
        getKey={(g) => g.id}
        empty={isFiltered ? "Tidak ada tamu yang cocok dengan filter ini." : "Belum ada tamu. Tambahkan tamu pertama Anda."}
        mobileCard={(g) => (
          <div className="flex gap-3">
            <GuestAvatar guest={g} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate font-sans text-sm font-medium text-olive">{g.name}</p>
                <Badge tone={SIDE_TONE[g.side]}>{SIDE_LABEL[g.side]}</Badge>
              </div>
              <p className="mt-0.5 font-sans text-xs text-olive/50">{g.phone}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <StatusSelect value={g.rsvpStatus} disabled={busyId === g.id} onChange={(st) => patch(g, { rsvpStatus: st })} />
                <SentToggle guest={g} busy={busyId === g.id} onToggle={() => handleToggleSent(g)} />
              </div>
              <div className="mt-3">{actions(g, "stack")}</div>
            </div>
          </div>
        )}
      />

      <AnimatePresence>
        {importing && (
          <GuestImportModal
            token={token}
            onClose={() => setImporting(false)}
            onImported={(created) => {
              setImporting(false);
              setNotice(`${created} tamu berhasil diimpor dari CSV.`);
              window.setTimeout(() => setNotice(""), 6000);
              refresh();
            }}
            onUnauthorized={onUnauthorized}
          />
        )}
        {editing !== undefined && (
          <GuestFormModal
            guest={editing}
            token={token}
            onClose={() => setEditing(undefined)}
            onSaved={() => {
              setEditing(undefined);
              refresh();
            }}
            onUnauthorized={onUnauthorized}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
