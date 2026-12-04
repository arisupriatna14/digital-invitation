"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from "lucide-react";
import type { DashboardSummary } from "../types";
import {
  EmptyState,
  Field,
  FormError,
  Modal,
  ModalActions,
  PageHeader,
  Panel,
  PrimaryButton,
  StatTile,
  inputClass,
  type SectionProps,
} from "../ui";
import { adminMutate, errorMessage, useAdminData } from "../useAdminData";

const OUT = [0.19, 1, 0.22, 1] as const;

interface TimelineItem {
  id: string;
  time: string;
  title: string;
  category: string;
  duration: number | null;
  pic: string | null;
  notes: string | null;
  sortOrder: number;
  createdAt: string;
}

// Kategori acara sama dengan aplikasi lama; warna diambil dari palet undangan
const CATEGORY_COLORS: Record<string, string> = {
  persiapan: "#87A878", // sage
  akad: "#353A20", // olive
  resepsi: "#777956", // moss
  photo: "#C9798A", // blossom
  makan: "#A85E6E", // blossom-dark
  hiburan: "#5E7B52", // sage-dark
  lainnya: "#A19C7F", // olive-soft
};
const CATEGORY_LABEL: Record<string, string> = {
  persiapan: "Persiapan",
  akad: "Akad",
  resepsi: "Resepsi",
  photo: "Foto",
  makan: "Makan",
  hiburan: "Hiburan",
  lainnya: "Lainnya",
};
const CATEGORIES = Object.keys(CATEGORY_LABEL);

const colorOf = (c: string) => CATEGORY_COLORS[c] ?? CATEGORY_COLORS.lainnya;
const labelOf = (c: string) => CATEGORY_LABEL[c] ?? c.charAt(0).toUpperCase() + c.slice(1);

/** 'HH:mm' + durasi menit → 'HH:mm' (dibungkus 24 jam). */
function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

interface Draft {
  time: string;
  duration: string;
  title: string;
  category: string;
  pic: string;
  sortOrder: string;
  notes: string;
}

