"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarClock,
  ClipboardCheck,
  Gift,
  Heart,
  LayoutGrid,
  LogOut,
  Menu,
  Palette,
  PiggyBank,
  RefreshCw,
  Settings,
  StickyNote,
  Store,
  UserCheck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { ApiError, apiFetch, apiFetchPage } from "@/lib/api";
import { GuestPage } from "./GuestPage";
import { Overview, type SectionId } from "./Overview";
import { BudgetPage } from "./planner/BudgetPage";
import { ChecklistPage } from "./planner/ChecklistPage";
import { MoodboardPage } from "./planner/MoodboardPage";
import { NotesPage } from "./planner/NotesPage";
import { SettingsPage } from "./planner/SettingsPage";
import { TimelinePage } from "./planner/TimelinePage";
import { VendorsPage } from "./planner/VendorsPage";
import { GiftPage, RsvpPage, TransferPage, WishesPage } from "./sections";
import type {
  AdminProfile,
  DashboardSummary,
  GuestSummary,
  RsvpSummary,
  TransferSummary,
} from "./types";
import { countdownLabel } from "./wedding";

const OUT = [0.19, 1, 0.22, 1] as const;

interface NavItem {
  id: SectionId;
  label: string;
  icon: LucideIcon;
  count?: (s: DashboardSummary) => number;
}

interface NavGroup {
  /** Judul grup; kosong = tanpa judul (Ringkasan) */
  title?: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  { items: [{ id: "overview", label: "Ringkasan", icon: LayoutGrid }] },
  {
    title: "Undangan",
    items: [
      {
        id: "guests",
        label: "Daftar Tamu",
        icon: Users,
        count: (s) => s.guests.total,
      },
      {
        id: "rsvp",
        label: "Kehadiran",
        icon: UserCheck,
        count: (s) => s.rsvp.totalResponses,
      },
      {
        id: "wishes",
        label: "Ucapan & Doa",
        icon: Heart,
        count: (s) => s.wishes,
      },
      {
        id: "transfer",
        label: "Amplop Digital",
        icon: Wallet,
        count: (s) => s.transfer.count,
      },
      { id: "gift", label: "Kirim Kado", icon: Gift, count: (s) => s.gifts },
    ],
  },
  {
    title: "Persiapan",
    items: [
      { id: "checklist", label: "Checklist", icon: ClipboardCheck },
      { id: "budget", label: "Anggaran", icon: PiggyBank },
      { id: "vendors", label: "Vendor", icon: Store },
      { id: "timeline", label: "Rundown Hari H", icon: CalendarClock },
      { id: "notes", label: "Catatan", icon: StickyNote },
      { id: "moodboard", label: "Moodboard", icon: Palette },
    ],
  },
  { items: [{ id: "settings", label: "Pengaturan", icon: Settings }] },
];

const NAV = NAV_GROUPS.flatMap((g) => g.items);
const SECTION_IDS = NAV.map((n) => n.id);

/** Bagian aktif disimpan di hash URL (#guests) agar tetap sama saat halaman dimuat ulang. */
function sectionFromHash(): SectionId {
  const hash = window.location.hash.replace("#", "") as SectionId;
  return SECTION_IDS.includes(hash) ? hash : "overview";
}

// ---------- Sidebar ----------

