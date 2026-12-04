"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowRight, CalendarDays, Check, Quote } from "lucide-react";
import { ApiError, apiFetch, apiFetchPage } from "@/lib/api";
import { formatDateTime, formatRupiah } from "./format";
import type { DashboardSummary, Rsvp, Wish } from "./types";
import { AttendBadge, Avatar, EmptyState, Panel, PersonCell, type SectionProps } from "./ui";
import { countdownLabel, weddingLabel } from "./wedding";

const OUT = [0.19, 1, 0.22, 1] as const;

export type SectionId =
  | "overview"
  // Undangan
  | "guests"
  | "rsvp"
  | "wishes"
  | "transfer"
  | "gift"
  // Persiapan (wedding planner)
  | "checklist"
  | "budget"
  | "vendors"
  | "timeline"
  | "notes"
  | "moodboard"
  | "settings";

function fadeUp(delay: number) {
  return {
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, ease: OUT, delay },
  };
}

function Welcome() {
  const [countdown, setCountdown] = useState("");
  useEffect(() => setCountdown(countdownLabel(new Date())), []);

  return (
    <motion.section
      {...fadeUp(0)}
      className="relative overflow-hidden rounded-3xl bg-moss px-6 py-7 text-ivory-light sm:px-9 sm:py-9"
    >
      <Image
        src="/images/bg/bg-hills-2.webp"
        alt=""
        aria-hidden
        fill
        priority
        sizes="(max-width: 1280px) 100vw, 1000px"
        className="pointer-events-none object-cover object-bottom opacity-60"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-moss via-moss/75 to-transparent" />
      <motion.div
        initial={{ opacity: 0, x: 30, rotate: 8 }}
        animate={{ opacity: 1, x: 0, rotate: 0 }}
        transition={{ duration: 1.6, ease: OUT, delay: 0.2 }}
        className="pointer-events-none absolute -right-8 top-2 w-[130px] sm:right-8 sm:top-4 sm:w-[190px]"
      >
        <Image src="/images/event/lily-pink.png" alt="" aria-hidden width={391} height={406} className="h-auto w-full drop-shadow-lg" />
      </motion.div>

      <div className="relative max-w-md">
        <p className="font-sans text-[10px] uppercase tracking-[0.3em] text-ivory/70">Selamat datang kembali</p>
        <h2 className="mt-2 font-script text-[44px] leading-[1.1] sm:text-6xl">Ari &amp; Atikah</h2>
        <p className="mt-1 font-serif text-lg italic text-ivory/85">{weddingLabel}</p>
        {countdown && (
          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-ivory-light px-3.5 py-1.5 font-sans text-[11px] font-medium text-olive">
            <span className="h-1.5 w-1.5 rounded-full bg-blossom" />
            {countdown}
          </span>
        )}
      </div>
    </motion.section>
  );
}

function Kpi({
  label,
  value,
  detail,
  className,
  delay,
  children,
}: {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  className: string;
  delay: number;
  children?: React.ReactNode;
}) {
  return (
    <motion.div {...fadeUp(delay)} className={`relative overflow-hidden rounded-2xl p-5 ${className}`}>
      <p className="font-sans text-[10px] uppercase tracking-[0.2em] opacity-60">{label}</p>
      <p className="mt-2 break-words font-display text-[26px] leading-tight">{value}</p>
      {detail && <p className="mt-1 font-sans text-[11px] opacity-70">{detail}</p>}
      {children}
    </motion.div>
  );
}

