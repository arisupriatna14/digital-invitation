"use client";

// Halaman data: Kehadiran, Ucapan, Amplop Digital, Kirim Kado.

import { useState } from "react";
import { MessageCircle, Quote, Trash2 } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, formatRupiah, whatsappLink } from "./format";
import type { DashboardSummary, GiftShipment, Rsvp, TransferConfirmation, Wish } from "./types";
import {
  AttendBadge,
  Avatar,
  DataTable,
  EmptyState,
  ImageButton,
  ImagePreview,
  PageHeader,
  Pagination,
  Panel,
  PersonCell,
  SearchInput,
  Segmented,
  StatTile,
  useDebounced,
  type Column,
  type SectionProps,
} from "./ui";
import { usePagedList } from "./usePagedList";

interface PageProps extends SectionProps {
  summary: DashboardSummary | null;
}

const dash = "–";

function DateText({ iso }: { iso: string }) {
  return <span className="whitespace-nowrap font-sans text-xs text-olive/50">{formatDateTime(iso)}</span>;
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a
      href={whatsappLink(phone)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 underline-offset-2 hover:text-olive hover:underline"
    >
      <MessageCircle size={12} /> {phone}
    </a>
  );
}

// ---------- Kehadiran ----------

type AttendFilter = "all" | "true" | "false";

