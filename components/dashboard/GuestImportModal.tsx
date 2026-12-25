"use client";

// Modal "Impor CSV" di halaman Daftar Tamu. Kolomnya sama dengan form tambah manual.
// Alur: pilih file → pratinjau + validasi per baris → kirim bertahap ke /admin/guests/bulk.

import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import { SIDE_LABEL, STATUS_LABEL } from "./guestLabels";
import { CSV_CHUNK, CSV_MAX_ROWS, guestCsvTemplate, parseGuestCsv, type CsvGuestRow } from "./guestCsv";
import { Badge, FormError, Modal } from "./ui";

const PREVIEW_LIMIT = 50;

function downloadTemplate() {
  const blob = new Blob([guestCsvTemplate()], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "template-daftar-tamu.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function GuestImportModal({
  token,
  onClose,
  onImported,
  onUnauthorized,
}: {
  token: string;
  onClose: () => void;
  /** Dipanggil setelah semua baris tersimpan, dengan jumlah tamu yang ditambahkan */
  onImported: (created: number) => void;
  onUnauthorized: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<CsvGuestRow[] | null>(null);
  const [headerFound, setHeaderFound] = useState(true);
  const [skipInvalid, setSkipInvalid] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const valid = rows?.filter((r) => !r.errors.length) ?? [];
  const invalid = rows?.filter((r) => r.errors.length) ?? [];
  const tooMany = (rows?.length ?? 0) > CSV_MAX_ROWS;
  const canSubmit = !!rows && valid.length > 0 && !tooMany && (skipInvalid || invalid.length === 0) && !progress;

  const readFile = async (file: File) => {
    setError("");
    setRows(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const result = parseGuestCsv(text);
      if (!result.rows.length) {
        setError("File kosong atau tidak ada baris tamu yang bisa dibaca.");
        return;
      }
      setRows(result.rows);
      setHeaderFound(result.headerFound);
    } catch {
      setError("File tidak bisa dibaca. Pastikan formatnya CSV (teks).");
    }
  };

  const onFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) void readFile(file);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setError("");
    const payload = valid.map(({ name, phone, side, rsvpStatus }) => ({ name, phone, side, rsvpStatus }));
    let done = 0;
    setProgress({ done, total: payload.length });
    try {
      for (let i = 0; i < payload.length; i += CSV_CHUNK) {
        const chunk = payload.slice(i, i + CSV_CHUNK);
        await apiFetch<{ created: number }>("/admin/guests/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ guests: chunk }),
          token,
        });
        done += chunk.length;
        setProgress({ done, total: payload.length });
      }
      onImported(done);
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
      setProgress(null);
      setError(
        (done ? `${done} tamu sudah tersimpan, sisanya gagal: ` : "") +
          (err instanceof ApiError ? err.message : "Gagal mengimpor tamu."),
      );
    }
  };

  return (
    <Modal
      title="Impor Tamu dari CSV"
      onClose={onClose}
      wide
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-full border border-olive/15 bg-white py-3 font-sans text-sm text-olive/70 transition hover:border-olive/40"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-olive py-3 font-sans text-sm text-ivory-light transition hover:bg-olive-light disabled:opacity-50"
          >
            {progress ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Menyimpan {progress.done}/{progress.total}
              </>
            ) : (
              <>
                <Upload size={15} /> Impor {valid.length ? `${valid.length} Tamu` : ""}
              </>
            )}
          </button>
        </>
      }
    >
      <p className="font-serif text-sm italic text-olive/60">
        Kolom sama dengan form tambah manual: <span className="not-italic font-sans text-xs">Nama Lengkap · Nomor WhatsApp · Sisi · Status RSVP</span>.
        Sisi dan status boleh kosong (dianggap Pihak Groom &amp; Menunggu). Bisa diekspor dari Excel atau Google Sheets sebagai CSV.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={downloadTemplate}
          className="inline-flex items-center gap-1.5 rounded-full border border-olive/15 bg-white px-3.5 py-2 font-sans text-xs text-olive/70 transition hover:border-moss hover:text-olive"
        >
          <Download size={13} /> Unduh template CSV
        </button>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept=".csv,.txt,text/csv,text/plain"
        className="hidden"
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFiles(e.dataTransfer.files);
        }}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
          dragging ? "border-moss bg-moss/10" : "border-olive/20 bg-white hover:border-olive/40"
        }`}
      >
        <FileSpreadsheet size={28} className="text-olive/40" />
        {fileName ? (
          <p className="font-sans text-sm font-medium text-olive">{fileName}</p>
        ) : (
          <p className="font-sans text-sm text-olive">Pilih file CSV</p>
        )}
        <p className="font-sans text-[11px] text-olive/45">atau seret &amp; lepas di sini · maks {CSV_MAX_ROWS} tamu per impor</p>
      </button>

      <FormError message={error} />

      {rows && (
        <div className="space-y-3">
          {!headerFound && (
            <p className="rounded-xl bg-cream px-4 py-2.5 font-sans text-xs text-olive/70">
              Baris pertama tidak dikenali sebagai judul kolom, jadi kolom dibaca berurutan: nama, nomor, sisi, status.
            </p>
          )}
          {tooMany && (
            <FormError message={`File berisi ${rows.length} baris. Maksimal ${CSV_MAX_ROWS} tamu per impor; pecah file menjadi beberapa bagian.`} />
          )}

          <div className="flex flex-wrap items-center gap-2 font-sans text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-moss/15 px-2.5 py-1 text-olive">
              <CheckCircle2 size={13} /> {valid.length} siap diimpor
            </span>
            {invalid.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-petal px-2.5 py-1 text-blossom-dark">
                <AlertCircle size={13} /> {invalid.length} baris bermasalah
              </span>
            )}
          </div>

          {invalid.length > 0 && (
            <label className="flex cursor-pointer items-start gap-2 font-sans text-xs text-olive/70">
              <input
                type="checkbox"
                checked={skipInvalid}
                onChange={(e) => setSkipInvalid(e.target.checked)}
                className="mt-0.5 accent-olive"
              />
              <span>Lewati baris bermasalah dan impor sisanya. Hilangkan centang untuk membatalkan sampai file diperbaiki.</span>
            </label>
          )}

          <div className="overflow-x-auto rounded-2xl border border-olive/10 bg-white">
            <table className="w-full min-w-[560px] text-left font-sans text-xs">
              <thead className="bg-olive/[0.04] text-[10px] uppercase tracking-[0.15em] text-olive/55">
                <tr>
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Nama Lengkap</th>
                  <th className="px-3 py-2 font-medium">Nomor WhatsApp</th>
                  <th className="px-3 py-2 font-medium">Sisi</th>
                  <th className="px-3 py-2 font-medium">Status RSVP</th>
                </tr>
              </thead>
              <tbody>
                {[...invalid, ...valid].slice(0, PREVIEW_LIMIT).map((r) => (
                  <tr key={r.line} className={`border-t border-olive/[0.06] ${r.errors.length ? "bg-petal/40" : ""}`}>
                    <td className="px-3 py-2 text-olive/45">{r.line}</td>
                    <td className="px-3 py-2 text-olive">
                      {r.name || <span className="italic text-olive/40">kosong</span>}
                      {r.errors.length > 0 && <p className="mt-0.5 text-[11px] text-blossom-dark">{r.errors.join("; ")}</p>}
                    </td>
                    <td className="px-3 py-2 text-olive/70">{r.phone || <span className="italic text-olive/40">kosong</span>}</td>
                    <td className="px-3 py-2">
                      <Badge tone={r.side === "bride" ? "petal" : r.side === "groom" ? "sage" : "cream"}>{SIDE_LABEL[r.side]}</Badge>
                    </td>
                    <td className="px-3 py-2 text-olive/70">{STATUS_LABEL[r.rsvpStatus]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > PREVIEW_LIMIT && (
              <p className="border-t border-olive/[0.06] px-3 py-2 font-sans text-[11px] text-olive/45">
                Menampilkan {PREVIEW_LIMIT} dari {rows.length} baris (baris bermasalah ditampilkan lebih dulu).
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