function Sidebar({
  section,
  summary,
  admin,
  onSelect,
  onLogout,
}: {
  section: SectionId;
  summary: DashboardSummary | null;
  admin: AdminProfile | null;
  onSelect: (s: SectionId) => void;
  onLogout: () => void;
}) {
  const [countdown, setCountdown] = useState("");
  useEffect(() => setCountdown(countdownLabel(new Date())), []);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-olive text-ivory-light">
      {/* Perbukitan samar di dasar sidebar */}
      <Image
        src="/images/bg/bg-hills-2.webp"
        alt=""
        aria-hidden
        fill
        sizes="280px"
        className="pointer-events-none object-cover object-bottom opacity-[0.12]"
      />

      <div className="relative flex items-center gap-3 px-6 pb-6 pt-7">
        <Image
          src="/images/cover/wax-seal-pink.png"
          alt=""
          aria-hidden
          width={241}
          height={231}
          className="h-auto w-10"
        />
        <div>
          <p className="font-script text-[28px] leading-none">
            Ari &amp; Atikah
          </p>
          <p className="mt-1 font-sans text-[9px] uppercase tracking-[0.3em] text-ivory/55">
            Wedding Planner
          </p>
        </div>
      </div>

      <nav
        aria-label="Menu planner"
        className="no-scrollbar relative flex-1 space-y-5 overflow-y-auto px-3 pb-2"
      >
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.title ?? gi} className="space-y-0.5">
            {group.title && (
              <p className="px-3.5 pb-1.5 font-sans text-[9px] uppercase tracking-[0.3em] text-ivory/40">
                {group.title}
              </p>
            )}
            {group.items.map((item) => {
              const active = section === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-sans text-sm transition-colors ${
                    active
                      ? "text-ivory-light"
                      : "text-ivory/60 hover:bg-ivory-light/[0.06] hover:text-ivory-light"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 34,
                      }}
                      className="absolute inset-0 rounded-xl bg-moss"
                    />
                  )}
                  <Icon size={17} className="relative shrink-0" />
                  <span className="relative flex-1">{item.label}</span>
                  {item.count && summary && (
                    <span
                      className={`relative rounded-full px-2 py-px text-[10px] ${
                        active
                          ? "bg-ivory-light/20"
                          : "bg-ivory-light/10 text-ivory/70"
                      }`}
                    >
                      {item.count(summary)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="relative space-y-3 p-4">
        {countdown && (
          <div className="rounded-xl bg-ivory-light/[0.08] px-4 py-3">
            <p className="font-sans text-[9px] uppercase tracking-[0.25em] text-ivory/50">
              Hari bahagia
            </p>
            <p className="mt-0.5 font-serif text-base italic">{countdown}</p>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="min-w-0 truncate font-sans text-[11px] text-ivory/55">
            {admin?.email}
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-sans text-xs text-ivory/70 transition hover:bg-ivory-light/10 hover:text-ivory-light"
          >
            <LogOut size={13} /> Keluar
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Halaman ----------

export default function Dashboard({
  token,
  admin,
  onLogout,
}: {
  token: string;
  admin: AdminProfile | null;
  onLogout: () => void;
}) {
  const [section, setSection] = useState<SectionId>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setSection(sectionFromHash());
    const onHash = () => setSection(sectionFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const select = (id: SectionId) => {
    setSection(id);
    setMenuOpen(false);
    window.history.replaceState(
      null,
      "",
      id === "overview" ? window.location.pathname : `#${id}`,
    );
    window.scrollTo({ top: 0 });
  };

  const loadSummary = useCallback(async () => {
    setRefreshing(true);
    try {
      // Jumlah ucapan & kado diambil dari meta.totalItems (cukup 1 baris per daftar)
      const [rsvp, transfer, wishes, gifts, guests] = await Promise.all([
        apiFetch<RsvpSummary>("/admin/rsvps/summary", { token }),
        apiFetch<TransferSummary>("/admin/transfer-confirmations/summary", {
          token,
        }),
        apiFetchPage("/wishes?limit=1", { token }),
        apiFetchPage("/admin/gift-shipments?limit=1", { token }),
        apiFetch<GuestSummary>("/admin/guests/summary", { token }),
      ]);
      setSummary({
        rsvp,
        transfer,
        wishes: wishes.meta.totalItems,
        gifts: gifts.meta.totalItems,
        guests,
      });
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) onLogout();
    } finally {
      setRefreshing(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary, refreshKey]);

  // Tutup menu HP dengan Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const pageProps = {
    token,
    onUnauthorized: onLogout,
    onChanged: loadSummary,
    summary,
  };
  const current = NAV.find((n) => n.id === section)!;

  const sidebar = (
    <Sidebar
      section={section}
      summary={summary}
      admin={admin}
      onSelect={select}
      onLogout={onLogout}
    />
  );

  return (
    <div className="min-h-[100svh] bg-paper">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {sidebar}
      </aside>

      {/* Menu HP */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-40 bg-olive/50 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              key="drawer"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-[78%] max-w-[300px] lg:hidden"
            >
              {sidebar}
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Tutup menu"
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-ivory-light/10 text-ivory-light"
              >
                <X size={16} />
              </button>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        {/* Bilah atas */}
        <header className="sticky top-0 z-20 border-b border-olive/10 bg-paper/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu"
              className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full text-olive transition hover:bg-olive/10 lg:hidden"
            >
              <Menu size={19} />
            </button>
            <p className="font-script text-2xl leading-none text-olive lg:hidden">
              Ari &amp; Atikah
            </p>
            <p className="hidden font-sans text-[11px] uppercase tracking-[0.25em] text-olive/45 lg:block">
              Planner <span className="mx-1.5 text-olive/25">/</span>
              <span className="text-olive/80">{current.label}</span>
            </p>
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-olive/10 bg-white px-3 font-sans text-xs text-olive/70 transition hover:border-moss hover:text-olive"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">Muat ulang</span>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          {/* key: tombol muat ulang me-remount halaman sehingga data diambil ulang */}
          <motion.div
            key={`${section}-${refreshKey}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: OUT }}
          >
            {section === "overview" && (
              <Overview {...pageProps} onNavigate={select} />
            )}
            {section === "guests" && <GuestPage {...pageProps} />}
            {section === "rsvp" && <RsvpPage {...pageProps} />}
            {section === "wishes" && <WishesPage {...pageProps} />}
            {section === "transfer" && <TransferPage {...pageProps} />}
            {section === "gift" && <GiftPage {...pageProps} />}
            {section === "checklist" && <ChecklistPage {...pageProps} />}
            {section === "budget" && <BudgetPage {...pageProps} />}
            {section === "vendors" && <VendorsPage {...pageProps} />}
            {section === "timeline" && <TimelinePage {...pageProps} />}
            {section === "notes" && <NotesPage {...pageProps} />}
            {section === "moodboard" && <MoodboardPage {...pageProps} />}
            {section === "settings" && <SettingsPage {...pageProps} adminId={admin?.id} />}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
