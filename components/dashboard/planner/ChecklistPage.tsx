"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import type { DashboardSummary } from "../types";
import {
  Badge,
  EmptyState,
  Field,
  FormError,
  Modal,
  ModalActions,
  PageHeader,
  Panel,
  PrimaryButton,
  Segmented,
  inputClass,
  type BadgeTone,
  type SectionProps,
} from "../ui";
import { adminMutate, errorMessage, useAdminData } from "../useAdminData";

const OUT = [0.19, 1, 0.22, 1] as const;

type Priority = "low" | "medium" | "high";

interface ChecklistItem {
  id: string;
  title: string;
  category: string | null;
  dueDate: string | null;
  completed: boolean;
  priority: Priority;
  createdAt: string;
}

// Kategori sama dengan aplikasi wedding planner lama (nilai disimpan dalam bahasa Inggris)
const CATEGORY_LABEL: Record<string, string> = {
  admin: "Administrasi",
  venue: "Venue",
  catering: "Katering",
  documentation: "Dokumentasi",
  decoration: "Dekorasi",
  attire: "Busana",
  invitation: "Undangan",
  accommodation: "Akomodasi",
  entertainment: "Hiburan",
  other: "Lainnya",
};
const CATEGORIES = Object.keys(CATEGORY_LABEL);

const categoryLabel = (c: string) => CATEGORY_LABEL[c] ?? c.charAt(0).toUpperCase() + c.slice(1);

const PRIORITY_LABEL: Record<Priority, string> = { high: "Tinggi", medium: "Sedang", low: "Rendah" };
const PRIORITY_TONE: Record<Priority, BadgeTone> = { high: "petal", medium: "cream", low: "sage" };

type Filter = "all" | "pending" | "completed";

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" });
// 'YYYY-MM-DD' dibaca sebagai tanggal lokal (bukan UTC) agar tidak bergeser sehari
const parseDate = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
};
const todayStart = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};

interface Draft {
  title: string;
  category: string;
  dueDate: string;
  priority: Priority;
}

