"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, XCircle } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import type { DashboardSummary } from "../types";
import { PageHeader, type SectionProps } from "../ui";
import { adminMutate, errorMessage } from "../useAdminData";
import ElementModal from "./moodboard/ElementModal";
import MoodboardCanvas from "./moodboard/MoodboardCanvas";
import Toolbar from "./moodboard/Toolbar";
import {
  MAX_IMAGE_BYTES,
  clampZoom,
  defaultElement,
  imageUrlOf,
  uuid,
  type CanvasTool,
  type ElementContent,
  type ElementType,
  type Geometry,
  type MoodboardElement,
  type View,
} from "./moodboard/lib";

type ModalState = { type: ElementType; content: ElementContent; targetId: string | null };
type ClipItem = Omit<MoodboardElement, "id" | "zIndex" | "createdAt">;
type Toast = { type: "success" | "error"; message: string };

const HISTORY_LIMIT = 60;
const API = "/admin/moodboard";

/** Field yang disimpan ke backend untuk satu elemen. */
const rowFor = (e: MoodboardElement) => ({
  id: e.id,
  type: e.type,
  x: e.x,
  y: e.y,
  width: e.width,
  height: e.height,
  rotation: e.rotation,
  zIndex: e.zIndex,
  content: e.content,
});

export function MoodboardPage({ token, onUnauthorized }: SectionProps & { summary: DashboardSummary | null }) {
  const viewportRef = useRef<HTMLDivElement>(null);

  const [elements, setElements] = useState<MoodboardElement[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [view, setView] = useState<View>({ panX: 0, panY: 0, zoom: 1 });
  const [tool, setTool] = useState<CanvasTool>("select");
  const [modal, setModal] = useState<ModalState | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  // Salinan di ref agar handler gestur pointer selalu membaca nilai terbaru
  const selectedIdsRef = useRef<Set<string>>(selectedIds);
  const elementsRef = useRef<MoodboardElement[]>(elements);
  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);
  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  // Geser grup
  const moveSnapshot = useRef<Map<string, { x: number; y: number }> | null>(null);
  const moveDelta = useRef({ dx: 0, dy: 0 });

  // Riwayat undo/redo (snapshot array elemen), clipboard salin/tempel, dan URL
  // gambar yang pernah terlihat (untuk menghapus file unggahan yang yatim)
  const undoRef = useRef<MoodboardElement[][]>([]);
  const redoRef = useRef<MoodboardElement[][]>([]);
  const pendingHist = useRef<MoodboardElement[] | null>(null);
  const [history, setHistory] = useState({ canUndo: false, canRedo: false });
  const clipboardRef = useRef<ClipItem[]>([]);
  const pasteCount = useRef(0);
  const knownUrls = useRef<Set<string>>(new Set());

  const notifyError = (err: unknown, prefix: string) => {
    if (err instanceof ApiError && err.isUnauthorized) return;
    setToast({ type: "error", message: `${prefix}: ${errorMessage(err)}` });
  };

  // ─── Backend ───────────────────────────────────────────────────────
  const api = {
    insert: (rows: MoodboardElement[]) =>
      adminMutate(`${API}/elements`, "POST", token, onUnauthorized, { elements: rows.map(rowFor) }),
    update: (patches: (Partial<MoodboardElement> & { id: string })[]) =>
      adminMutate(`${API}/elements`, "PATCH", token, onUnauthorized, { elements: patches }),
    remove: (ids: string[]) => adminMutate(`${API}/elements/delete`, "POST", token, onUnauthorized, { ids }),
  };

  async function fetchElements() {
    try {
      const data = await apiFetch<MoodboardElement[]>(`${API}/elements`, { token });
      setElements(data);
      data.forEach((e) => {
        const u = imageUrlOf(e);
        if (u) knownUrls.current.add(u);
      });
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) return onUnauthorized();
      notifyError(err, "Gagal memuat moodboard");
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    fetchElements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ─── Riwayat (undo/redo) ───────────────────────────────────────────
  const snapshot = () => elementsRef.current.map((e) => ({ ...e }));
  const syncHistory = () => setHistory({ canUndo: undoRef.current.length > 0, canRedo: redoRef.current.length > 0 });

  function pushUndo(snap: MoodboardElement[]) {
    undoRef.current.push(snap);
    if (undoRef.current.length > HISTORY_LIMIT) undoRef.current.shift();
    redoRef.current = [];
    syncHistory();
  }
  // Aksi tunggal: catat keadaan sebelum diubah
  const recordHistory = () => pushUndo(snapshot());
  // Gestur: ambil di awal, simpan hanya bila ada perubahan
  const beginHistory = () => {
    pendingHist.current = snapshot();
  };
  const commitHistory = () => {
    if (pendingHist.current) pushUndo(pendingHist.current);
    pendingHist.current = null;
  };
  // Batalkan entri riwayat terakhir bila penyimpanan gagal
  const dropLastHistory = () => {
    undoRef.current.pop();
    syncHistory();
  };

  function undo() {
    if (!undoRef.current.length) return;
    const prev = undoRef.current.pop()!;
    redoRef.current.push(snapshot());
    syncHistory();
    applySnapshot(prev);
  }
  function redo() {
    if (!redoRef.current.length) return;
    const next = redoRef.current.pop()!;
    undoRef.current.push(snapshot());
    syncHistory();
    applySnapshot(next);
  }

  // Samakan database dengan snapshot tujuan (tambah/ubah/hapus selisihnya)
  async function applySnapshot(target: MoodboardElement[]) {
    const cur = elementsRef.current;
    const curMap = new Map(cur.map((e) => [e.id, e]));
    const tgtMap = new Map(target.map((e) => [e.id, e]));
    setElements(target);
    setSelectedIds((prev) => new Set(Array.from(prev).filter((id) => tgtMap.has(id))));

    const changed = (a: MoodboardElement, b: MoodboardElement) =>
      a.x !== b.x ||
      a.y !== b.y ||
      a.width !== b.width ||
      a.height !== b.height ||
      a.rotation !== b.rotation ||
      a.zIndex !== b.zIndex ||
      JSON.stringify(a.content) !== JSON.stringify(b.content);
    const toDelete = cur.filter((e) => !tgtMap.has(e.id)).map((e) => e.id);
    const toInsert = target.filter((e) => !curMap.has(e.id));
    const toUpdate = target.filter((e) => {
      const c = curMap.get(e.id);
      return c && changed(c, e);
    });

    try {
      await Promise.all([
        toDelete.length ? api.remove(toDelete) : null,
        toInsert.length ? api.insert(toInsert) : null,
        toUpdate.length ? api.update(toUpdate.map(rowFor)) : null,
      ]);
    } catch (err) {
      notifyError(err, "Gagal sinkronisasi urungkan/ulangi");
      fetchElements();
    }
    gcImages();
  }

  // ─── Bersih-bersih file unggahan ───────────────────────────────────
  // Hapus gambar unggahan yang tidak dirujuk lagi oleh kanvas, riwayat, atau
  // clipboard. Backend hanya menghapus file miliknya sendiri; URL luar diabaikan.
  function gcImages() {
    const referenced = new Set<string>();
    const add = (arr: { type: string; content: unknown }[]) =>
      arr.forEach((e) => {
        const u = imageUrlOf(e);
        if (u) referenced.add(u);
      });
    add(elementsRef.current);
    undoRef.current.forEach(add);
    redoRef.current.forEach(add);
    add(clipboardRef.current);
    const orphans = Array.from(knownUrls.current).filter((u) => !referenced.has(u));
    if (!orphans.length) return;
    orphans.forEach((u) => knownUrls.current.delete(u));
    adminMutate(`${API}/images/delete`, "POST", token, onUnauthorized, { urls: orphans }).catch(() => undefined);
  }

  // ─── Salin / tempel / duplikat ─────────────────────────────────────
  function copySelected() {
    const sel = selectedIdsRef.current;
    if (!sel.size) return;
    clipboardRef.current = elementsRef.current
      .filter((e) => sel.has(e.id))
      .map(({ type, x, y, width, height, rotation, content }) => ({ type, x, y, width, height, rotation, content }));
    pasteCount.current = 0;
  }

  async function pasteElements() {
    if (!clipboardRef.current.length) return;
    recordHistory();
    pasteCount.current += 1;
    const off = 24 * pasteCount.current;
    const baseZ = elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const rows: MoodboardElement[] = clipboardRef.current.map((c, i) => ({
      ...c,
      id: uuid(),
      x: c.x + off,
      y: c.y + off,
      zIndex: baseZ + 1 + i,
    }));
    setElements((prev) => [...prev, ...rows]);
    setSelectedIds(new Set(rows.map((r) => r.id)));
    rows.forEach((r) => {
      const u = imageUrlOf(r);
      if (u) knownUrls.current.add(u);
    });
    try {
      await api.insert(rows);
    } catch (err) {
      notifyError(err, "Gagal menempel");
      fetchElements();
    }
  }

  function duplicateSelected() {
    if (!selectedIdsRef.current.size) return;
    copySelected();
    pasteElements();
  }

  // ─── Geometri ──────────────────────────────────────────────────────
  function centerWorld(w: number, h: number) {
    const rect = viewportRef.current?.getBoundingClientRect();
    const vw = rect?.width ?? 800;
    const vh = rect?.height ?? 500;
    const cx = (vw / 2 - view.panX) / view.zoom;
    const cy = (vh / 2 - view.panY) / view.zoom;
    const jitter = () => (Math.random() - 0.5) * 40;
    return { x: cx - w / 2 + jitter(), y: cy - h / 2 + jitter() };
  }

  function zoomBy(factor: number) {
    const rect = viewportRef.current?.getBoundingClientRect();
    const cx = (rect?.width ?? 0) / 2;
    const cy = (rect?.height ?? 0) / 2;
    const wx = (cx - view.panX) / view.zoom;
    const wy = (cy - view.panY) / view.zoom;
    const next = clampZoom(view.zoom * factor);
    setView({ panX: cx - wx * next, panY: cy - wy * next, zoom: next });
  }

  // ─── Tambah / ubah ─────────────────────────────────────────────────
  async function createElement(type: ElementType, content: ElementContent, centerAt?: { x: number; y: number }) {
    recordHistory();
    const def = defaultElement(type);
    const pos = centerAt
      ? { x: centerAt.x - def.width / 2, y: centerAt.y - def.height / 2 }
      : centerWorld(def.width, def.height);
    const el: MoodboardElement = {
      id: uuid(),
      type,
      ...pos,
      width: def.width,
      height: def.height,
      rotation: 0,
      zIndex: elementsRef.current.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1,
      content,
    };
    setElements((prev) => [...prev, el]);
    setSelectedIds(new Set([el.id]));
    const u = imageUrlOf(el);
    if (u) knownUrls.current.add(u);
    try {
      await api.insert([el]);
    } catch (err) {
      dropLastHistory();
      setElements((prev) => prev.filter((e) => e.id !== el.id));
      notifyError(err, "Gagal menambah");
    }
  }

  function handleAdd(type: ElementType) {
    // Gambar perlu URL atau unggahan dulu → buka modal mode "tambah"
    if (type === "image") setModal({ type, content: defaultElement(type).content, targetId: null });
    else createElement(type, defaultElement(type).content);
  }

  async function uploadImage(file: File): Promise<string | null> {
    if (!file.type.startsWith("image/")) {
      setToast({ type: "error", message: "File harus berupa gambar." });
      return null;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setToast({ type: "error", message: "Ukuran gambar maksimal 5 MB." });
      return null;
    }
    try {
      const form = new FormData();
      form.append("image", file);
      const { url } = await apiFetch<{ url: string }>(`${API}/images`, { method: "POST", body: form, token });
      knownUrls.current.add(url);
      return url;
    } catch (err) {
      if (err instanceof ApiError && err.isUnauthorized) {
        onUnauthorized();
        return null;
      }
      notifyError(err, "Gagal mengunggah");
      return null;
    }
  }

  // File gambar dijatuhkan ke kanvas → unggah lalu taruh di titik jatuh
  async function handleDropImage(file: File, world: { x: number; y: number }) {
    const url = await uploadImage(file);
    if (url) createElement("image", { url }, world);
  }

  const openEdit = (el: MoodboardElement) => setModal({ type: el.type, content: el.content, targetId: el.id });

  async function handleSave(content: ElementContent) {
    if (!modal) return;
    if (modal.targetId === null) {
      setModal(null);
      await createElement(modal.type, content);
      return;
    }
    const id = modal.targetId;
    setSaving(true);
    recordHistory();
    const prev = elementsRef.current.find((e) => e.id === id)?.content;
    setElements((list) => list.map((e) => (e.id === id ? { ...e, content } : e)));
    try {
      await api.update([{ id, content }]);
    } catch (err) {
      dropLastHistory();
      if (prev) setElements((list) => list.map((e) => (e.id === id ? { ...e, content: prev } : e)));
      setSaving(false);
      notifyError(err, "Gagal menyimpan");
      return;
    }
    setSaving(false);
    const u = imageUrlOf({ type: modal.type, content });
    if (u) knownUrls.current.add(u);
    // File lama yang diganti tetap disimpan selama masih ada di riwayat
    gcImages();
    setModal(null);
    setToast({ type: "success", message: "Tersimpan." });
  }

  // Ubah ukuran/rotasi langsung (lokal saja)
  function updateGeometry(id: string, geo: Geometry) {
    setElements((prev) => prev.map((e) => (e.id === id ? { ...e, ...geo } : e)));
  }

  // Simpan ukuran/rotasi saat gestur selesai
  async function commitGeometry(id: string, geo: Geometry) {
    commitHistory();
    try {
      await api.update([{ id, ...geo }]);
    } catch (err) {
      notifyError(err, "Gagal menyimpan ukuran");
      fetchElements();
    }
  }

  // ─── Seleksi ───────────────────────────────────────────────────────
  function handleSelect(id: string, additive: boolean) {
    setSelectedIds((prev) => {
      if (additive) {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }
      // Klik biasa: pertahankan multi-seleksi (agar tarik menggeser seluruh grup)
      if (prev.has(id) && prev.size > 1) return prev;
      return new Set([id]);
    });
  }
  const clearSelection = () => setSelectedIds((prev) => (prev.size ? new Set() : prev));
  const marqueeSelect = (ids: string[], additive: boolean) =>
    setSelectedIds((prev) => (additive ? new Set(Array.from(prev).concat(ids)) : new Set(ids)));
  const selectAll = () => setSelectedIds(new Set(elementsRef.current.map((e) => e.id)));

  // ─── Geser grup ────────────────────────────────────────────────────
  function handleMoveStart(id: string) {
    const sel = selectedIdsRef.current;
    const group = sel.has(id) ? sel : new Set([id]);
    const snap = new Map<string, { x: number; y: number }>();
    for (const el of elementsRef.current) if (group.has(el.id)) snap.set(el.id, { x: el.x, y: el.y });
    moveSnapshot.current = snap;
    moveDelta.current = { dx: 0, dy: 0 };
    beginHistory();
  }

  function handleMove(dx: number, dy: number) {
    const snap = moveSnapshot.current;
    if (!snap) return;
    moveDelta.current = { dx, dy };
    setElements((prev) =>
      prev.map((e) => {
        const o = snap.get(e.id);
        return o ? { ...e, x: o.x + dx, y: o.y + dy } : e;
      }),
    );
  }

  async function handleMoveEnd() {
    const snap = moveSnapshot.current;
    const { dx, dy } = moveDelta.current;
    moveSnapshot.current = null;
    if (!snap || (dx === 0 && dy === 0)) {
      pendingHist.current = null; // tidak bergerak → buang snapshot
      return;
    }
    commitHistory();
    try {
      await api.update(Array.from(snap).map(([id, o]) => ({ id, x: o.x + dx, y: o.y + dy })));
    } catch (err) {
      notifyError(err, "Gagal menyimpan posisi");
      fetchElements();
    }
  }

  // ─── Urutan tumpukan ───────────────────────────────────────────────
  async function setZIndex(id: string, zIndex: number) {
    setElements((prev) => prev.map((e) => (e.id === id ? { ...e, zIndex } : e)));
    try {
      await api.update([{ id, zIndex }]);
    } catch (err) {
      notifyError(err, "Gagal mengatur urutan");
      fetchElements();
    }
  }

  function bringToFront(id: string) {
    const el = elements.find((e) => e.id === id);
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
    if (!el || el.zIndex === maxZ) return;
    recordHistory();
    setZIndex(id, maxZ + 1);
  }

  function sendToBack(id: string) {
    const el = elements.find((e) => e.id === id);
    const minZ = elements.reduce((m, e) => Math.min(m, e.zIndex), 0);
    if (!el || el.zIndex === minZ) return;
    recordHistory();
    setZIndex(id, minZ - 1);
  }

  // ─── Hapus ─────────────────────────────────────────────────────────
  async function deleteElements(ids: string[]) {
    if (!ids.length) return;
    recordHistory();
    const idSet = new Set(ids);
    setElements((prev) => prev.filter((e) => !idSet.has(e.id)));
    setSelectedIds((prev) => new Set(Array.from(prev).filter((id) => !idSet.has(id))));
    try {
      await api.remove(ids);
    } catch (err) {
      dropLastHistory();
      notifyError(err, "Gagal menghapus");
      fetchElements();
      return;
    }
    // Gambar terhapus masih bisa dikembalikan lewat urungkan, jadi file-nya baru
    // dihapus saat tidak dirujuk lagi oleh keadaan apa pun
    gcImages();
    setToast({ type: "success", message: ids.length > 1 ? `${ids.length} elemen dihapus.` : "Elemen dihapus." });
  }

  // Pintasan keyboard (diabaikan saat mengetik atau modal terbuka):
  //  Cmd/Ctrl+A pilih semua · Cmd/Ctrl+Z urungkan · Shift+Z / Y ulangi
  //  Cmd/Ctrl+C salin · Cmd/Ctrl+D duplikat · V pilih · H tangan
  //  Delete/Backspace hapus · Esc keluar layar penuh / batal pilih
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (modal) return; // modal menangani Esc sendiri
      const t = e.target as HTMLElement;
      const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && !typing) {
        const k = e.key.toLowerCase();
        if (k === "a") {
          e.preventDefault();
          return selectAll();
        }
        if (k === "z") {
          e.preventDefault();
          return e.shiftKey ? redo() : undo();
        }
        if (k === "y") {
          e.preventDefault();
          return redo();
        }
        if (k === "c") return copySelected();
        if (k === "d") {
          e.preventDefault();
          return duplicateSelected();
        }
      }
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === "v" || e.key === "V") return setTool("select");
        if (e.key === "h" || e.key === "H") return setTool("pan");
      }
      if (e.key === "Escape") {
        if (fullscreen) setFullscreen(false);
        else clearSelection();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && !typing && selectedIds.size) {
        e.preventDefault();
        deleteElements(Array.from(selectedIds));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, modal, fullscreen, elements]);

  // Kunci scroll halaman saat layar penuh
  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [fullscreen]);

  // Tempel gambar dari clipboard OS → unggah & taruh di kanvas; tanpa gambar →
  // tempel elemen moodboard yang disalin. Disimpan di ref agar satu listener
  // window selalu menjalankan logika terbaru.
  const pasteHandler = useRef<(e: ClipboardEvent) => void>(() => {});
  useEffect(() => {
    pasteHandler.current = (e: ClipboardEvent) => {
      if (modal) return;
      const a = document.activeElement as HTMLElement | null;
      if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable)) return;
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        uploadImage(file).then((url) => {
          if (url) createElement("image", { url });
        });
        return;
      }
      if (clipboardRef.current.length) {
        e.preventDefault();
        pasteElements();
      }
    };
  });
  useEffect(() => {
    const fn = (e: ClipboardEvent) => pasteHandler.current(e);
    window.addEventListener("paste", fn);
    return () => window.removeEventListener("paste", fn);
  }, []);

  // Notifikasi hilang sendiri
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Moodboard"
        description="Kumpulkan inspirasi di kanvas bersama — seret, ubah ukuran, putar, perbesar"
      />

      <div className={fullscreen ? "fixed inset-0 z-[45] flex flex-col gap-3 bg-paper p-3 sm:p-4" : "space-y-3"}>
        <Toolbar
          onAdd={handleAdd}
          zoom={view.zoom}
          fullscreen={fullscreen}
          tool={tool}
          onToolChange={setTool}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          onUndo={undo}
          onRedo={redo}
          selectedCount={selectedIds.size}
          onClearSelection={clearSelection}
          onDeleteSelected={() => deleteElements(Array.from(selectedIds))}
          onDuplicateSelected={duplicateSelected}
          onZoomIn={() => zoomBy(1.2)}
          onZoomOut={() => zoomBy(1 / 1.2)}
          onZoomReset={() => setView({ panX: 0, panY: 0, zoom: 1 })}
          onToggleFullscreen={() => setFullscreen((f) => !f)}
        />

        <div className={fullscreen ? "relative min-h-0 flex-1" : "relative"}>
          <MoodboardCanvas
            viewportRef={viewportRef}
            elements={elements}
            selectedIds={selectedIds}
            fullscreen={fullscreen}
            tool={tool}
            view={view}
            onViewChange={setView}
            onDropImage={handleDropImage}
            onSelect={handleSelect}
            onClearSelection={clearSelection}
            onMarquee={marqueeSelect}
            onChange={updateGeometry}
            onCommit={commitGeometry}
            onTransformStart={beginHistory}
            onMoveStart={handleMoveStart}
            onMove={handleMove}
            onMoveEnd={handleMoveEnd}
            onEdit={openEdit}
            onDelete={(id) => deleteElements([id])}
            onBringToFront={bringToFront}
            onSendToBack={sendToBack}
          />
          {loaded && elements.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="px-6 text-center">
                <p className="font-display text-xl text-olive/55">Kanvas masih kosong</p>
                <p className="mt-1 font-serif text-base italic text-olive/45">
                  Tambahkan gambar, catatan, warna, atau bentuk dari toolbar di atas.
                </p>
              </div>
            </div>
          )}
        </div>

        <p className="hidden font-sans text-[11px] text-olive/40 lg:block">
          Seret area kosong untuk memilih beberapa elemen · scroll untuk menggeser · Ctrl/Cmd + scroll untuk zoom ·
          ketuk dua kali elemen untuk mengubah · Ctrl/Cmd+C/V/D salin, tempel, duplikat
        </p>
      </div>

      <AnimatePresence>
        {modal && (
          <ElementModal
            key={modal.targetId ?? `new-${modal.type}`}
            type={modal.type}
            initial={modal.content}
            isNew={modal.targetId === null}
            saving={saving}
            onUpload={uploadImage}
            onClose={() => setModal(null)}
            onSave={handleSave}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            role="status"
            className={`fixed bottom-5 left-1/2 z-[60] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 font-sans text-xs shadow-lg ${
              toast.type === "success" ? "bg-olive text-ivory-light" : "bg-petal text-blossom-dark ring-1 ring-blossom/30"
            }`}
          >
            {toast.type === "success" ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
