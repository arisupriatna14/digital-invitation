"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import CanvasElement from "./CanvasElement";
import { PALETTE, clampZoom, type CanvasTool, type Geometry, type MoodboardElement, type View } from "./lib";

interface Props {
  viewportRef: RefObject<HTMLDivElement>;
  elements: MoodboardElement[];
  selectedIds: Set<string>;
  fullscreen: boolean;
  tool: CanvasTool;
  view: View;
  onViewChange: (view: View) => void;
  onDropImage: (file: File, world: { x: number; y: number }) => void;
  onSelect: (id: string, additive: boolean) => void;
  onClearSelection: () => void;
  onMarquee: (ids: string[], additive: boolean) => void;
  onChange: (id: string, geo: Geometry) => void;
  onCommit: (id: string, geo: Geometry) => void;
  onTransformStart: () => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onMoveEnd: () => void;
  onEdit: (element: MoodboardElement) => void;
  onDelete: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
}

export default function MoodboardCanvas({
  viewportRef,
  elements,
  selectedIds,
  fullscreen,
  tool,
  view,
  onViewChange,
  onDropImage,
  onSelect,
  onClearSelection,
  onMarquee,
  ...elementHandlers
}: Props) {
  const gesture = useRef<"pan" | "marquee" | "pinch" | null>(null);
  const pan = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const marqueeStart = useRef<{ x: number; y: number } | null>(null);
  const marqueeCur = useRef<{ x: number; y: number } | null>(null);
  const marqueeAdditive = useRef(false);
  // Posisi jari/pointer aktif (per pointerId) untuk pinch-zoom
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinch = useRef<{ dist: number; mid: { x: number; y: number }; view: View } | null>(null);
  const [panning, setPanning] = useState(false);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [dropping, setDropping] = useState(false);

  // View terbaru di ref agar listener wheel native selalu membaca nilai segar
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  // Listener wheel non-pasif agar bisa preventDefault (zoom ke arah kursor)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const { panX, panY, zoom } = viewRef.current;
      // Pinch trackpad / Ctrl-Cmd + scroll → zoom ke kursor; scroll biasa → geser
      if (e.ctrlKey || e.metaKey) {
        const rect = el!.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const wx = (px - panX) / zoom;
        const wy = (py - panY) / zoom;
        const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        const next = clampZoom(zoom * Math.exp(-delta * 0.0012));
        onViewChange({ panX: px - wx * next, panY: py - wy * next, zoom: next });
      } else {
        const dx = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        onViewChange({ panX: panX - dx, panY: panY - dy, zoom });
      }
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [viewportRef, onViewChange]);

  function localPoint(e: React.PointerEvent) {
    const rect = viewportRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // (Ulang) jangkarkan pinch ke dua pointer saat ini
  function startPinch() {
    const pts = Array.from(pointers.current.values());
    if (pts.length < 2) return;
    const rect = viewportRef.current!.getBoundingClientRect();
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
    const mid = { x: (pts[0].x + pts[1].x) / 2 - rect.left, y: (pts[0].y + pts[1].y) / 2 - rect.top };
    pinch.current = { dist, mid, view: viewRef.current };
  }

  function updatePinch() {
    const p = pinch.current;
    if (!p) return;
    const pts = Array.from(pointers.current.values());
    if (pts.length < 2) return;
    const rect = viewportRef.current!.getBoundingClientRect();
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
    const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
    const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
    const next = clampZoom(p.view.zoom * (dist / p.dist));
    // Titik dunia di bawah titik tengah awal tetap di bawah titik tengah sekarang
    const wx = (p.mid.x - p.view.panX) / p.view.zoom;
    const wy = (p.mid.y - p.view.panY) / p.view.zoom;
    onViewChange({ panX: midX - wx * next, panY: midY - wy * next, zoom: next });
  }

  // Pointer di area kosong. Dua jari → pinch-zoom. Satu pointer: geser bila alat
  // Tangan aktif / tombol tengah mouse; selain itu tarik kotak seleksi (Shift menambah).
  function beginCanvasGesture(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size >= 2) {
      pan.current = null;
      setPanning(false);
      marqueeStart.current = null;
      marqueeCur.current = null;
      setMarquee(null);
      gesture.current = "pinch";
      startPinch();
      return;
    }

    if (tool === "pan" || e.button === 1) {
      e.preventDefault();
      gesture.current = "pan";
      pan.current = { startX: e.clientX, startY: e.clientY, origX: view.panX, origY: view.panY };
      setPanning(true);
    } else {
      const p = localPoint(e);
      gesture.current = "marquee";
      marqueeStart.current = p;
      marqueeCur.current = p;
      marqueeAdditive.current = e.shiftKey;
      setMarquee({ x: p.x, y: p.y, w: 0, h: 0 });
    }
  }

  function onCanvasMove(e: React.PointerEvent) {
    const tracked = pointers.current.get(e.pointerId);
    if (tracked) {
      tracked.x = e.clientX;
      tracked.y = e.clientY;
    }
    if (gesture.current === "pinch") {
      updatePinch();
    } else if (gesture.current === "pan") {
      const p = pan.current;
      if (!p) return;
      onViewChange({ ...viewRef.current, panX: p.origX + (e.clientX - p.startX), panY: p.origY + (e.clientY - p.startY) });
    } else if (gesture.current === "marquee") {
      const s = marqueeStart.current!;
      const c = localPoint(e);
      marqueeCur.current = c;
      setMarquee({ x: Math.min(s.x, c.x), y: Math.min(s.y, c.y), w: Math.abs(c.x - s.x), h: Math.abs(c.y - s.y) });
    }
  }

  function endCanvasGesture(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    pointers.current.delete(e.pointerId);

    if (gesture.current === "pinch") {
      if (pointers.current.size >= 2) {
        startPinch();
      } else {
        pinch.current = null;
        gesture.current = null;
        setPanning(false);
      }
      return;
    }
    if (gesture.current === "pan") {
      pan.current = null;
      setPanning(false);
    } else if (gesture.current === "marquee") {
      commitMarquee();
      marqueeStart.current = null;
      marqueeCur.current = null;
      setMarquee(null);
    }
    gesture.current = null;
  }

  function commitMarquee() {
    const s = marqueeStart.current;
    const c = marqueeCur.current;
    if (!s || !c) return;
    const additive = marqueeAdditive.current;
    const mx1 = Math.min(s.x, c.x);
    const mx2 = Math.max(s.x, c.x);
    const my1 = Math.min(s.y, c.y);
    const my2 = Math.max(s.y, c.y);
    // Klik tanpa tarik: klik biasa membatalkan pilihan; Shift-klik mempertahankan
    if (mx2 - mx1 < 4 && my2 - my1 < 4) {
      if (!additive) onClearSelection();
      return;
    }
    const { panX, panY, zoom } = view;
    const ids = elements
      .filter((el) => {
        const left = panX + el.x * zoom;
        const top = panY + el.y * zoom;
        const right = left + el.width * zoom;
        const bottom = top + el.height * zoom;
        return !(right < mx1 || left > mx2 || bottom < my1 || top > my2);
      })
      .map((el) => el.id);
    if (additive) {
      if (ids.length) onMarquee(ids, true);
    } else {
      onMarquee(ids, false);
    }
  }

  function onDragOver(e: React.DragEvent) {
    if (Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      setDropping(true);
    }
  }

  function onDrop(e: React.DragEvent) {
    setDropping(false);
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/"));
    if (!file) return;
    e.preventDefault();
    const rect = viewportRef.current!.getBoundingClientRect();
    onDropImage(file, {
      x: (e.clientX - rect.left - view.panX) / view.zoom,
      y: (e.clientY - rect.top - view.panY) / view.zoom,
    });
  }

  return (
    <div
      ref={viewportRef}
      onPointerDown={beginCanvasGesture}
      onPointerMove={onCanvasMove}
      onPointerUp={endCanvasGesture}
      onPointerCancel={endCanvasGesture}
      onDragOver={onDragOver}
      onDragLeave={() => setDropping(false)}
      onDrop={onDrop}
      className={`relative w-full touch-none overflow-hidden rounded-2xl border transition-colors ${
        dropping ? "border-moss ring-4 ring-moss/15" : "border-olive/10"
      } ${fullscreen ? "h-full" : "h-[calc(100svh-330px)] min-h-[380px] lg:h-[calc(100svh-270px)] lg:min-h-[460px]"}`}
      style={{
        background: PALETTE.paper,
        cursor: panning ? "grabbing" : tool === "pan" ? "grab" : "crosshair",
        backgroundImage: `radial-gradient(${PALETTE.line} ${Math.max(1, view.zoom)}px, transparent ${Math.max(1, view.zoom)}px)`,
        backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px`,
        backgroundPosition: `${view.panX}px ${view.panY}px`,
      }}
    >
      <div
        className="absolute left-0 top-0"
        style={{ transform: `translate(${view.panX}px, ${view.panY}px) scale(${view.zoom})`, transformOrigin: "0 0" }}
      >
        {elements.map((el) => (
          <CanvasElement
            key={el.id}
            element={el}
            selected={selectedIds.has(el.id)}
            soleSelected={selectedIds.size === 1 && selectedIds.has(el.id)}
            zoom={view.zoom}
            onSelect={onSelect}
            {...elementHandlers}
          />
        ))}
      </div>

      {/* Kotak seleksi (koordinat layar) */}
      {marquee && (
        <div
          className="pointer-events-none absolute rounded-sm border-[1.5px] border-moss bg-moss/10"
          style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }}
        />
      )}
    </div>
  );
}