export function RsvpPage({ token, onUnauthorized, summary }: PageProps) {
  const [search, setSearch] = useState("");
  const [attending, setAttending] = useState<AttendFilter>("all");
  const q = useDebounced(search);
  const list = usePagedList<Rsvp>(
    "/admin/rsvps",
    { search: q, attending: attending === "all" ? undefined : attending },
    token,
    onUnauthorized,
  );
  const s = summary?.rsvp;

  const columns: Column<Rsvp>[] = [
    { header: "Tamu", cell: (r) => <PersonCell name={r.name} sub={r.phone ? <PhoneLink phone={r.phone} /> : "Tanpa nomor"} /> },
    { header: "Status", cell: (r) => <AttendBadge attending={r.attending} /> },
    {
      header: "Jumlah",
      cell: (r) => <span className="font-sans text-sm text-olive">{r.attending ? `${r.guests} orang` : dash}</span>,
    },
    { header: "Dikirim", align: "right", cell: (r) => <DateText iso={r.createdAt} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Kehadiran" description="Konfirmasi kehadiran yang dikirim tamu dari undangan" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile tone="moss" label="Total Tamu Datang" value={s ? `${s.totalGuests} orang` : dash} />
        <StatTile label="Konfirmasi Masuk" value={s?.totalResponses ?? dash} />
        <StatTile label="Hadir" value={s?.attending ?? dash} />
        <StatTile tone="petal" label="Tidak Hadir" value={s?.notAttending ?? dash} />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchInput value={search} onChange={setSearch} />
        <Segmented
          value={attending}
          onChange={setAttending}
          options={[
            { value: "all", label: "Semua" },
            { value: "true", label: "Hadir" },
            { value: "false", label: "Tidak Hadir" },
          ]}
        />
      </div>

      <DataTable
        {...list}
        columns={columns}
        getKey={(r) => r.id}
        empty="Belum ada konfirmasi kehadiran"
        mobileCard={(r) => (
          <div className="flex items-start justify-between gap-3">
            <PersonCell name={r.name} sub={r.phone ? <PhoneLink phone={r.phone} /> : "Tanpa nomor"} />
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <AttendBadge attending={r.attending} />
              {r.attending && <span className="font-sans text-xs text-olive/70">{r.guests} orang</span>}
              <DateText iso={r.createdAt} />
            </div>
          </div>
        )}
      />
    </div>
  );
}

// ---------- Ucapan & doa ----------

export function WishesPage({ token, onUnauthorized, onChanged, summary }: PageProps) {
  // Endpoint ucapan tidak mendukung pencarian; tampil terbaru dulu
  const list = usePagedList<Wish>("/wishes", {}, token, onUnauthorized);
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleDelete = async (wish: Wish) => {
    if (!window.confirm(`Hapus ucapan dari "${wish.name}"? Ucapan akan hilang dari undangan.`)) return;
    setDeleting(wish.id);
    try {
      await apiFetch<void>(`/admin/wishes/${wish.id}`, { method: "DELETE", token });
      list.reload();
      onChanged?.();
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
      window.alert(err instanceof ApiError ? err.message : "Gagal menghapus ucapan.");
    } finally {
      setDeleting(null);
    }
  };

  const { items, meta, loading, error, page, setPage } = list;
  const from = meta && meta.totalItems ? (meta.page - 1) * meta.limit + 1 : 0;
  const to = meta ? Math.min(meta.page * meta.limit, meta.totalItems) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ucapan & Doa"
        description={`${summary?.wishes ?? 0} ucapan tampil di undangan · hapus yang tidak pantas`}
      />

      {error ? (
        <Panel>
          <p className="px-5 py-12 text-center font-sans text-sm text-red-600">{error}</p>
        </Panel>
      ) : loading && !meta ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-40 rounded-2xl" />
          ))}
        </div>
      ) : !items.length ? (
        <Panel>
          <EmptyState text="Belum ada ucapan" />
        </Panel>
      ) : (
        <div className={`grid gap-3 transition-opacity sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
          {items.map((w, i) => (
            <article
              key={w.id}
              className={`flex flex-col rounded-2xl p-5 ${
                i % 3 === 1 ? "bg-petal/80" : "border border-olive/10 bg-ivory-light"
              }`}
            >
              <Quote size={26} className="rotate-180 text-blossom/40" />
              <p className="mt-2 flex-1 whitespace-pre-line font-serif text-[17px] italic leading-relaxed text-olive/80">
                {w.message}
              </p>
              <div className="mt-4 flex items-center gap-3 border-t border-olive/10 pt-3">
                <Avatar name={w.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate font-sans text-sm font-medium text-olive">{w.name}</p>
                    {w.attending !== null && <AttendBadge attending={w.attending} />}
                  </div>
                  <DateText iso={w.createdAt} />
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(w)}
                  disabled={deleting === w.id}
                  aria-label={`Hapus ucapan dari ${w.name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-olive/35 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {meta && meta.totalItems > 0 && !error && (
        <Panel className="overflow-hidden">
          <Pagination from={from} to={to} total={meta.totalItems} meta={meta} page={page} setPage={setPage} />
        </Panel>
      )}
    </div>
  );
}

// ---------- Amplop digital ----------

export function TransferPage({ token, onUnauthorized, summary }: PageProps) {
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const q = useDebounced(search);
  const list = usePagedList<TransferConfirmation>("/admin/transfer-confirmations", { search: q }, token, onUnauthorized);
  const s = summary?.transfer;

  const columns: Column<TransferConfirmation>[] = [
    { header: "Pengirim", cell: (t) => <PersonCell name={t.name} /> },
    {
      header: "Nominal",
      cell: (t) => <span className="whitespace-nowrap font-display text-base text-blossom-dark">{formatRupiah(t.amount)}</span>,
    },
    { header: "Tujuan", cell: (t) => <span className="font-sans text-sm text-olive/75">{t.bank}</span> },
    { header: "Dikirim", cell: (t) => <DateText iso={t.createdAt} /> },
    { header: "Bukti", align: "right", cell: (t) => <ImageButton url={t.proofUrl} label="Lihat" onOpen={setPreview} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Amplop Digital" description="Konfirmasi transfer & QRIS beserta bukti pembayarannya" />

      <div className="grid grid-cols-2 gap-3">
        <StatTile tone="petal" label="Total Diterima" value={s ? formatRupiah(s.totalAmount) : dash} />
        <StatTile label="Konfirmasi" value={s?.count ?? dash} detail="transfer & QRIS" />
      </div>

      <SearchInput value={search} onChange={setSearch} placeholder="Cari nama pengirim…" />

      <DataTable
        {...list}
        columns={columns}
        getKey={(t) => t.id}
        empty="Belum ada konfirmasi transfer"
        mobileCard={(t) => (
          <div className="flex items-start justify-between gap-3">
            <PersonCell name={t.name} sub={`ke ${t.bank}`} />
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="font-display text-base text-blossom-dark">{formatRupiah(t.amount)}</span>
              <DateText iso={t.createdAt} />
              <ImageButton url={t.proofUrl} label="Bukti" onOpen={setPreview} />
            </div>
          </div>
        )}
      />
      {preview && <ImagePreview url={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

// ---------- Kirim kado ----------

export function GiftPage({ token, onUnauthorized, summary }: PageProps) {
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const q = useDebounced(search);
  const list = usePagedList<GiftShipment>("/admin/gift-shipments", { search: q }, token, onUnauthorized);

  const columns: Column<GiftShipment>[] = [
    { header: "Pengirim", cell: (g) => <PersonCell name={g.name} /> },
    { header: "Kado", cell: (g) => <span className="font-serif text-base text-olive">{g.item}</span> },
    { header: "Ekspedisi & Resi", cell: (g) => <span className="font-sans text-sm text-olive/70">{g.courier ?? dash}</span> },
    { header: "Dikirim", cell: (g) => <DateText iso={g.createdAt} /> },
    {
      header: "Foto",
      align: "right",
      cell: (g) =>
        g.photoUrl ? <ImageButton url={g.photoUrl} label="Lihat" onOpen={setPreview} /> : <span className="text-olive/30">{dash}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kirim Kado"
        description={`${summary?.gifts ?? 0} kado dikonfirmasi sedang dalam perjalanan`}
      />

      <SearchInput value={search} onChange={setSearch} placeholder="Cari nama pengirim…" />

      <DataTable
        {...list}
        columns={columns}
        getKey={(g) => g.id}
        empty="Belum ada konfirmasi kirim kado"
        mobileCard={(g) => (
          <div className="flex items-start justify-between gap-3">
            <PersonCell name={g.name} sub={g.courier ?? undefined} />
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="font-serif text-base text-olive">{g.item}</span>
              <DateText iso={g.createdAt} />
              {g.photoUrl && <ImageButton url={g.photoUrl} label="Foto" onOpen={setPreview} />}
            </div>
          </div>
        )}
      />
      {preview && <ImagePreview url={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
