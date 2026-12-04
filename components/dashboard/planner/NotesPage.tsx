"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Pencil, Pin, Plus, Trash2 } from "lucide-react";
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
  inputClass,
  type SectionProps,
} from "../ui";
import { adminMutate, errorMessage, useAdminData } from "../useAdminData";

const OUT = [0.19, 1, 0.22, 1] as const;

interface Note {
  id: string;
  title: string;
  content: string | null;
  color: string;
  pinned: boolean;
  createdAt: string;
}

// Warna kertas catatan dari palet undangan (ivory, petal, sage, moss, blossom)
const NOTE_COLORS = [
  { hex: "#F5F0E8", label: "Ivory" },
  { hex: "#FDE8EE", label: "Petal" },
  { hex: "#F7D7DF", label: "Blossom" },
  { hex: "#E4ECDD", label: "Sage" },
  { hex: "#E9EAD9", label: "Moss" },
  { hex: "#E6DECF", label: "Pasir" },
];

const createdFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** Urutan sama dengan backend: yang disematkan di atas, lalu terbaru. */
const sortNotes = (notes: Note[]) =>
  [...notes].sort((a, b) =>
    a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

interface Draft {
  title: string;
  content: string;
  color: string;
  pinned: boolean;
}

function NoteModal({
  note,
  saving,
  error,
  onClose,
  onSubmit,
}: {
  note: Note | null;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (d: Draft) => void;
}) {
  const [draft, setDraft] = useState<Draft>({
    title: note?.title ?? "",
    content: note?.content ?? "",
    color: note?.color ?? NOTE_COLORS[0].hex,
    pinned: note?.pinned ?? false,
  });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <Modal
      title={note ? "Edit Catatan" : "Tambah Catatan"}
      onClose={onClose}
      footer={<ModalActions form="note-form" onCancel={onClose} saving={saving} disabled={!draft.title.trim()} />}
    >
      <form
        id="note-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.title.trim()) onSubmit(draft);
        }}
        className="space-y-4"
      >
        <Field label="Judul" htmlFor="note-title">
          <input
            id="note-title"
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Judul catatan"
            maxLength={200}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Isi Catatan" htmlFor="note-content">
          <textarea
            id="note-content"
            value={draft.content}
            onChange={(e) => set("content", e.target.value)}
            placeholder="Tulis catatan kamu di sini..."
            rows={6}
            className={`${inputClass} resize-none`}
            style={{ background: draft.color }}
          />
        </Field>
        <Field label="Warna">
          <div className="flex flex-wrap gap-2.5">
            {NOTE_COLORS.map((c) => {
              const active = draft.color.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => set("color", c.hex)}
                  aria-label={`Warna ${c.label}`}
                  aria-pressed={active}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                    active ? "scale-110 border-olive ring-2 ring-olive/20" : "border-olive/15 hover:scale-105"
                  }`}
                  style={{ background: c.hex }}
                >
                  {active && <Check size={14} strokeWidth={3} className="text-olive" />}
                </button>
              );
            })}
          </div>
        </Field>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-olive/10 bg-white px-4 py-3">
          <input
            type="checkbox"
            checked={draft.pinned}
            onChange={(e) => set("pinned", e.target.checked)}
            className="h-4 w-4 accent-[#777956]"
          />
          <span className="font-sans text-sm text-olive">Sematkan catatan ini</span>
          <Pin size={14} className="ml-auto text-olive/40" />
        </label>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

function NoteCard({
  note,
  index,
  busy,
  onEdit,
  onDelete,
  onPin,
}: {
  note: Note;
  index: number;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onPin: () => void;
}) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.4, ease: OUT, delay: Math.min(index * 0.04, 0.3) }}
      className="group relative flex min-h-[150px] flex-col rounded-2xl border border-olive/[0.08] p-4 shadow-[0_1px_2px_rgba(53,58,32,0.05)]"
      style={{ background: note.color }}
    >
      {note.pinned && <Pin size={13} className="absolute right-3 top-3 fill-moss text-moss" aria-label="Disematkan" />}
      <h3 className="pr-5 font-display text-lg leading-snug text-olive">{note.title}</h3>
      {note.content && (
        <p className="mt-1.5 line-clamp-6 whitespace-pre-line font-sans text-[13px] leading-relaxed text-olive/75">{note.content}</p>
      )}
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <span className="font-sans text-[10px] text-olive/45">{createdFormat.format(new Date(note.createdAt))}</span>
        <div className="flex gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <button
            type="button"
            onClick={onPin}
            disabled={busy}
            aria-label={note.pinned ? `Lepas sematan ${note.title}` : `Sematkan ${note.title}`}
            className={`flex h-7 w-7 items-center justify-center rounded-full bg-white/70 backdrop-blur-sm transition hover:bg-white ${
              note.pinned ? "text-moss" : "text-olive/50"
            }`}
          >
            <Pin size={12} className={note.pinned ? "fill-moss" : ""} />
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${note.title}`}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-olive/50 backdrop-blur-sm transition hover:bg-white hover:text-olive"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            aria-label={`Hapus ${note.title}`}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-olive/50 backdrop-blur-sm transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export function NotesPage({ token, onUnauthorized }: SectionProps & { summary: DashboardSummary | null }) {
  const { data, setData, loading, error, reload } = useAdminData<Note[]>("/admin/notes", token, onUnauthorized);
  const [editing, setEditing] = useState<Note | null | undefined>(undefined); // undefined = modal tertutup
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const notes = data ?? [];
  const pinned = notes.filter((n) => n.pinned);
  const others = notes.filter((n) => !n.pinned);

  const openModal = (note: Note | null) => {
    setFormError("");
    setEditing(note);
  };

  const handleSubmit = async (d: Draft) => {
    setSaving(true);
    setFormError("");
    const body = { title: d.title.trim(), content: d.content.trim() || null, color: d.color, pinned: d.pinned };
    try {
      if (editing) await adminMutate(`/admin/notes/${editing.id}`, "PATCH", token, onUnauthorized, body);
      else await adminMutate("/admin/notes", "POST", token, onUnauthorized, body);
      setEditing(undefined);
      reload();
    } catch (err) {
      setFormError(errorMessage(err, "Gagal menyimpan catatan."));
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (note: Note) => {
    setBusyId(note.id);
    try {
      await adminMutate(`/admin/notes/${note.id}`, "PATCH", token, onUnauthorized, { pinned: !note.pinned });
      setData((prev) => (prev ? sortNotes(prev.map((n) => (n.id === note.id ? { ...n, pinned: !n.pinned } : n))) : prev));
    } catch (err) {
      window.alert(errorMessage(err, "Gagal memperbarui sematan."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (note: Note) => {
    if (!window.confirm(`Hapus catatan "${note.title}"?`)) return;
    setBusyId(note.id);
    try {
      await adminMutate<void>(`/admin/notes/${note.id}`, "DELETE", token, onUnauthorized);
      setData((prev) => prev?.filter((n) => n.id !== note.id) ?? prev);
    } catch (err) {
      window.alert(errorMessage(err, "Gagal menghapus catatan."));
    } finally {
      setBusyId(null);
    }
  };

  const grid = (list: Note[]) => (
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <AnimatePresence initial={false}>
        {list.map((n, i) => (
          <NoteCard
            key={n.id}
            note={n}
            index={i}
            busy={busyId === n.id}
            onEdit={() => openModal(n)}
            onDelete={() => handleDelete(n)}
            onPin={() => togglePin(n)}
          />
        ))}
      </AnimatePresence>
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Catatan"
        description="Catat ide, wishlist, dan pengingat penting seputar pernikahan"
        action={
          <PrimaryButton onClick={() => openModal(null)}>
            <Plus size={15} /> Tambah Catatan
          </PrimaryButton>
        }
      />

      {error ? (
        <Panel>
          <p className="px-5 py-12 text-center font-sans text-sm text-red-600">{error}</p>
        </Panel>
      ) : loading && !data ? (
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-40 rounded-2xl" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <Panel>
          <EmptyState text="Belum ada catatan. Catat ide, wishlist, atau hal penting tentang pernikahan." />
        </Panel>
      ) : (
        <>
          {pinned.length > 0 && (
            <section className="space-y-2.5">
              <p className="flex items-center gap-1.5 font-sans text-[10px] uppercase tracking-[0.2em] text-olive/50">
                <Pin size={11} /> Disematkan
              </p>
              {grid(pinned)}
            </section>
          )}
          {others.length > 0 && (
            <section className="space-y-2.5">
              {pinned.length > 0 && (
                <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-olive/50">Catatan Lainnya</p>
              )}
              {grid(others)}
            </section>
          )}
        </>
      )}

      <AnimatePresence>
        {editing !== undefined && (
          <NoteModal note={editing} saving={saving} error={formError} onClose={() => setEditing(undefined)} onSubmit={handleSubmit} />
        )}
      </AnimatePresence>
    </div>
  );
}