function ItemModal({
  item,
  saving,
  error,
  onClose,
  onSubmit,
}: {
  item: ChecklistItem | null;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (d: Draft) => void;
}) {
  const [draft, setDraft] = useState<Draft>({
    title: item?.title ?? "",
    category: item?.category ?? "",
    dueDate: item?.dueDate ?? "",
    priority: item?.priority ?? "medium",
  });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <Modal
      title={item ? "Edit Tugas" : "Tambah Tugas"}
      onClose={onClose}
      footer={<ModalActions form="checklist-form" onCancel={onClose} saving={saving} disabled={!draft.title.trim()} />}
    >
      <form
        id="checklist-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.title.trim()) onSubmit(draft);
        }}
        className="space-y-4"
      >
        <Field label="Judul Tugas" htmlFor="ck-title">
          <input
            id="ck-title"
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="cth. Book fotografer"
            maxLength={200}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Kategori" htmlFor="ck-category">
          <select id="ck-category" value={draft.category} onChange={(e) => set("category", e.target.value)} className={inputClass}>
            <option value="">Pilih kategori</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
            {/* Kategori lama di luar daftar tetap bisa dipertahankan */}
            {draft.category && !CATEGORIES.includes(draft.category) && (
              <option value={draft.category}>{categoryLabel(draft.category)}</option>
            )}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tenggat Waktu" htmlFor="ck-due">
            <input id="ck-due" type="date" value={draft.dueDate} onChange={(e) => set("dueDate", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Prioritas" htmlFor="ck-priority">
            <select
              id="ck-priority"
              value={draft.priority}
              onChange={(e) => set("priority", e.target.value as Priority)}
              className={inputClass}
            >
              <option value="high">Tinggi</option>
              <option value="medium">Sedang</option>
              <option value="low">Rendah</option>
            </select>
          </Field>
        </div>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

export function ChecklistPage({ token, onUnauthorized, onChanged }: SectionProps & { summary: DashboardSummary | null }) {
  const { data, setData, loading, error, reload } = useAdminData<ChecklistItem[]>("/admin/checklist", token, onUnauthorized);
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<ChecklistItem | null | undefined>(undefined); // undefined = modal tertutup
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const items = data ?? [];
  const completedCount = items.filter((i) => i.completed).length;
  const progress = items.length ? Math.round((completedCount / items.length) * 100) : 0;
  const today = todayStart();

  const filtered = items.filter((i) => (filter === "pending" ? !i.completed : filter === "completed" ? i.completed : true));
  // Kelompokkan per kategori, mengikuti urutan kemunculan (daftar sudah urut tenggat)
  const grouped = filtered.reduce<Record<string, ChecklistItem[]>>((acc, item) => {
    const cat = item.category || "other";
    (acc[cat] ??= []).push(item);
    return acc;
  }, {});

  const openModal = (item: ChecklistItem | null) => {
    setFormError("");
    setEditing(item);
  };

  const handleSubmit = async (d: Draft) => {
    setSaving(true);
    setFormError("");
    const body = { title: d.title.trim(), category: d.category || null, dueDate: d.dueDate || null, priority: d.priority };
    try {
      if (editing) await adminMutate(`/admin/checklist/${editing.id}`, "PATCH", token, onUnauthorized, body);
      else await adminMutate("/admin/checklist", "POST", token, onUnauthorized, body);
      setEditing(undefined);
      reload();
      onChanged?.();
    } catch (err) {
      setFormError(errorMessage(err, "Gagal menyimpan tugas."));
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (item: ChecklistItem) => {
    setBusyId(item.id);
    // Optimistis: centang langsung berubah, dikembalikan bila gagal
    setData((prev) => prev?.map((i) => (i.id === item.id ? { ...i, completed: !i.completed } : i)) ?? prev);
    try {
      await adminMutate(`/admin/checklist/${item.id}`, "PATCH", token, onUnauthorized, { completed: !item.completed });
      onChanged?.();
    } catch (err) {
      setData((prev) => prev?.map((i) => (i.id === item.id ? { ...i, completed: item.completed } : i)) ?? prev);
      window.alert(errorMessage(err, "Gagal memperbarui status tugas."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ChecklistItem) => {
    if (!window.confirm(`Hapus tugas "${item.title}"?`)) return;
    setBusyId(item.id);
    try {
      await adminMutate<void>(`/admin/checklist/${item.id}`, "DELETE", token, onUnauthorized);
      setData((prev) => prev?.filter((i) => i.id !== item.id) ?? prev);
      onChanged?.();
    } catch (err) {
      window.alert(errorMessage(err, "Gagal menghapus tugas."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Checklist"
        description={`${completedCount} dari ${items.length} tugas persiapan selesai`}
        action={
          <PrimaryButton onClick={() => openModal(null)}>
            <Plus size={15} /> Tambah Tugas
          </PrimaryButton>
        }
      />

      {/* Progres keseluruhan */}
      <div className="rounded-2xl bg-moss p-5 text-ivory-light">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="font-sans text-[10px] uppercase tracking-[0.2em] opacity-70">Progres Keseluruhan</p>
            <p className="mt-2 font-display text-[28px] leading-none">
              {completedCount}
              <span className="font-serif text-lg italic opacity-70"> / {items.length} tugas</span>
            </p>
          </div>
          <p className="font-display text-3xl leading-none">{progress}%</p>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-ivory-light/20">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 1.1, ease: OUT }}
            className="h-full rounded-full bg-ivory-light"
          />
        </div>
      </div>

      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: `Semua · ${items.length}` },
          { value: "pending", label: `Belum · ${items.length - completedCount}` },
          { value: "completed", label: `Selesai · ${completedCount}` },
        ]}
      />

      {error ? (
        <Panel>
          <p className="px-5 py-12 text-center font-sans text-sm text-red-600">{error}</p>
        </Panel>
      ) : loading && !data ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-32 rounded-2xl" />
          ))}
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <Panel>
          <EmptyState
            text={
              filter === "completed" ? "Belum ada tugas yang selesai" : filter === "pending" ? "Semua tugas sudah selesai 🎉" : "Belum ada tugas"
            }
          />
        </Panel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {Object.entries(grouped).map(([cat, catItems], gi) => {
            const done = catItems.filter((i) => i.completed).length;
            return (
              <motion.div
                key={cat}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: OUT, delay: gi * 0.05 }}
                className="self-start"
              >
                <Panel className="overflow-hidden">
                  <div className="flex items-center justify-between gap-3 border-b border-olive/10 bg-paper/60 px-5 py-3">
                    <p className="font-display text-lg text-olive">{categoryLabel(cat)}</p>
                    <span className="font-sans text-[11px] text-olive/50">
                      {done}/{catItems.length} selesai
                    </span>
                  </div>
                  <ul className="divide-y divide-olive/[0.07]">
                    <AnimatePresence initial={false}>
                      {catItems.map((item) => {
                        const overdue = !item.completed && item.dueDate && parseDate(item.dueDate) < today;
                        return (
                          <motion.li
                            key={item.id}
                            layout
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, height: 0 }}
                            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-paper/60 sm:px-5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleComplete(item)}
                              disabled={busyId === item.id}
                              role="checkbox"
                              aria-checked={item.completed}
                              aria-label={item.completed ? `Tandai "${item.title}" belum selesai` : `Tandai "${item.title}" selesai`}
                              className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 transition ${
                                item.completed ? "border-moss bg-moss text-ivory-light" : "border-olive/25 bg-white hover:border-moss"
                              }`}
                            >
                              {item.completed && <Check size={13} strokeWidth={3} />}
                            </button>

                            <div className="min-w-0 flex-1">
                              <p
                                className={`font-sans text-sm ${item.completed ? "text-olive/40 line-through" : "text-olive"}`}
                              >
                                {item.title}
                              </p>
                              {item.dueDate && (
                                <p className={`font-sans text-[11px] ${overdue ? "text-blossom-dark" : "text-olive/45"}`}>
                                  {overdue ? "Lewat tenggat · " : ""}
                                  {dateFormat.format(parseDate(item.dueDate))}
                                </p>
                              )}
                            </div>

                            <Badge tone={PRIORITY_TONE[item.priority]}>{PRIORITY_LABEL[item.priority]}</Badge>
                            <div className="flex shrink-0">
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
                                disabled={busyId === item.id}
                                aria-label={`Hapus ${item.title}`}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-olive/40 transition hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                </Panel>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {editing !== undefined && (
          <ItemModal item={editing} saving={saving} error={formError} onClose={() => setEditing(undefined)} onSubmit={handleSubmit} />
        )}
      </AnimatePresence>
    </div>
  );
}
