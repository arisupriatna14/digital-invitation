// Klien API backend undangan (digital-invitation-backend).
// Respons sukses: { success, message, data, meta? }; gagal: { success, message, errorCode, statusCode }.

// Tanpa NEXT_PUBLIC_API_URL (development): backend dianggap berada di host yang sama
// dengan halaman, port 3300 — tetap jalan walau IP LAN laptop berganti.
const DEV_API_PORT = 3300;
// Request yang tidak dijawab dalam waktu ini dihentikan, agar tombol tidak loading selamanya
const REQUEST_TIMEOUT_MS = 20_000;

function apiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return `${window.location.protocol}//${window.location.hostname}:${DEV_API_PORT}/v1`;
}

// Pesan error backend berbahasa Inggris; yang tampil ke tamu dilokalkan di sini
const ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: "Data belum lengkap atau tidak valid. Mohon periksa kembali.",
  FILE_REQUIRED: "Bukti transfer wajib diunggah.",
  FILE_NOT_IMAGE: "File harus berupa gambar (JPG/PNG).",
  FILE_TOO_LARGE: "Ukuran gambar maksimal 5 MB.",
  RATE_LIMIT_EXCEEDED: "Terlalu banyak percobaan. Silakan coba lagi sebentar lagi.",
  // Dashboard admin
  INVALID_CREDENTIALS: "Email atau password salah.",
  ACCOUNT_INACTIVE: "Akun ini sudah tidak aktif.",
  TOKEN_INVALID: "Sesi berakhir. Silakan masuk kembali.",
  TOKEN_EXPIRED: "Sesi berakhir. Silakan masuk kembali.",
  UNAUTHORIZED: "Sesi berakhir. Silakan masuk kembali.",
};

/** Kode error yang berarti token admin tidak berlaku lagi (harus login ulang). */
const AUTH_ERROR_CODES = new Set(["TOKEN_INVALID", "TOKEN_EXPIRED", "UNAUTHORIZED"]);
const DEFAULT_ERROR = "Terjadi kesalahan. Silakan coba lagi.";
const TIMEOUT_ERROR = "Server tidak merespons. Periksa koneksi Anda lalu coba lagi.";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly errorCode?: string,
  ) {
    super(message);
  }

  /** Token admin kedaluwarsa / tidak valid. */
  get isUnauthorized(): boolean {
    return !!this.errorCode && AUTH_ERROR_CODES.has(this.errorCode);
  }
}

/** Info halaman dari backend untuk daftar berhalaman. */
export interface PageMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface Paged<T> {
  data: T[];
  meta: PageMeta;
}

interface RequestOptions extends RequestInit {
  /** Token admin; dikirim sebagai Authorization: Bearer */
  token?: string;
}

// Panggil backend dan kembalikan amplop respons ({ data, meta? }).
async function request<T>(path: string, { token, ...init }: RequestOptions = {}): Promise<{ data: T; meta?: PageMeta }> {
  let res: Response;
  try {
    // AbortSignal.timeout baru ada di iOS 16+; browser lama tetap jalan tanpa batas waktu
    const signal = typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(REQUEST_TIMEOUT_MS) : undefined;
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    res = await fetch(`${apiUrl()}${path}`, { ...init, headers, signal });
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    throw new ApiError(timedOut ? TIMEOUT_ERROR : DEFAULT_ERROR);
  }
  // 204 No Content (mis. hapus ucapan) tidak punya body
  if (res.status === 204) return { data: undefined as T };
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) {
    const code: string | undefined = body?.errorCode;
    throw new ApiError((code && ERROR_MESSAGES[code]) || DEFAULT_ERROR, code);
  }
  return { data: body.data as T, meta: body.meta };
}

/**
 * Panggil endpoint backend dan kembalikan `data`.
 * @throws ApiError dengan pesan berbahasa Indonesia yang siap ditampilkan
 */
export async function apiFetch<T>(path: string, init?: RequestOptions): Promise<T> {
  return (await request<T>(path, init)).data;
}

/** Panggil endpoint daftar berhalaman, kembalikan `data` + `meta`. */
export async function apiFetchPage<T>(path: string, init?: RequestOptions): Promise<Paged<T>> {
  const { data, meta } = await request<T[]>(path, init);
  return { data, meta: meta! };
}

/** POST body JSON. */
export const postJson = <T>(path: string, data: unknown) =>
  apiFetch<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

/** POST multipart/form-data (untuk unggahan gambar). */
export const postForm = <T>(path: string, form: FormData) => apiFetch<T>(path, { method: "POST", body: form });
