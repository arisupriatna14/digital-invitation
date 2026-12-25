// Impor daftar tamu dari CSV. Kolomnya sama dengan form tambah manual:
// Nama Lengkap · Nomor WhatsApp · Sisi · Status RSVP.
// Diparse di browser (tanpa library), lalu dikirim ke POST /admin/guests/bulk.

import type { GuestRsvpStatus, GuestSide } from "./types";

export interface CsvGuestRow {
  /** Nomor baris di file (1 = header) untuk ditampilkan di pesan error */
  line: number;
  name: string;
  phone: string;
  side: GuestSide;
  rsvpStatus: GuestRsvpStatus;
  /** Kosong = baris valid */
  errors: string[];
}

export interface CsvParseResult {
  rows: CsvGuestRow[];
  /** Header yang dikenali; null bila file tidak punya header yang bisa dipetakan */
  headerFound: boolean;
}

/** Batas sama dengan backend (BULK_GUESTS_MAX) */
export const CSV_MAX_ROWS = 500;
/** Satu permintaan ke backend maksimal sekian baris; file besar dikirim bertahap */
export const CSV_CHUNK = 100;

const TEMPLATE_HEADER = ["Nama Lengkap", "Nomor WhatsApp", "Sisi", "Status RSVP"];
const TEMPLATE_ROWS = [
  ["Budi Santoso", "081234567890", "Pihak Groom", "Menunggu"],
  ["Siti Aminah", "081298765432", "Pihak Bride", "Hadir"],
  ["Keluarga Besar Wijaya", "+62 812-1111-2222", "Keduanya", "Tidak Hadir"],
];

/** Isi file template .csv (dengan BOM agar Excel membaca UTF-8 dengan benar). */
export function guestCsvTemplate(): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "﻿" + [TEMPLATE_HEADER, ...TEMPLATE_ROWS].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}

// ---------- Parser CSV sederhana (RFC 4180: kutip ganda, koma/titik koma/tab) ----------

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const counts: [string, number][] = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const delim = detectDelimiter(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  // Buang baris yang seluruhnya kosong
  return rows.filter((r) => r.some((c) => c.trim().length));
}

// ---------- Pemetaan header & nilai ----------

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[_\-./]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

type Col = "name" | "phone" | "side" | "rsvpStatus";

const HEADER_ALIASES: Record<Col, string[]> = {
  name: ["nama lengkap", "nama", "name", "full name", "nama tamu", "tamu", "guest"],
  phone: ["nomor whatsapp", "no whatsapp", "whatsapp", "wa", "no wa", "nomor wa", "phone", "telepon", "no telepon", "nomor telepon", "no hp", "hp", "nomor hp", "handphone", "nomor"],
  side: ["sisi", "side", "pihak", "dari"],
  rsvpStatus: ["status rsvp", "rsvp", "status", "kehadiran", "rsvp status", "status kehadiran"],
};

function mapHeader(cells: string[]): Partial<Record<Col, number>> | null {
  const map: Partial<Record<Col, number>> = {};
  cells.forEach((raw, idx) => {
    const h = norm(raw);
    (Object.keys(HEADER_ALIASES) as Col[]).forEach((col) => {
      if (map[col] === undefined && HEADER_ALIASES[col].includes(h)) map[col] = idx;
    });
  });
  // Minimal harus ada nama & nomor agar dianggap header
  return map.name !== undefined && map.phone !== undefined ? map : null;
}

const SIDE_VALUES: Record<string, GuestSide> = {
  bride: "bride",
  "pihak bride": "bride",
  wanita: "bride",
  "mempelai wanita": "bride",
  "pihak wanita": "bride",
  perempuan: "bride",
  cpw: "bride",
  groom: "groom",
  "pihak groom": "groom",
  pria: "groom",
  "mempelai pria": "groom",
  "pihak pria": "groom",
  "laki laki": "groom",
  cpp: "groom",
  both: "both",
  keduanya: "both",
  bersama: "both",
  "kedua pihak": "both",
  semua: "both",
};

const STATUS_VALUES: Record<string, GuestRsvpStatus> = {
  pending: "pending",
  menunggu: "pending",
  belum: "pending",
  "belum konfirmasi": "pending",
  attending: "attending",
  hadir: "attending",
  ya: "attending",
  yes: "attending",
  datang: "attending",
  "not attending": "not_attending",
  "tidak hadir": "not_attending",
  tidak: "not_attending",
  no: "not_attending",
  "tidak datang": "not_attending",
  berhalangan: "not_attending",
};

/** Regex yang sama dengan validasi backend (CreateGuestDto.phone) */
const PHONE_RE = /^\+?[0-9\s-]{6,20}$/;

/** Rapikan nomor dari spreadsheet: buang tanda kutip/spasi, kembalikan 0 di depan yang hilang (8123… → 08123…). */
export function normalizePhone(raw: string): string {
  let p = raw.trim().replace(/^'+/, "").replace(/[()]/g, "");
  if (/^\d+(\.0+)?$/.test(p) && p.includes(".")) p = p.split(".")[0]; // "81234567890.0" dari Excel
  if (/^8\d{7,}$/.test(p)) p = `0${p}`;
  if (/^62\d{8,}$/.test(p)) p = `+${p}`;
  return p;
}

/**
 * Ubah teks CSV menjadi baris tamu tervalidasi. Tanpa header, kolom diasumsikan
 * urut: nama, nomor, sisi, status. Sisi kosong → "groom", status kosong → "pending"
 * (sama dengan nilai awal form tambah manual).
 */
export function parseGuestCsv(text: string): CsvParseResult {
  const table = parseCsv(text);
  if (!table.length) return { rows: [], headerFound: false };

  const header = mapHeader(table[0]);
  const start = header ? 1 : 0;
  const cols: Record<Col, number> = {
    name: header?.name ?? 0,
    phone: header?.phone ?? 1,
    side: header?.side ?? 2,
    rsvpStatus: header?.rsvpStatus ?? 3,
  };

  const rows: CsvGuestRow[] = [];
  for (let i = start; i < table.length; i++) {
    const cells = table[i];
    const get = (c: Col) => (cells[cols[c]] ?? "").trim();
    const errors: string[] = [];

    const name = get("name");
    if (!name) errors.push("nama kosong");
    else if (name.length > 100) errors.push("nama lebih dari 100 karakter");

    const phone = normalizePhone(get("phone"));
    if (!phone) errors.push("nomor WhatsApp kosong");
    else if (!PHONE_RE.test(phone)) errors.push(`nomor "${phone}" tidak valid`);

    const sideRaw = get("side");
    const side = sideRaw ? SIDE_VALUES[norm(sideRaw)] : "groom";
    if (!side) errors.push(`sisi "${sideRaw}" tidak dikenal (Pihak Bride / Pihak Groom / Keduanya)`);

    const statusRaw = get("rsvpStatus");
    const rsvpStatus = statusRaw ? STATUS_VALUES[norm(statusRaw)] : "pending";
    if (!rsvpStatus) errors.push(`status "${statusRaw}" tidak dikenal (Menunggu / Hadir / Tidak Hadir)`);

    rows.push({ line: i + 1, name, phone, side: side ?? "groom", rsvpStatus: rsvpStatus ?? "pending", errors });
  }

  return { rows, headerFound: !!header };
}
