"use client";

// Grafik anggaran tanpa library: donut alokasi per kategori & batang dialokasikan vs terpakai.

import { motion } from "framer-motion";
import { formatRupiah } from "../../format";
import { Panel } from "../../ui";
import { formatRupiahShort } from "./shared";

const OUT = [0.19, 1, 0.22, 1] as const;

export interface CategoryStat {
  id: string;
  name: string;
  color: string;
  allocated: number;
  /** Total biaya aktual item berstatus lunas */
  spent: number;
}

/** Donut porsi alokasi tiap kategori. */
function AllocationDonut({ stats, totalAllocated }: { stats: CategoryStat[]; totalAllocated: number }) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const withValue = stats.filter((s) => s.allocated > 0);
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="70" cy="70" r={R} fill="none" stroke="currentColor" strokeWidth="18" className="text-olive/[0.07]" />
          {withValue.map((s, i) => {
            const len = (s.allocated / totalAllocated) * C;
            const seg = (
              <motion.circle
                key={s.id}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth="18"
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, ease: OUT, delay: 0.1 + i * 0.06 }}
              />
            );
            offset += len;
            return seg;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="font-sans text-[9px] uppercase tracking-[0.2em] text-olive/50">Dialokasikan</p>
          <p className="font-display text-lg leading-tight text-olive">{formatRupiahShort(totalAllocated)}</p>
        </div>
      </div>

      {withValue.length === 0 ? (
        <p className="font-serif text-base italic text-olive/50">
          Isi anggaran tiap kategori untuk melihat porsi alokasinya.
        </p>
      ) : (
        <ul className="w-full min-w-0 space-y-1.5">
          {withValue.map((s) => (
            <li key={s.id} className="flex items-center gap-2 font-sans text-xs text-olive/75">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              <span className="shrink-0 text-olive/50">{Math.round((s.allocated / totalAllocated) * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Batang horizontal per kategori. Panjang batang = terpakai ÷ alokasi kategori
 * itu sendiri (bukan dibandingkan dengan kategori lain), jadi 100% = alokasi habis.
 */
function AllocatedVsSpent({ stats }: { stats: CategoryStat[] }) {
  return (
    <div className="space-y-3.5">
      {stats.map((s, i) => {
        const noAllocation = s.allocated <= 0;
        const pct = noAllocation ? (s.spent > 0 ? 100 : 0) : Math.round((s.spent / s.allocated) * 100);
        // Melebihi alokasi, atau ada pengeluaran padahal belum dialokasikan
        const over = s.spent > 0 && (noAllocation || s.spent > s.allocated);
        const label = noAllocation
          ? s.spent > 0
            ? "tanpa alokasi"
            : "belum dialokasikan"
          : over
            ? `lebih ${formatRupiahShort(s.spent - s.allocated)}`
            : `${pct}%`;

        return (
          <div key={s.id} title={`${s.name}: terpakai ${formatRupiah(s.spent)} dari ${formatRupiah(s.allocated)}`}>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-sans text-xs text-olive">{s.name}</span>
              <span className={`shrink-0 font-sans text-[11px] ${over ? "text-blossom-dark" : "text-olive/50"}`}>
                {formatRupiahShort(s.spent)} / {formatRupiahShort(s.allocated)}
                <span className={`ml-1.5 ${over ? "font-medium" : "text-olive/40"}`}>· {label}</span>
              </span>
            </div>
            {/* Lewat alokasi: batang penuh + garis tepi merah muda (warna isi tetap warna kategori) */}
            <div
              className={`relative h-2.5 overflow-hidden rounded-full ${over ? "ring-2 ring-blossom-dark/60 ring-offset-1 ring-offset-ivory-light" : ""}`}
              style={{ background: `${s.color}26` }}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, pct)}%` }}
                transition={{ duration: 0.9, ease: OUT, delay: 0.15 + i * 0.05 }}
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ background: s.color }}
              />
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 font-sans text-[11px] text-olive/55">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-moss/15" /> Alokasi kategori = 100%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-moss" /> Terpakai (lunas)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-moss ring-2 ring-blossom-dark/60 ring-offset-1 ring-offset-ivory-light" />{" "}
          Melebihi alokasi
        </span>
      </div>
    </div>
  );
}

export function BudgetCharts({ stats, totalAllocated }: { stats: CategoryStat[]; totalAllocated: number }) {
  if (!stats.length) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Panel className="p-5 lg:col-span-2">
        <h2 className="mb-4 font-display text-lg text-olive">Porsi Alokasi</h2>
        <AllocationDonut stats={stats} totalAllocated={totalAllocated} />
      </Panel>
      <Panel className="p-5 lg:col-span-3">
        <h2 className="mb-4 font-display text-lg text-olive">Dialokasikan vs Terpakai</h2>
        <AllocatedVsSpent stats={stats} />
      </Panel>
    </div>
  );
}
