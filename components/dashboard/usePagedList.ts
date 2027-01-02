"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetchPage, type PageMeta } from "@/lib/api";

const PAGE_SIZE = 20;

/**
 * Ambil satu halaman daftar admin. Halaman kembali ke 1 setiap kali filter berubah.
 * `reload()` mengambil ulang halaman yang sedang tampil (mis. setelah menghapus).
 */
export function usePagedList<T>(
  path: string,
  filters: Record<string, string | undefined>,
  token: string,
  onUnauthorized: () => void,
) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  const filterKey = JSON.stringify(filters);
  useEffect(() => setPage(1), [filterKey]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    for (const [k, v] of Object.entries(JSON.parse(filterKey) as Record<string, string | undefined>)) {
      if (v) params.set(k, v);
    }
    setLoading(true);
    setError("");
    apiFetchPage<T>(`${path}?${params}`, { token })
      .then(({ data, meta }) => {
        if (cancelled) return;
        // Halaman terakhir bisa kosong setelah barisnya dihapus / tidak lagi cocok dengan filter
        if (page > 1 && page > meta.totalPages) return setPage(Math.max(1, meta.totalPages));
        setItems(data);
        setMeta(meta);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
        setError(err instanceof ApiError ? err.message : "Gagal memuat data.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [path, filterKey, token, page, version, onUnauthorized]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { items, meta, loading, error, page, setPage, reload };
}
