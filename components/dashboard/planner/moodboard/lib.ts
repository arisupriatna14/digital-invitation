// Tipe, palet, dan nilai bawaan kanvas moodboard.
// Satu elemen = satu baris `moodboard_elements`; `content` berisi data sesuai tipe.

export type ElementType = "image" | "note" | "color" | "shape";

/** Alat aktif: "select" menarik kotak seleksi, "pan" menggeser kanvas. */
export type CanvasTool = "select" | "pan";

export interface ImageContent {
  /** URL gambar. Hasil unggah memakai URL storage backend; URL luar juga boleh. */
  url: string;
}
export interface NoteContent {
  text: string;
  bg: string;
}
export interface ColorContent {
  hex: string;
}
export interface ShapeContent {
  kind: "rect" | "circle";
  fill: string;
  stroke: string;
}

export type ElementContent = ImageContent | NoteContent | ColorContent | ShapeContent;

export interface MoodboardElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Derajat, searah jarum jam */
  rotation: number;
  zIndex: number;
  content: ElementContent;
  createdAt?: string;
}

/** Posisi, ukuran, dan rotasi elemen (dalam koordinat dunia kanvas). */
export interface Geometry {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export interface View {
  panX: number;
  panY: number;
  zoom: number;
}

// ─── Palet undangan ──────────────────────────────────────────────────
export const PALETTE = {
  olive: "#353A20",
  moss: "#777956",
  oliveSoft: "#A19C7F",
  ivory: "#F5F0E8",
  paper: "#F9F5EB",
  petal: "#FDE8EE",
  blossom: "#C9798A",
  blossomLight: "#F0B8C4",
  sage: "#87A878",
  sageLight: "#B5CCA9",
  white: "#FFFFFF",
  /** Garis tipis kanvas & titik grid */
  line: "#DDD3BF",
} as const;

/** Pilihan warna cepat untuk swatch & bentuk. */
export const SWATCH_PRESETS = [
  PALETTE.olive,
  PALETTE.moss,
  PALETTE.oliveSoft,
  PALETTE.sage,
  PALETTE.sageLight,
  PALETTE.blossom,
  PALETTE.blossomLight,
  PALETTE.petal,
  PALETTE.ivory,
  PALETTE.white,
];

/** Warna kertas catatan tempel. */
export const NOTE_BG_PRESETS = [PALETTE.ivory, PALETTE.petal, "#E8EFE2", "#F3EAD3", PALETTE.white];

/** Ukuran & isi awal elemen baru per tipe. */
export function defaultElement(type: ElementType): { width: number; height: number; content: ElementContent } {
  switch (type) {
    case "image":
      return { width: 240, height: 180, content: { url: "" } };
    case "note":
      return { width: 200, height: 160, content: { text: "Catatan baru…", bg: NOTE_BG_PRESETS[0] } };
    case "color":
      return { width: 120, height: 120, content: { hex: PALETTE.moss } };
    case "shape":
      return { width: 160, height: 160, content: { kind: "rect", fill: "#E8EFE2", stroke: PALETTE.sage } };
  }
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB, sama dengan batas backend
export const ACCEPTED_IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/gif,image/avif,image/heic";

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 3;
export const MIN_SIZE = 48;

export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/**
 * UUID v4 untuk id elemen. `crypto.randomUUID` hanya ada di konteks aman (HTTPS /
 * localhost); di http LAN (mis. HP ke 192.168.x.x) dipakai getRandomValues.
 */
export function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** URL gambar milik elemen (untuk bersih-bersih file unggahan yang tak terpakai). */
export function imageUrlOf(e: { type: string; content: unknown }): string | undefined {
  if (e.type !== "image") return undefined;
  const url = (e.content as ImageContent).url;
  return url || undefined;
}