function ProgressBar({ pct, track, fill }: { pct: number; track: string; fill: string }) {
  return (
    <div className={`mt-3 h-1.5 overflow-hidden rounded-full ${track}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 1.3, ease: OUT, delay: 0.4 }}
        className={`h-full rounded-full ${fill}`}
      />
    </div>
  );
}

function PanelHeader({ title, onMore }: { title: string; onMore: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-olive/10 px-5 py-3.5">
      <h3 className="font-display text-lg text-olive">{title}</h3>
      <button
        type="button"
        onClick={onMore}
        className="inline-flex items-center gap-1 font-sans text-xs text-olive/55 transition hover:text-olive"
      >
        Lihat semua <ArrowRight size={13} />
      </button>
    </div>
  );
}

// ---------- Persiapan (wedding planner) ----------

interface ChecklistItem {
  id: string;
  title: string;
  dueDate: string | null;
  completed: boolean;
  priority: "low" | "medium" | "high";
}
interface BudgetCategory {
  id: string;
  name: string;
  allocated: number;
  color: string;
}
interface BudgetItem {
  categoryId: string;
  estimatedCost: number;
  actualCost: number | null;
  status: "pending" | "paid" | "cancelled";
}
interface PlannerData {
  totalBudget: number;
  checklist: ChecklistItem[];
  categories: BudgetCategory[];
  items: BudgetItem[];
}

const dueFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** Tugas belum selesai, tenggat terdekat dulu (yang tanpa tenggat di akhir). */
function upcomingTasks(list: ChecklistItem[], n: number) {
  return list
    .filter((c) => !c.completed)
    .sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, n);
}

function isOverdue(due: string | null) {
  if (!due) return false;
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return due < todayIso;
}

function PlannerSection({ data, onNavigate }: { data: PlannerData | null; onNavigate: (s: SectionId) => void }) {
  if (!data) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="skeleton h-32 rounded-2xl" />
        ))}
      </div>
    );
  }

  // Terpakai = biaya aktual item yang sudah lunas (sama seperti planner lama)
  const spent = data.items.filter((i) => i.status === "paid").reduce((sum, i) => sum + (i.actualCost ?? 0), 0);
  const spentPct = data.totalBudget ? Math.min(100, Math.round((spent / data.totalBudget) * 100)) : 0;
  const done = data.checklist.filter((c) => c.completed).length;
  const donePct = data.checklist.length ? Math.round((done / data.checklist.length) * 100) : 0;
  const tasks = upcomingTasks(data.checklist, 5);
  const allocated = data.categories.filter((c) => c.allocated > 0);
  const maxAllocated = Math.max(1, ...allocated.map((c) => c.allocated));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Kpi
          label="Anggaran Terpakai"
          value={formatRupiah(spent)}
          detail={
            data.totalBudget
              ? `dari ${formatRupiah(data.totalBudget)} · sisa ${formatRupiah(Math.max(0, data.totalBudget - spent))}`
              : "Total anggaran belum diatur"
          }
          className="border border-olive/10 bg-ivory-light text-olive"
          delay={0.3}
        >
          <ProgressBar pct={spentPct} track="bg-olive/10" fill={spentPct >= 90 ? "bg-blossom" : "bg-moss"} />
        </Kpi>
        <Kpi
          label="Checklist Persiapan"
          value={`${done} / ${data.checklist.length}`}
          detail={`${donePct}% tugas selesai`}
          className="bg-sage-light/50 text-olive"
          delay={0.35}
        >
          <ProgressBar pct={donePct} track="bg-ivory-light/70" fill="bg-olive" />
        </Kpi>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <motion.div {...fadeUp(0.4)} className="lg:col-span-3">
          <Panel className="h-full overflow-hidden">
            <PanelHeader title="Tugas Terdekat" onMore={() => onNavigate("checklist")} />
            {tasks.length === 0 ? (
              <EmptyState text={data.checklist.length ? "Semua tugas sudah selesai" : "Belum ada tugas"} />
            ) : (
              <ul className="divide-y divide-olive/[0.07]">
                {tasks.map((t) => {
                  const overdue = isOverdue(t.dueDate);
                  const meta = (
                    <>
                      {t.priority === "high" && (
                        <span className="shrink-0 rounded-full bg-petal px-2 py-0.5 font-sans text-[10px] font-medium uppercase tracking-[0.08em] text-blossom-dark">
                          Penting
                        </span>
                      )}
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 font-sans text-[11px] ${
                          overdue ? "text-blossom-dark" : "text-olive/45"
                        }`}
                      >
                        <CalendarDays size={12} />
                        {t.dueDate ? dueFormat.format(new Date(`${t.dueDate}T00:00:00`)) : "Tanpa tenggat"}
                      </span>
                    </>
                  );
                  return (
                    <li key={t.id} className="flex items-start gap-3 px-5 py-3 sm:items-center">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-olive/25 sm:mt-0">
                        {t.completed && <Check size={11} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-sans text-sm text-olive">{t.title}</p>
                        {/* HP: penanda & tenggat di bawah judul */}
                        <div className="mt-1 flex flex-wrap items-center gap-2 sm:hidden">{meta}</div>
                      </div>
                      <div className="hidden shrink-0 items-center gap-2 sm:flex">{meta}</div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </motion.div>

        <motion.div {...fadeUp(0.45)} className="lg:col-span-2">
          <Panel className="h-full overflow-hidden">
            <PanelHeader title="Alokasi Anggaran" onMore={() => onNavigate("budget")} />
            {allocated.length === 0 ? (
              <EmptyState text="Alokasi per kategori belum diisi" />
            ) : (
              <ul className="space-y-3.5 px-5 py-4">
                {allocated.map((c) => (
                  <li key={c.id}>
                    <div className="flex items-center justify-between gap-3 font-sans text-xs">
                      <span className="flex min-w-0 items-center gap-2 text-olive">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="shrink-0 text-olive/60">{formatRupiah(c.allocated)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-olive/[0.07]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(c.allocated / maxAllocated) * 100}%` }}
                        transition={{ duration: 1.1, ease: OUT, delay: 0.5 }}
                        className="h-full rounded-full"
                        style={{ background: c.color }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </motion.div>
      </div>
    </div>
  );
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return <p className="px-1 pt-2 font-sans text-[10px] uppercase tracking-[0.3em] text-olive/45">{children}</p>;
}

export function Overview({
  token,
  onUnauthorized,
  summary,
  onNavigate,
}: SectionProps & { summary: DashboardSummary | null; onNavigate: (s: SectionId) => void }) {
  const [rsvps, setRsvps] = useState<Rsvp[] | null>(null);
  const [wishes, setWishes] = useState<Wish[] | null>(null);
  const [planner, setPlanner] = useState<PlannerData | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ totalBudget: number }>("/admin/wedding-profile", { token }),
      apiFetch<ChecklistItem[]>("/admin/checklist", { token }),
      apiFetch<BudgetCategory[]>("/admin/budget/categories", { token }),
      apiFetch<BudgetItem[]>("/admin/budget/items", { token }),
    ])
      .then(([profile, checklist, categories, items]) =>
        setPlanner({ totalBudget: profile.totalBudget, checklist, categories, items }),
      )
      .catch((err) => {
        if (err instanceof ApiError && err.isUnauthorized) onUnauthorized();
        setPlanner({ totalBudget: 0, checklist: [], categories: [], items: [] });
      });
  }, [token, onUnauthorized]);

  useEffect(() => {
    Promise.all([
      apiFetchPage<Rsvp>("/admin/rsvps?limit=5", { token }),
      apiFetchPage<Wish>("/wishes?limit=3", { token }),
    ])
      .then(([r, w]) => {
        setRsvps(r.data);
        setWishes(w.data);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isUnauthorized) onUnauthorized();
        setRsvps([]);
        setWishes([]);
      });
  }, [token, onUnauthorized]);

  const g = summary?.guests;
  const r = summary?.rsvp;
  const sentPct = g?.total ? Math.round((g.sent / g.total) * 100) : 0;
  const attendPct = r?.totalResponses ? Math.round((r.attending / r.totalResponses) * 100) : 0;

  return (
    <div className="space-y-5">
      <Welcome />

      <GroupTitle>Undangan</GroupTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Undangan Terkirim"
          value={g ? `${g.sent} / ${g.total}` : "–"}
          detail={`${g?.pending ?? 0} tamu belum RSVP`}
          className="bg-olive text-ivory-light"
          delay={0.1}
        >
          <ProgressBar pct={sentPct} track="bg-ivory-light/20" fill="bg-ivory-light" />
        </Kpi>
        <Kpi
          label="Tamu Datang"
          value={r ? `${r.totalGuests} orang` : "–"}
          detail={`${r?.attending ?? 0} hadir · ${r?.notAttending ?? 0} tidak hadir`}
          className="border border-olive/10 bg-ivory-light text-olive"
          delay={0.15}
        >
          <ProgressBar pct={attendPct} track="bg-blossom-light/60" fill="bg-moss" />
        </Kpi>
        <Kpi
          label="Amplop Digital"
          value={summary ? formatRupiah(summary.transfer.totalAmount) : "–"}
          detail={`${summary?.transfer.count ?? 0} konfirmasi transfer`}
          className="col-span-2 bg-petal text-olive sm:col-span-1"
          delay={0.2}
        />
        <Kpi
          label="Ucapan & Kado"
          value={summary ? `${summary.wishes} · ${summary.gifts}` : "–"}
          detail="ucapan · kado dikirim"
          className="col-span-2 bg-moss text-ivory-light sm:col-span-1"
          delay={0.25}
        />
      </div>

      <GroupTitle>Persiapan</GroupTitle>
      <PlannerSection data={planner} onNavigate={onNavigate} />

      <GroupTitle>Kabar dari Tamu</GroupTitle>
      <div className="grid gap-5 lg:grid-cols-5">
        <motion.div {...fadeUp(0.5)} className="lg:col-span-3">
          <Panel className="h-full overflow-hidden">
            <PanelHeader title="Konfirmasi Terbaru" onMore={() => onNavigate("rsvp")} />
            {rsvps === null ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-10 rounded-xl" />
                ))}
              </div>
            ) : rsvps.length === 0 ? (
              <EmptyState text="Belum ada konfirmasi" />
            ) : (
              <ul className="divide-y divide-olive/[0.07]">
                {rsvps.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <PersonCell
                      name={x.name}
                      sub={formatDateTime(x.createdAt)}
                      badge={<Avatar name={x.name} size="sm" />}
                    />
                    <div className="flex shrink-0 items-center gap-2">
                      {x.attending && <span className="font-sans text-xs text-olive/60">{x.guests} org</span>}
                      <AttendBadge attending={x.attending} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </motion.div>

        <motion.div {...fadeUp(0.55)} className="lg:col-span-2">
          <Panel className="h-full overflow-hidden">
            <PanelHeader title="Ucapan Terbaru" onMore={() => onNavigate("wishes")} />
            {wishes === null ? (
              <div className="space-y-3 p-5">
                {[0, 1].map((i) => (
                  <div key={i} className="skeleton h-16 rounded-xl" />
                ))}
              </div>
            ) : wishes.length === 0 ? (
              <EmptyState text="Belum ada ucapan" />
            ) : (
              <ul className="divide-y divide-olive/[0.07]">
                {wishes.map((w) => (
                  <li key={w.id} className="px-5 py-4">
                    <div className="flex gap-2">
                      <Quote size={16} className="mt-0.5 shrink-0 rotate-180 text-blossom/50" />
                      <p className="line-clamp-3 font-serif text-base italic leading-snug text-olive/80">{w.message}</p>
                    </div>
                    <p className="mt-1.5 pl-6 font-sans text-xs text-olive/50">— {w.name}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </motion.div>
      </div>
    </div>
  );
}
