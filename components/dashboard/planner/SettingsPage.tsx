"use client";

import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Check, KeyRound, Loader2, Plus, Save, Trash2, UserRound } from "lucide-react";
import type { DashboardSummary } from "../types";
import { adminMutate, errorMessage, useAdminData } from "../useAdminData";
import {
  Avatar,
  Field,
  FormError,
  inputClass,
  Modal,
  ModalActions,
  PageHeader,
  Panel,
  PrimaryButton,
  type SectionProps,
} from "../ui";

/** Profil pernikahan dari GET /admin/wedding-profile. */
export interface WeddingProfile {
  brideName: string;
  groomName: string;
  weddingDate: string | null;
  venue: string | null;
  totalBudget: number;
  theme: string | null;
  notes: string | null;
}

interface AdminAccount {
  id: string;
  email: string;
  name: string;
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-b border-olive/10 px-5 py-4 sm:px-6">
      <h2 className="font-display text-xl text-olive">{title}</h2>
      <p className="font-serif text-[15px] italic text-olive/55">{description}</p>
    </div>
  );
}

// ---------- Detail pernikahan ----------

interface ProfileForm {
  brideName: string;
  groomName: string;
  weddingDate: string;
  venue: string;
  totalBudget: string;
  theme: string;
  notes: string;
}

function toForm(p: WeddingProfile): ProfileForm {
  return {
    brideName: p.brideName,
    groomName: p.groomName,
    weddingDate: p.weddingDate ?? "",
    venue: p.venue ?? "",
    totalBudget: p.totalBudget ? String(p.totalBudget) : "",
    theme: p.theme ?? "",
    notes: p.notes ?? "",
  };
}

function ProfileSection({ token, onUnauthorized, onChanged }: SectionProps) {
  const { data, setData, loading, error } = useAdminData<WeddingProfile>("/admin/wedding-profile", token, onUnauthorized);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);

  const set = (key: keyof ProfileForm, value: string) => setForm((f) => (f ? { ...f, [key]: value } : f));

  // Total anggaran ditampilkan dengan pemisah ribuan, disimpan sebagai angka
  const budgetNumber = Number((form?.totalBudget ?? "").replace(/\D/g, ""));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSaveError("");
    try {
      const updated = await adminMutate<WeddingProfile>("/admin/wedding-profile", "PATCH", token, onUnauthorized, {
        brideName: form.brideName.trim(),
        groomName: form.groomName.trim(),
        weddingDate: form.weddingDate || null,
        venue: form.venue.trim() || null,
        totalBudget: budgetNumber,
        theme: form.theme.trim() || null,
        notes: form.notes.trim() || null,
      });
      setData(updated);
      onChanged?.();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setSaveError(errorMessage(err, "Gagal menyimpan perubahan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel className="overflow-hidden">
      <SectionTitle title="Detail Pernikahan" description="Dipakai di ringkasan, anggaran, dan hitung mundur" />
      {error ? (
        <p className="px-6 py-10 text-center font-sans text-sm text-red-600">{error}</p>
      ) : loading || !form ? (
        <div className="space-y-3 p-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-11 rounded-xl" />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama Pengantin Wanita" htmlFor="bride-name">
              <input id="bride-name" value={form.brideName} onChange={(e) => set("brideName", e.target.value)} maxLength={100} className={inputClass} />
            </Field>
            <Field label="Nama Pengantin Pria" htmlFor="groom-name">
              <input id="groom-name" value={form.groomName} onChange={(e) => set("groomName", e.target.value)} maxLength={100} className={inputClass} />
            </Field>
            <Field label="Tanggal Pernikahan" htmlFor="wedding-date">
              <input id="wedding-date" type="date" value={form.weddingDate} onChange={(e) => set("weddingDate", e.target.value)} className={inputClass} />
            </Field>
            <Field label="Total Anggaran" htmlFor="total-budget">
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-sans text-sm text-olive/45">Rp</span>
                <input
                  id="total-budget"
                  inputMode="numeric"
                  value={budgetNumber ? budgetNumber.toLocaleString("id-ID") : ""}
                  onChange={(e) => set("totalBudget", e.target.value)}
                  placeholder="0"
                  className={`${inputClass} pl-11`}
                />
              </div>
            </Field>
          </div>
          <Field label="Venue" htmlFor="venue">
            <input id="venue" value={form.venue} onChange={(e) => set("venue", e.target.value)} maxLength={200} placeholder="Nama tempat pernikahan" className={inputClass} />
          </Field>
          <Field label="Tema" htmlFor="theme">
            <input id="theme" value={form.theme} onChange={(e) => set("theme", e.target.value)} maxLength={100} placeholder="cth. Rustic, Garden, Elegant" className={inputClass} />
          </Field>
          <Field label="Catatan" htmlFor="profile-notes">
            <textarea
              id="profile-notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
              placeholder="Catatan tambahan…"
              className={`${inputClass} resize-none`}
            />
          </Field>

          <FormError message={saveError} />

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving || !form.brideName.trim() || !form.groomName.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 font-sans text-sm text-ivory-light transition hover:bg-olive-light disabled:opacity-50"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Simpan Perubahan
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1 font-sans text-xs text-olive/70">
                <Check size={14} strokeWidth={3} className="text-moss" /> Tersimpan
              </span>
            )}
          </div>
        </form>
      )}
    </Panel>
  );
}

// ---------- Akun pengelola ----------

