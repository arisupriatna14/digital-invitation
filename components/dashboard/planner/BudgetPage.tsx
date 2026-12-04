"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronDown, Pencil, Plus, Trash2, Wallet } from "lucide-react";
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
  SearchInput,
  Segmented,
  SelectFilter,
  inputClass,
  useDebounced,
  type BadgeTone,
  type SectionProps,
} from "../ui";
import { adminMutate, errorMessage, useAdminData } from "../useAdminData";
import { formatRupiah } from "../format";
import { BudgetCharts, type CategoryStat } from "./budget/BudgetCharts";
import {
  MoneyInput,
  PillChoice,
  ProgressBar,
  deleteButtonClass,
  iconButtonClass,
  parseRupiah,
} from "./budget/shared";

const OUT = [0.19, 1, 0.22, 1] as const;

// ---------- Tipe data (endpoint /admin/budget & /admin/wedding-profile) ----------

type ItemStatus = "pending" | "paid" | "cancelled";

interface BudgetCategory {
  id: string;
  name: string;
  allocated: number;
  color: string;
  createdAt: string;
}

interface BudgetItem {
  id: string;
  categoryId: string;
  description: string;
  /** Vendor tertaut dari halaman Vendor (null = tanpa vendor / nama bebas) */
  vendorId: string | null;
  vendorName: string | null;
  estimatedCost: number;
  actualCost: number | null;
  status: ItemStatus;
  dueDate: string | null;
  notes: string | null;
  createdAt: string;
}

interface WeddingProfile {
  totalBudget: number;
}

/** Ringkas dari GET /admin/vendors (untuk pilihan vendor di item). */
interface VendorOption {
  id: string;
  name: string;
  category: string;
  status: "searching" | "contacted" | "booked" | "cancelled";
  price: number;
  remaining: number;
}

const STATUS_LABEL: Record<ItemStatus, string> = { pending: "Belum Lunas", paid: "Lunas", cancelled: "Batal" };
const STATUS_TONE: Record<ItemStatus, BadgeTone> = { pending: "petal", paid: "moss", cancelled: "neutral" };

/** Warna kategori dari palet undangan. */
const CATEGORY_COLORS = ["#353A20", "#777956", "#87A878", "#B5CCA9", "#C9798A", "#A85E6E", "#F0B8C4", "#A19C7F"];

const dueFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const formatDue = (d: string) => dueFormat.format(new Date(`${d}T00:00:00`));

/** Biaya yang dihitung untuk item: aktual bila ada, selain itu estimasi. */
const itemCost = (i: BudgetItem) => i.actualCost ?? i.estimatedCost;

type PageProps = SectionProps & { summary: DashboardSummary | null };

// ---------- Modal kategori ----------

