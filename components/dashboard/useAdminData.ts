"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

/**
 * Ambil satu resource admin tanpa paginasi (data planner kecil: checklist,
 * vendor, catatan, …). `setData` untuk pembaruan optimistis, `reload` ambil ulang.
 */
export function useAdminData<T>(path: string, token: string, onUnauthorized: () => void) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    apiFetch<T>(path, { token })
      .then((d) => !cancelled && setData(d))
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
        setError(err instanceof ApiError ? err.message : "Gagal memuat data.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [path, token, version, onUnauthorized]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, setData, loading, error, reload };
}

/**
 * Kirim perubahan (POST/PATCH/DELETE) ke endpoint admin. Melempar ApiError;
 * error sesi habis sudah diteruskan ke `onUnauthorized`.
 */
export async function adminMutate<T = unknown>(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  token: string,
  onUnauthorized: () => void,
  body?: unknown,
): Promise<T> {
  try {
    return await apiFetch<T>(path, {
      method,
      token,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err instanceof ApiError && err.isUnauthorized) onUnauthorized();
    throw err;
  }
}

/** Pesan error siap tampil dari exception apa pun. */
export const errorMessage = (err: unknown, fallback = "Terjadi kesalahan. Silakan coba lagi.") =>
  err instanceof ApiError ? err.message : fallback;