function ItemModal({
  item,
  defaultSortOrder,
  saving,
  error,
  onClose,
  onSubmit,
}: {
  item: TimelineItem | null;
  defaultSortOrder: number;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (d: Draft) => void;
}) {
  const [draft, setDraft] = useState<Draft>({
    time: item?.time ?? "",
    duration: item?.duration != null ? String(item.duration) : "",
    title: item?.title ?? "",
    category: item?.category ?? "lainnya",
    pic: item?.pic ?? "",
    sortOrder: String(item?.sortOrder ?? defaultSortOrder),
    notes: item?.notes ?? "",
  });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const valid = !!draft.time && !!draft.title.trim();

  return (
    <Modal
      title={item ? "Edit Acara" : "Tambah Acara"}
      onClose={onClose}
      footer={<ModalActions form="timeline-form" onCancel={onClose} saving={saving} disabled={!valid} />}
    >
      <form
        id="timeline-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(draft);
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Waktu" htmlFor="tl-time">
            <input id="tl-time" type="time" value={draft.time} onChange={(e) => set("time", e.target.value)} required className={inputClass} />
          </Field>
          <Field label="Durasi (menit)" htmlFor="tl-duration">
            <input
              id="tl-duration"
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.duration}
              onChange={(e) => set("duration", e.target.value)}
              placeholder="60"
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Nama Acara" htmlFor="tl-title">
          <input
            id="tl-title"
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="cth. Akad Nikah"
            maxLength={200}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Kategori">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => set("category", c)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-xs transition ${
                  draft.category === c ? "border-moss bg-moss text-ivory-light" : "border-olive/15 bg-white text-olive/70 hover:border-olive/40"
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: colorOf(c) }} />
                {CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_120px]">
          <Field label="PIC (Penanggung Jawab)" htmlFor="tl-pic">
            <input
              id="tl-pic"
              value={draft.pic}
              onChange={(e) => set("pic", e.target.value)}
              placeholder="Nama orang bertanggung jawab"
              maxLength={100}
              className={inputClass}
            />
          </Field>
          <Field label="Urutan" htmlFor="tl-order">
            <input
              id="tl-order"
              type="number"
              inputMode="numeric"
              value={draft.sortOrder}
              onChange={(e) => set("sortOrder", e.target.value)}
              placeholder="10"
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Catatan" htmlFor="tl-notes">
          <textarea
            id="tl-notes"
            value={draft.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="Detail tambahan..."
            rows={3}
            className={`${inputClass} resize-none`}
          />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

export function TimelinePage({ token, onUnauthorized }: SectionProps & { summary: DashboardSummary | null }) {
  const { data, loading, error, reload } = useAdminData<TimelineItem[]>("/admin/timeline", token, onUnauthorized);
  const [editing, setEditing] = useState<TimelineItem | null | undefined>(undefined); // undefined = modal tertutup
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const items = data ?? [];
  const maxOrder = items.reduce((m, i) => Math.max(m, i.sortOrder), 0);

  // Ringkasan: jam mulai pertama & jam selesai terakhir
  const sortedByTime = [...items].sort((a, b) => a.time.localeCompare(b.time));
  const first = sortedByTime[0];
  const lastEnd = sortedByTime.reduce<string | null>((end, i) => {
    const e = i.duration ? addMinutes(i.time, i.duration) : i.time;
    return !end || e > end ? e : end;
  }, null);

  const openModal = (item: TimelineItem | null) => {
    setFormError("");
    setEditing(item);
  };

  const handleSubmit = async (d: Draft) => {
    setSaving(true);
    setFormError("");
    const body = {
      time: d.time,
      title: d.title.trim(),
      category: d.category || "lainnya",
      duration: d.duration ? Number(d.duration) : null,
      pic: d.pic.trim() || null,
      notes: d.notes.trim() || null,
      sortOrder: Number(d.sortOrder) || 0,
    };
    try {
      if (editing) await adminMutate(`/admin/timeline/${editing.id}`, "PATCH", token, onUnauthorized, body);
      else await adminMutate("/admin/timeline", "POST", token, onUnauthorized, body);
      setEditing(undefined);
      reload();
    } catch (err) {
      setFormError(errorMessage(err, "Gagal menyimpan acara."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: TimelineItem) => {
    if (!window.confirm(`Hapus acara "${item.title}" dari rundown?`)) return;
    setBusy(true);
    try {
      await adminMutate<void>(`/admin/timeline/${item.id}`, "DELETE", token, onUnauthorized);
      reload();
    } catch (err) {
      window.alert(errorMessage(err, "Gagal menghapus acara."));
    } finally {
      setBusy(false);
    }
  };

  // Geser acara naik/turun: urutan baru dinomori ulang 10, 20, 30… lalu disimpan
  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    const changes = next
      .map((item, i) => ({ item, sortOrder: (i + 1) * 10 }))
      .filter(({ item, sortOrder }) => item.sortOrder !== sortOrder);
    setBusy(true);
    try {
      await Promise.all(
        changes.map(({ item, sortOrder }) =>
          adminMutate(`/admin/timeline/${item.id}`, "PATCH", token, onUnauthorized, { sortOrder }),
        ),
      );
    } catch (err) {
      window.alert(errorMessage(err, "Gagal mengubah urutan acara."));
    } finally {
      setBusy(false);
      reload();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Rundown Hari H"
        description="Jadwal acara hari pernikahan, dari persiapan sampai selesai"
        action={
          <PrimaryButton onClick={() => openModal(null)}>
            <Plus size={15} /> Tambah Acara
          </PrimaryButton>
        }
      />

      <div className="grid grid-cols-2 gap-3">
        <StatTile tone="moss" label="Jumlah Acara" value={items.length} />
        <StatTile label="Mulai · Selesai" value={first && lastEnd ? `${first.time} – ${lastEnd}` : "–"} />
      </div>

      {/* Legenda kategori */}
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {CATEGORIES.map((c) => (
          <span key={c} className="inline-flex items-center gap-1.5 font-sans text-xs text-olive/60">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(c) }} />
            {CATEGORY_LABEL[c]}
          </span>
        ))}
      </div>

      {error ? (
        <Panel>
          <p className="px-5 py-12 text-center font-sans text-sm text-red-600">{error}</p>
        </Panel>
      ) : loading && !data ? (
        <div className="skeleton h-64 rounded-2xl" />
      ) : items.length === 0 ? (
        <Panel>
          <EmptyState text="Belum ada jadwal acara. Mulai tambahkan rundown hari H kalian." />
        </Panel>
      ) : (
        <Panel className={`p-4 transition-opacity sm:p-6 ${busy ? "opacity-60" : ""}`}>
          <ol className="relative">
            {/* Garis waktu vertikal */}
            <span aria-hidden className="absolute bottom-3 left-[59px] top-3 w-px bg-olive/15 sm:left-[75px]" />
            <AnimatePresence initial={false}>
              {items.map((item, i) => {
                const color = colorOf(item.category);
                return (
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.45, ease: OUT, delay: Math.min(i * 0.04, 0.4) }}
                    className="group relative flex gap-3 sm:gap-4"
                  >
                    {/* Jam */}
                    <div className="w-12 shrink-0 pt-3 text-right sm:w-16">
                      <p className="font-display text-base leading-none" style={{ color }}>
                        {item.time}
                      </p>
                      {item.duration != null && item.duration > 0 && (
                        <p className="mt-1 font-sans text-[10px] text-olive/45">{item.duration} mnt</p>
                      )}
                    </div>

                    {/* Titik */}
                    <div className="relative z-10 shrink-0 pt-[14px]">
                      <span className="block h-3 w-3 rounded-full ring-4 ring-ivory-light" style={{ background: color }} />
                    </div>

                    {/* Isi */}
                    <div className="min-w-0 flex-1 border-b border-olive/[0.07] pb-4 pt-2 group-last:border-b-0 group-last:pb-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-sans text-sm font-medium text-olive">{item.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span
                              className="rounded-full px-2 py-0.5 font-sans text-[10px] font-medium uppercase tracking-[0.08em]"
                              style={{ background: `${color}1f`, color }}
                            >
                              {labelOf(item.category)}
                            </span>
                            {item.duration != null && item.duration > 0 && (
                              <span className="font-sans text-[11px] text-olive/45">
                                s/d {addMinutes(item.time, item.duration)}
                              </span>
                            )}
                            {item.pic && <span className="font-sans text-[11px] text-olive/55">PIC: {item.pic}</span>}
                          </div>
                          {item.notes && (
                            <p className="mt-1.5 whitespace-pre-line font-serif text-[15px] italic leading-snug text-olive/65">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                          <div className="flex flex-col">
                            <button
                              type="button"
                              onClick={() => move(i, -1)}
                              disabled={busy || i === 0}
                              aria-label={`Naikkan ${item.title}`}
                              className="flex h-6 w-7 items-center justify-center rounded text-olive/40 transition hover:bg-olive/10 hover:text-olive disabled:opacity-25"
                            >
                              <ChevronUp size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => move(i, 1)}
                              disabled={busy || i === items.length - 1}
                              aria-label={`Turunkan ${item.title}`}
                              className="flex h-6 w-7 items-center justify-center rounded text-olive/40 transition hover:bg-olive/10 hover:text-olive disabled:opacity-25"
                            >
                              <ChevronDown size={14} />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => openModal(item)}
                            aria-label={`Edit ${item.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-olive/40 transition hover:bg-olive/10 hover:text-olive"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={busy}
                            aria-label={`Hapus ${item.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-olive/40 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
        </Panel>
      )}

      <AnimatePresence>
        {editing !== undefined && (
          <ItemModal
            item={editing}
            defaultSortOrder={maxOrder + 10}
            saving={saving}
            error={formError}
            onClose={() => setEditing(undefined)}
            onSubmit={handleSubmit}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