function CategoryModal({
  category,
  onClose,
  onSave,
}: {
  /** null = kategori baru */
  category: BudgetCategory | null;
  onClose: () => void;
  onSave: (body: { name: string; allocated: number; color: string }) => Promise<void>;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [allocated, setAllocated] = useState(category ? String(category.allocated || "") : "");
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({ name: name.trim(), allocated: parseRupiah(allocated), color });
    } catch (err) {
      setError(errorMessage(err, "Gagal menyimpan kategori."));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={category ? "Ubah Kategori" : "Tambah Kategori"}
      onClose={onClose}
      footer={<ModalActions form="budget-category-form" onCancel={onClose} saving={saving} disabled={!name.trim()} />}
    >
      <form id="budget-category-form" onSubmit={submit} className="space-y-4">
        <Field label="Nama Kategori" htmlFor="cat-name">
          <input
            id="cat-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder="cth. Katering, Dokumentasi"
            required
            className={inputClass}
          />
        </Field>
        <Field label="Anggaran Kategori" htmlFor="cat-allocated">
          <MoneyInput id="cat-allocated" value={allocated} onChange={setAllocated} />
        </Field>
        <Field label="Warna">
          <div className="flex flex-wrap gap-2.5">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Warna ${c}`}
                aria-pressed={color === c}
                className={`h-8 w-8 rounded-full transition ${
                  color === c ? "scale-110 ring-2 ring-olive/40 ring-offset-2 ring-offset-paper" : "hover:scale-105"
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

// ---------- Modal item ----------

/** Nilai pilihan "tanpa vendor" di dropdown vendor. */
const NO_VENDOR = "";

interface ItemDraft {
  categoryId: string;
  description: string;
  vendorId: string;
  vendorName: string;
  estimatedCost: string;
  actualCost: string;
  status: ItemStatus;
  dueDate: string;
  notes: string;
}

function ItemModal({
  item,
  categories,
  vendors,
  defaultCategoryId,
  onClose,
  onSave,
}: {
  /** null = item baru */
  item: BudgetItem | null;
  categories: BudgetCategory[];
  vendors: VendorOption[];
  defaultCategoryId: string;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [draft, setDraft] = useState<ItemDraft>({
    categoryId: item?.categoryId ?? defaultCategoryId,
    description: item?.description ?? "",
    vendorId: item?.vendorId ?? NO_VENDOR,
    // Nama bebas hanya dipakai bila item tidak tertaut ke vendor
    vendorName: item?.vendorId ? "" : (item?.vendorName ?? ""),
    estimatedCost: item ? String(item.estimatedCost || "") : "",
    actualCost: item?.actualCost != null ? String(item.actualCost) : "",
    status: item?.status ?? "pending",
    dueDate: item?.dueDate ?? "",
    notes: item?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof ItemDraft>(k: K, v: ItemDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  // Vendor yang dipilih; vendor batal tetap muncul bila item lama sudah tertaut padanya
  const vendorChoices = vendors.filter((v) => v.status !== "cancelled" || v.id === draft.vendorId);
  const selectedVendor = vendors.find((v) => v.id === draft.vendorId);

  const chooseVendor = (id: string) =>
    setDraft((d) => {
      const vendor = vendors.find((v) => v.id === id);
      // Estimasi kosong → isi otomatis dengan sisa pembayaran vendor
      const estimatedCost = !d.estimatedCost && vendor?.remaining ? String(vendor.remaining) : d.estimatedCost;
      return { ...d, vendorId: id, estimatedCost };
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({
        categoryId: draft.categoryId,
        description: draft.description.trim(),
        vendorId: draft.vendorId || null,
        vendorName: draft.vendorId ? undefined : draft.vendorName.trim() || null,
        estimatedCost: parseRupiah(draft.estimatedCost),
        actualCost: draft.actualCost ? parseRupiah(draft.actualCost) : null,
        status: draft.status,
        dueDate: draft.dueDate || null,
        notes: draft.notes.trim() || null,
      });
    } catch (err) {
      setError(errorMessage(err, "Gagal menyimpan item."));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={item ? "Ubah Item" : "Tambah Item Anggaran"}
      onClose={onClose}
      footer={
        <ModalActions
          form="budget-item-form"
          onCancel={onClose}
          saving={saving}
          disabled={!draft.description.trim() || !draft.categoryId}
        />
      }
    >
      <form id="budget-item-form" onSubmit={submit} className="space-y-4">
        <Field label="Deskripsi" htmlFor="item-desc">
          <input
            id="item-desc"
            value={draft.description}
            onChange={(e) => set("description", e.target.value)}
            maxLength={200}
            placeholder="cth. DP Katering"
            required
            className={inputClass}
          />
        </Field>
        <Field label="Kategori" htmlFor="item-cat">
          <select
            id="item-cat"
            value={draft.categoryId}
            onChange={(e) => set("categoryId", e.target.value)}
            className={`${inputClass} appearance-none`}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Vendor"
          htmlFor="item-vendor"
          hint={
            selectedVendor
              ? `Item Lunas dihitung sebagai pembayaran ke ${selectedVendor.name} (sisa ${formatRupiah(selectedVendor.remaining)}).`
              : "Pilih dari daftar Vendor agar pembayarannya tercatat di sana."
          }
        >
          <select
            id="item-vendor"
            value={draft.vendorId}
            onChange={(e) => chooseVendor(e.target.value)}
            className={`${inputClass} appearance-none`}
          >
            <option value={NO_VENDOR}>Tanpa vendor / lainnya</option>
            {vendorChoices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.status === "cancelled" ? " (batal)" : ""}
              </option>
            ))}
          </select>
        </Field>
        {!draft.vendorId && (
          <Field label="Penerima" htmlFor="item-vendor-name">
            <input
              id="item-vendor-name"
              value={draft.vendorName}
              onChange={(e) => set("vendorName", e.target.value)}
              maxLength={150}
              placeholder="Opsional, cth. KUA, keluarga"
              className={inputClass}
            />
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Estimasi" htmlFor="item-est">
            <MoneyInput id="item-est" value={draft.estimatedCost} onChange={(v) => set("estimatedCost", v)} />
          </Field>
          <Field label="Aktual" htmlFor="item-act" hint="Kosong + Lunas = dianggap sebesar estimasi">
            <MoneyInput id="item-act" value={draft.actualCost} onChange={(v) => set("actualCost", v)} placeholder="–" />
          </Field>
        </div>
        <Field label="Status">
          <PillChoice
            value={draft.status}
            onChange={(v) => set("status", v)}
            options={[
              { value: "pending", label: STATUS_LABEL.pending },
              { value: "paid", label: STATUS_LABEL.paid },
              { value: "cancelled", label: STATUS_LABEL.cancelled },
            ]}
          />
        </Field>
        <Field label="Jatuh Tempo" htmlFor="item-due">
          <input
            id="item-due"
            type="date"
            value={draft.dueDate}
            onChange={(e) => set("dueDate", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Catatan" htmlFor="item-notes">
          <textarea
            id="item-notes"
            value={draft.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            maxLength={5000}
            placeholder="Catatan pembayaran, termin, dll."
            className={`${inputClass} resize-none`}
          />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

// ---------- Modal total anggaran ----------

function TotalBudgetModal({
  current,
  onClose,
  onSave,
}: {
  current: number;
  onClose: () => void;
  onSave: (total: number) => Promise<void>;
}) {
  const [value, setValue] = useState(current ? String(current) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(parseRupiah(value));
    } catch (err) {
      setError(errorMessage(err, "Gagal menyimpan total anggaran."));
      setSaving(false);
    }
  };

  return (
    <Modal title="Ubah Total Anggaran" onClose={onClose} footer={<ModalActions form="total-budget-form" onCancel={onClose} saving={saving} />}>
      <form id="total-budget-form" onSubmit={submit} className="space-y-4">
        <Field label="Total Anggaran Pernikahan" htmlFor="total-budget" hint="Batas keseluruhan biaya pernikahan">
          <MoneyInput id="total-budget" value={value} onChange={setValue} />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

// ---------- Baris item ----------

function ItemActions({ onEdit, onDelete, label }: { onEdit: () => void; onDelete: () => void; label: string }) {
  return (
    <div className="flex shrink-0 gap-0.5">
      <button type="button" onClick={onEdit} aria-label={`Ubah ${label}`} className={iconButtonClass}>
        <Pencil size={14} />
      </button>
      <button type="button" onClick={onDelete} aria-label={`Hapus ${label}`} className={deleteButtonClass}>
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function DueText({ date }: { date: string | null }) {
  if (!date) return <span className="text-olive/30">–</span>;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap font-sans text-xs text-olive/60">
      <CalendarDays size={12} /> {formatDue(date)}
    </span>
  );
}

// ---------- Halaman ----------

type Tab = "categories" | "all";
type StatusFilter = "all" | ItemStatus;

export function BudgetPage({ token, onUnauthorized, onChanged, summary }: PageProps) {
  const categoriesQ = useAdminData<BudgetCategory[]>("/admin/budget/categories", token, onUnauthorized);
  const itemsQ = useAdminData<BudgetItem[]>("/admin/budget/items", token, onUnauthorized);
  const profileQ = useAdminData<WeddingProfile>("/admin/wedding-profile", token, onUnauthorized);
  const vendorsQ = useAdminData<VendorOption[]>("/admin/vendors", token, onUnauthorized);

  const [tab, setTab] = useState<Tab>("categories");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const q = useDebounced(search, 200);

  // undefined = modal tertutup, null = buat baru
  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null | undefined>(undefined);
  const [editingItem, setEditingItem] = useState<{ item: BudgetItem | null; categoryId: string } | undefined>(undefined);
  const [editingTotal, setEditingTotal] = useState(false);

  const categories = useMemo(() => categoriesQ.data ?? [], [categoriesQ.data]);
  const items = useMemo(() => itemsQ.data ?? [], [itemsQ.data]);
  const totalBudget = profileQ.data?.totalBudget ?? 0;

  const totalAllocated = categories.reduce((s, c) => s + c.allocated, 0);
  const paidItems = items.filter((i) => i.status === "paid");
  const totalSpent = paidItems.reduce((s, i) => s + (i.actualCost ?? 0), 0);
  const totalEstimated = items.filter((i) => i.status !== "cancelled").reduce((s, i) => s + i.estimatedCost, 0);
  const remaining = totalBudget - totalSpent;
  const usedPct = totalBudget ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const stats: CategoryStat[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
    allocated: c.allocated,
    spent: items.filter((i) => i.categoryId === c.id && i.status === "paid").reduce((s, i) => s + (i.actualCost ?? 0), 0),
  }));
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const filteredItems = items.filter((i) => {
    if (status !== "all" && i.status !== status) return false;
    if (categoryFilter !== "all" && i.categoryId !== categoryFilter) return false;
    if (q) {
      const needle = q.toLowerCase();
      return i.description.toLowerCase().includes(needle) || (i.vendorName ?? "").toLowerCase().includes(needle);
    }
    return true;
  });

  const afterChange = () => {
    categoriesQ.reload();
    itemsQ.reload();
    // Sisa pembayaran vendor berubah mengikuti item lunas
    vendorsQ.reload();
    onChanged?.();
  };

  // ----- Aksi -----

  const saveCategory = async (body: { name: string; allocated: number; color: string }) => {
    if (editingCategory) {
      await adminMutate(`/admin/budget/categories/${editingCategory.id}`, "PATCH", token, onUnauthorized, body);
    } else {
      await adminMutate("/admin/budget/categories", "POST", token, onUnauthorized, body);
    }
    setEditingCategory(undefined);
    afterChange();
  };

  const deleteCategory = async (cat: BudgetCategory) => {
    const count = items.filter((i) => i.categoryId === cat.id).length;
    const warning = count ? `\n\n${count} item di dalamnya juga akan ikut terhapus.` : "";
    if (!window.confirm(`Hapus kategori "${cat.name}"?${warning}`)) return;
    try {
      await adminMutate(`/admin/budget/categories/${cat.id}`, "DELETE", token, onUnauthorized);
      if (expanded === cat.id) setExpanded(null);
      afterChange();
    } catch (err) {
      window.alert(errorMessage(err, "Gagal menghapus kategori."));
    }
  };

  const saveItem = async (body: Record<string, unknown>) => {
    if (editingItem?.item) {
      await adminMutate(`/admin/budget/items/${editingItem.item.id}`, "PATCH", token, onUnauthorized, body);
    } else {
      await adminMutate("/admin/budget/items", "POST", token, onUnauthorized, body);
    }
    setEditingItem(undefined);
    afterChange();
  };

  const deleteItem = async (item: BudgetItem) => {
    if (!window.confirm(`Hapus item "${item.description}"?`)) return;
    try {
      await adminMutate(`/admin/budget/items/${item.id}`, "DELETE", token, onUnauthorized);
      afterChange();
    } catch (err) {
      window.alert(errorMessage(err, "Gagal menghapus item."));
    }
  };

  const saveTotal = async (total: number) => {
    const updated = await adminMutate<WeddingProfile>("/admin/wedding-profile", "PATCH", token, onUnauthorized, {
      totalBudget: total,
    });
    profileQ.setData(updated);
    setEditingTotal(false);
    onChanged?.();
  };

  const openNewItem = (categoryId?: string) => {
    if (!categories.length) {
      window.alert("Tambahkan kategori terlebih dahulu.");
      return;
    }
    setEditingItem({ item: null, categoryId: categoryId ?? (categoryFilter !== "all" ? categoryFilter : categories[0].id) });
  };

  // ----- Render -----

  const loading = categoriesQ.loading && !categoriesQ.data;
  const loadError = categoriesQ.error || itemsQ.error || profileQ.error;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Anggaran"
        description="Kelola anggaran pernikahan kalian"
        action={
          <PrimaryButton onClick={() => setEditingCategory(null)}>
            <Plus size={15} /> Tambah Kategori
          </PrimaryButton>
        }
      />

      {/* Ringkasan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setEditingTotal(true)}
          className="group col-span-2 rounded-2xl bg-olive p-4 text-left text-ivory-light transition hover:bg-olive-light sm:p-5 lg:col-span-1"
        >
          <p className="flex items-center justify-between font-sans text-[10px] uppercase tracking-[0.2em] opacity-60">
            Total Anggaran <Pencil size={12} className="opacity-60 transition group-hover:opacity-100" />
          </p>
          <p className="mt-2 break-words font-display text-2xl leading-none sm:text-[28px]">{formatRupiah(totalBudget)}</p>
          <div className="mt-3">
            <ProgressBar pct={usedPct} color="#FBF8F2" track="bg-ivory-light/20" />
          </div>
          <p className="mt-2 font-sans text-[11px] opacity-70">
            {totalBudget ? `${usedPct}% terpakai` : "Ketuk untuk mengisi total anggaran"}
          </p>
        </button>
        <div className="rounded-2xl border border-olive/10 bg-ivory-light p-4 text-olive sm:p-5">
          <p className="font-sans text-[10px] uppercase tracking-[0.2em] opacity-60">Dialokasikan</p>
          <p className="mt-2 font-display text-[17px] leading-tight sm:text-2xl">{formatRupiah(totalAllocated)}</p>
          <p className={`mt-2 font-sans text-[11px] ${totalBudget && totalAllocated > totalBudget ? "text-blossom-dark" : "opacity-70"}`}>
            {totalBudget && totalAllocated > totalBudget
              ? `Melebihi total ${formatRupiah(totalAllocated - totalBudget)}`
              : `${categories.length} kategori`}
          </p>
        </div>
        <div className="rounded-2xl bg-moss p-4 text-ivory-light sm:p-5">
          <p className="font-sans text-[10px] uppercase tracking-[0.2em] opacity-70">Terpakai</p>
          <p className="mt-2 font-display text-[17px] leading-tight sm:text-2xl">{formatRupiah(totalSpent)}</p>
          <p className="mt-2 font-sans text-[11px] opacity-75">Estimasi {formatRupiah(totalEstimated)}</p>
        </div>
        <div className="col-span-2 rounded-2xl bg-petal p-4 text-olive sm:p-5 lg:col-span-1">
          <p className="font-sans text-[10px] uppercase tracking-[0.2em] opacity-60">Sisa Anggaran</p>
          <p className={`mt-2 font-display text-[17px] leading-tight sm:text-2xl ${remaining < 0 ? "text-blossom-dark" : ""}`}>
            {formatRupiah(remaining)}
          </p>
          <p className="mt-2 font-sans text-[11px] opacity-70">
            Amplop digital masuk {formatRupiah(summary?.transfer.totalAmount ?? 0)}
          </p>
        </div>
      </div>

      {loadError ? (
        <Panel>
          <p className="px-5 py-12 text-center font-sans text-sm text-red-600">{loadError}</p>
        </Panel>
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <BudgetCharts stats={stats} totalAllocated={totalAllocated} />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: "categories", label: "Per Kategori" },
                { value: "all", label: `Semua Item (${items.length})` },
              ]}
            />
            <button
              type="button"
              onClick={() => openNewItem()}
              className="inline-flex items-center gap-1.5 rounded-full border border-olive/15 bg-white px-4 py-2 font-sans text-xs text-olive transition hover:border-moss"
            >
              <Plus size={14} /> Tambah Item
            </button>
          </div>

          {tab === "categories" ? (
            categories.length === 0 ? (
              <Panel>
                <EmptyState text="Belum ada kategori anggaran" />
              </Panel>
            ) : (
              <div className="space-y-3">
                {categories.map((cat, i) => {
                  const catItems = items.filter((it) => it.categoryId === cat.id);
                  const stat = stats[i];
                  const pct = cat.allocated ? Math.round((stat.spent / cat.allocated) * 100) : 0;
                  const isOpen = expanded === cat.id;
                  return (
                    <motion.div
                      key={cat.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: OUT, delay: i * 0.04 }}
                    >
                      <Panel className="overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
                          <button
                            type="button"
                            onClick={() => setExpanded(isOpen ? null : cat.id)}
                            aria-expanded={isOpen}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: cat.color }} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                                <p className="truncate font-sans text-sm font-medium text-olive">{cat.name}</p>
                                <p className={`font-sans text-xs ${pct > 100 ? "text-blossom-dark" : "text-olive/55"}`}>
                                  {formatRupiah(stat.spent)} / {formatRupiah(cat.allocated)}
                                </p>
                              </div>
                              <div className="mt-2">
                                <ProgressBar pct={pct} color={cat.color} delay={i * 0.05} />
                              </div>
                              <p className="mt-1.5 font-sans text-[11px] text-olive/45">
                                {catItems.length} item{cat.allocated ? ` · ${pct}% terpakai` : ""}
                              </p>
                            </div>
                            <ChevronDown
                              size={17}
                              className={`shrink-0 text-olive/40 transition-transform ${isOpen ? "rotate-180" : ""}`}
                            />
                          </button>
                          <div className="flex shrink-0 gap-0.5">
                            <button
                              type="button"
                              onClick={() => setEditingCategory(cat)}
                              aria-label={`Ubah kategori ${cat.name}`}
                              className={iconButtonClass}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCategory(cat)}
                              aria-label={`Hapus kategori ${cat.name}`}
                              className={deleteButtonClass}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: OUT }}
                              className="overflow-hidden border-t border-olive/10 bg-paper/50"
                            >
                              <div className="px-4 pb-4 pt-2 sm:px-5">
                                {catItems.length === 0 ? (
                                  <p className="py-4 text-center font-serif text-base italic text-olive/45">Belum ada item</p>
                                ) : (
                                  <ul className="divide-y divide-olive/[0.07]">
                                    {catItems.map((item) => (
                                      <li key={item.id} className="flex items-start gap-3 py-3">
                                        <div className="min-w-0 flex-1">
                                          <p className="font-sans text-sm text-olive">{item.description}</p>
                                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs text-olive/50">
                                            {item.vendorName && <span>{item.vendorName}</span>}
                                            {item.dueDate && <DueText date={item.dueDate} />}
                                          </div>
                                        </div>
                                        <div className="flex shrink-0 flex-col items-end gap-1">
                                          <span className="font-display text-sm text-olive">{formatRupiah(itemCost(item))}</span>
                                          <Badge tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                                        </div>
                                        <ItemActions
                                          label={item.description}
                                          onEdit={() => setEditingItem({ item, categoryId: item.categoryId })}
                                          onDelete={() => deleteItem(item)}
                                        />
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openNewItem(cat.id)}
                                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-moss/15 px-3.5 py-1.5 font-sans text-xs text-olive transition hover:bg-moss/25"
                                >
                                  <Plus size={13} /> Tambah Item
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </Panel>
                    </motion.div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 lg:flex-row">
                <SearchInput value={search} onChange={setSearch} placeholder="Cari deskripsi atau vendor…" />
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                  <Segmented
                    value={status}
                    onChange={setStatus}
                    options={[
                      { value: "all", label: "Semua" },
                      { value: "pending", label: STATUS_LABEL.pending },
                      { value: "paid", label: STATUS_LABEL.paid },
                      { value: "cancelled", label: STATUS_LABEL.cancelled },
                    ]}
                  />
                  <SelectFilter
                    label="Filter kategori"
                    value={categoryFilter}
                    onChange={setCategoryFilter}
                    options={[{ value: "all", label: "Semua kategori" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
                  />
                </div>
              </div>

              <Panel className="overflow-hidden">
                {filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center px-5 py-14 text-center">
                    <Wallet size={26} className="text-olive/30" />
                    <p className="mt-3 font-serif text-lg italic text-olive/50">
                      {items.length ? "Tidak ada item yang cocok" : "Belum ada item anggaran"}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Tabel (tablet & desktop) */}
                    <table className="hidden w-full md:table">
                      <thead>
                        <tr className="border-b border-olive/10 bg-paper/60">
                          {["Deskripsi", "Vendor", "Estimasi", "Aktual", "Jatuh Tempo", "Status", ""].map((h, i) => (
                            <th
                              key={h || i}
                              scope="col"
                              className={`px-4 py-3 font-sans text-[10px] font-medium uppercase tracking-[0.18em] text-olive/50 ${
                                h === "Estimasi" || h === "Aktual" ? "text-right" : "text-left"
                              }`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredItems.map((item) => {
                          const cat = categoryById.get(item.categoryId);
                          return (
                            <tr key={item.id} className="border-b border-olive/[0.06] last:border-b-0 hover:bg-paper/60">
                              <td className="px-4 py-3.5">
                                <p className="font-sans text-sm text-olive">{item.description}</p>
                                {cat && (
                                  <p className="mt-0.5 inline-flex items-center gap-1.5 font-sans text-[11px] text-olive/50">
                                    <span className="h-2 w-2 rounded-full" style={{ background: cat.color }} /> {cat.name}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-3.5 font-sans text-sm text-olive/65">{item.vendorName ?? "–"}</td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-right font-sans text-sm text-olive/80">
                                {formatRupiah(item.estimatedCost)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-right font-display text-sm text-olive">
                                {item.actualCost != null ? formatRupiah(item.actualCost) : <span className="text-olive/30">–</span>}
                              </td>
                              <td className="px-4 py-3.5">
                                <DueText date={item.dueDate} />
                              </td>
                              <td className="px-4 py-3.5">
                                <Badge tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                              </td>
                              <td className="px-3 py-3.5">
                                <ItemActions
                                  label={item.description}
                                  onEdit={() => setEditingItem({ item, categoryId: item.categoryId })}
                                  onDelete={() => deleteItem(item)}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    {/* Kartu (HP) */}
                    <ul className="divide-y divide-olive/[0.07] md:hidden">
                      {filteredItems.map((item) => {
                        const cat = categoryById.get(item.categoryId);
                        return (
                          <li key={item.id} className="px-4 py-4">
                            <div className="flex items-start gap-3">
                              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cat?.color }} />
                              <div className="min-w-0 flex-1">
                                <p className="font-sans text-sm font-medium text-olive">{item.description}</p>
                                <p className="font-sans text-xs text-olive/50">
                                  {[cat?.name, item.vendorName].filter(Boolean).join(" · ")}
                                </p>
                              </div>
                              <ItemActions
                                label={item.description}
                                onEdit={() => setEditingItem({ item, categoryId: item.categoryId })}
                                onDelete={() => deleteItem(item)}
                              />
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-5 font-sans text-xs text-olive/55">
                              <span>
                                Est. <span className="text-olive">{formatRupiah(item.estimatedCost)}</span>
                              </span>
                              <span>
                                Aktual{" "}
                                <span className="text-olive">{item.actualCost != null ? formatRupiah(item.actualCost) : "–"}</span>
                              </span>
                              <Badge tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                              {item.dueDate && <DueText date={item.dueDate} />}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </Panel>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {editingCategory !== undefined && (
          <CategoryModal
            key="category"
            category={editingCategory}
            onClose={() => setEditingCategory(undefined)}
            onSave={saveCategory}
          />
        )}
        {editingItem !== undefined && (
          <ItemModal
            key="item"
            item={editingItem.item}
            categories={categories}
            vendors={vendorsQ.data ?? []}
            defaultCategoryId={editingItem.categoryId}
            onClose={() => setEditingItem(undefined)}
            onSave={saveItem}
          />
        )}
        {editingTotal && (
          <TotalBudgetModal key="total" current={totalBudget} onClose={() => setEditingTotal(false)} onSave={saveTotal} />
        )}
      </AnimatePresence>
    </div>
  );
}