function AccountsSection({ token, onUnauthorized, me }: SectionProps & { me: string | null }) {
  const { data, loading, error, reload } = useAdminData<AdminAccount[]>("/admin/accounts", token, onUnauthorized);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", email: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const close = () => {
    setAdding(false);
    setDraft({ name: "", email: "", password: "" });
    setFormError("");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await adminMutate("/admin/accounts", "POST", token, onUnauthorized, {
        name: draft.name.trim(),
        email: draft.email.trim(),
        password: draft.password,
      });
      close();
      reload();
    } catch (err) {
      setFormError(errorMessage(err, "Gagal menambah akun."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (account: AdminAccount) => {
    if (!window.confirm(`Hapus akun "${account.name}" (${account.email})? Akun ini tidak bisa masuk lagi.`)) return;
    try {
      await adminMutate<void>(`/admin/accounts/${account.id}`, "DELETE", token, onUnauthorized);
      reload();
    } catch (err) {
      window.alert(errorMessage(err, "Gagal menghapus akun."));
    }
  };

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-olive/10 px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-xl text-olive">Akun Pengelola</h2>
          <p className="font-serif text-[15px] italic text-olive/55">Buatkan akun untuk pasangan atau keluarga yang ikut mengatur</p>
        </div>
        <PrimaryButton onClick={() => setAdding(true)}>
          <Plus size={15} /> Tambah Akun
        </PrimaryButton>
      </div>

      {error ? (
        <p className="px-6 py-8 text-center font-sans text-sm text-red-600">{error}</p>
      ) : loading && !data ? (
        <div className="space-y-3 p-6">
          <div className="skeleton h-12 rounded-xl" />
        </div>
      ) : (
        <ul className="divide-y divide-olive/[0.07]">
          {(data ?? []).map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
              <Avatar name={a.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-sans text-sm font-medium text-olive">
                  {a.name}
                  {a.id === me && <span className="ml-2 rounded-full bg-moss/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em]">Anda</span>}
                </p>
                <p className="truncate font-sans text-xs text-olive/50">{a.email}</p>
              </div>
              {a.id !== me && (
                <button
                  type="button"
                  onClick={() => handleDelete(a)}
                  aria-label={`Hapus akun ${a.name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-olive/40 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <AnimatePresence>
        {adding && (
          <Modal
            title="Tambah Akun"
            onClose={close}
            footer={
              <ModalActions
                form="account-form"
                onCancel={close}
                saving={saving}
                submitLabel="Tambah Akun"
                disabled={!draft.name.trim() || !draft.email.trim() || draft.password.length < 8}
              />
            }
          >
            <form id="account-form" onSubmit={handleCreate} className="space-y-4">
              <Field label="Nama" htmlFor="acc-name">
                <input id="acc-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={100} placeholder="cth. Atikah" className={inputClass} />
              </Field>
              <Field label="Email" htmlFor="acc-email">
                <input id="acc-email" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="nama@email.com" className={inputClass} />
              </Field>
              <Field label="Password" htmlFor="acc-password" hint="Minimal 8 karakter. Bagikan ke pemilik akun secara langsung.">
                <input
                  id="acc-password"
                  type="password"
                  autoComplete="new-password"
                  value={draft.password}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <FormError message={formError} />
            </form>
          </Modal>
        )}
      </AnimatePresence>
    </Panel>
  );
}

// ---------- Ganti password ----------

function PasswordSection({ token, onUnauthorized }: SectionProps) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const mismatch = !!form.confirm && form.next !== form.confirm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mismatch) return;
    setSaving(true);
    setError("");
    try {
      await adminMutate<void>("/admin/accounts/me/password", "PATCH", token, onUnauthorized, {
        currentPassword: form.current,
        newPassword: form.next,
      });
      setForm({ current: "", next: "", confirm: "" });
      setDone(true);
      setTimeout(() => setDone(false), 3000);
    } catch (err) {
      setError(errorMessage(err, "Gagal mengganti password."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel className="overflow-hidden">
      <SectionTitle title="Ganti Password" description="Untuk akun yang sedang Anda pakai" />
      <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
        <Field label="Password Saat Ini" htmlFor="pw-current">
          <input id="pw-current" type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password Baru" htmlFor="pw-new" hint="Minimal 8 karakter">
            <input id="pw-new" type="password" autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Ulangi Password Baru" htmlFor="pw-confirm" hint={mismatch ? "Password tidak sama" : undefined}>
            <input id="pw-confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} className={inputClass} />
          </Field>
        </div>
        <FormError message={error} />
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving || !form.current || form.next.length < 8 || form.next !== form.confirm}
            className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 font-sans text-sm text-ivory-light transition hover:bg-olive-light disabled:opacity-50"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />}
            Ganti Password
          </button>
          {done && (
            <span className="inline-flex items-center gap-1 font-sans text-xs text-olive/70">
              <Check size={14} strokeWidth={3} className="text-moss" /> Password diganti
            </span>
          )}
        </div>
      </form>
    </Panel>
  );
}

// ---------- Halaman ----------

export function SettingsPage(props: SectionProps & { summary: DashboardSummary | null; adminId?: string | null }) {
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Pengaturan" description="Detail pernikahan dan akun yang bisa masuk ke planner" />
      <ProfileSection {...props} />
      <AccountsSection {...props} me={props.adminId ?? null} />
      <PasswordSection {...props} />
      <p className="flex items-center gap-1.5 px-1 font-sans text-[11px] text-olive/40">
        <UserRound size={12} /> Setiap akun pengelola bisa melihat dan mengubah semua data planner.
      </p>
    </div>
  );
}
