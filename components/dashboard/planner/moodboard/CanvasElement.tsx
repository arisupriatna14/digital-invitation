"use client";

import { useRef, useState } from "react";
import { BringToFront, ImageOff, Pencil, RotateCw, SendToBack, Trash2 } from "lucide-react";
import {
  MIN_SIZE,
  PALETTE,
  type ColorContent,
  type Geometry,
  type ImageContent,
  type MoodboardElement,
  type NoteContent,
  type ShapeContent,
} from "./lib";

interface Props {
  element: MoodboardElement;
  selected: boolean;
  /** Terpilih DAN satu-satunya → tampilkan kontrol, pegangan ubah ukuran & putar */
  soleSelected: boolean;
  zoom: number;
  onSelect: (id: string, additive: boolean) => void;
  /** Ubah ukuran/rotasi langsung (lokal, belum disimpan) */
  onChange: (id: string, geo: Geometry) => void;
  /** Simpan ukuran/rotasi saat gestur selesai */
  onCommit: (id: string, geo: Geometry) => void;
  /** Catat riwayat di awal ubah ukuran / putar */
  onTransformStart: () => void;
  onMoveStart: (id: string) => void;
  onMove: (dx: number, dy: number) => void;
  onMoveEnd: () => void;
  onEdit: (element: MoodboardElement) => void;
  onDelete: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
}

type Gesture =
  | { mode: "move"; startX: number; startY: number }
  | { mode: "resize"; startX: number; startY: number; orig: Geometry; last: Geometry }
  | { mode: "rotate"; cx: number; cy: number; startAngle: number; orig: Geometry; last: Geometry };

const geometryOf = (e: MoodboardElement): Geometry => ({
  x: e.x,
  y: e.y,
  width: e.width,
  height: e.height,
  rotation: e.rotation,
});

const RAD = 180 / Math.PI;
/** Lapisan kontrol elemen terpilih, di atas semua elemen */
const OVERLAY_Z = 1_000_000;

export default function CanvasElement({
  element,
  selected,
  soleSelected,
  zoom,
  onSelect,
  onChange,
  onCommit,
  onTransformStart,
  onMoveStart,
  onMove,
  onMoveEnd,
  onEdit,
  onDelete,
  onBringToFront,
  onSendToBack,
}: Props) {
  const gesture = useRef<Gesture | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [imgError, setImgError] = useState(false);
  const [dragging, setDragging] = useState(false);

  function beginMove(e: React.PointerEvent) {
    e.stopPropagation(); // jangan biarkan kanvas memulai geser / batal pilih
    onSelect(element.id, e.shiftKey || e.metaKey || e.ctrlKey);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    gesture.current = { mode: "move", startX: e.clientX, startY: e.clientY };
    setDragging(true);
    onMoveStart(element.id);
  }

  function beginResize(e: React.PointerEvent) {
    e.stopPropagation();
    onSelect(element.id, false);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const geo = geometryOf(element);
    gesture.current = { mode: "resize", startX: e.clientX, startY: e.clientY, orig: geo, last: geo };
    onTransformStart();
  }

  function beginRotate(e: React.PointerEvent) {
    e.stopPropagation();
    onSelect(element.id, false);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    // Pusat kotak di layar tetap sama walau diputar → aman memakai bounding box
    const r = boxRef.current!.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const geo = geometryOf(element);
    gesture.current = {
      mode: "rotate",
      cx,
      cy,
      startAngle: Math.atan2(e.clientY - cy, e.clientX - cx) * RAD,
      orig: geo,
      last: geo,
    };
    onTransformStart();
  }

  function onPointerMove(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g) return;
    if (g.mode === "move") {
      // Geser grup diurus halaman; cukup laporkan selisih kumulatif
      onMove((e.clientX - g.startX) / zoom, (e.clientY - g.startY) / zoom);
    } else if (g.mode === "resize") {
      // Proyeksikan gerakan ke sumbu elemen yang sudah diputar
      const dx = (e.clientX - g.startX) / zoom;
      const dy = (e.clientY - g.startY) / zoom;
      const t = g.orig.rotation / RAD;
      const lx = dx * Math.cos(t) + dy * Math.sin(t);
      const ly = -dx * Math.sin(t) + dy * Math.cos(t);
      g.last = {
        ...g.orig,
        width: Math.max(MIN_SIZE, g.orig.width + lx),
        height: Math.max(MIN_SIZE, g.orig.height + ly),
      };
      onChange(element.id, g.last);
    } else {
      const angle = Math.atan2(e.clientY - g.cy, e.clientX - g.cx) * RAD;
      let rotation = g.orig.rotation + (angle - g.startAngle);
      // Shift = kunci ke kelipatan 15°
      if (e.shiftKey) rotation = Math.round(rotation / 15) * 15;
      rotation = Math.round((((rotation % 360) + 360) % 360) * 10) / 10;
      g.last = { ...g.orig, rotation };
      onChange(element.id, g.last);
    }
  }

  function endGesture(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g) return;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    gesture.current = null;
    setDragging(false);
    if (g.mode === "move") {
      onMoveEnd();
      return;
    }
    const { orig: o, last: l } = g;
    if (o.width !== l.width || o.height !== l.height || o.rotation !== l.rotation) onCommit(element.id, l);
  }

  const handlers = { onPointerMove, onPointerUp: endGesture, onPointerCancel: endGesture };
  // Tombol kontrol tidak ikut diskalakan zoom agar tetap mudah disentuh
  const controlScale = 1 / zoom;

  const box = {
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.height,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
  };

  return (
    <>
      <div
        ref={boxRef}
        className="absolute touch-none select-none"
        style={{
          ...box,
          zIndex: element.zIndex,
          cursor: dragging ? "grabbing" : "grab",
          outline: selected ? `${2 / zoom}px solid ${PALETTE.moss}` : "none",
          outlineOffset: 3 / zoom,
          borderRadius: element.type === "image" || element.type === "shape" ? 14 : 10,
        }}
        onPointerDown={beginMove}
        {...handlers}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onEdit(element);
        }}
      >
        <ElementBody element={element} imgError={imgError} setImgError={setImgError} />
      </div>

      {/* Kontrol & pegangan digambar di lapisan teratas agar tidak tertutup elemen lain */}
      {soleSelected && (
        <div className="pointer-events-none absolute" style={{ ...box, zIndex: OVERLAY_Z }}>
          <div
            className="pointer-events-auto absolute right-0 flex gap-1 rounded-full bg-ivory-light/95 p-1 shadow-md ring-1 ring-olive/10"
            style={{ bottom: "100%", marginBottom: 8 / zoom, transform: `scale(${controlScale})`, transformOrigin: "bottom right" }}
          >
            <ControlButton title="Pindah ke belakang" onClick={() => onSendToBack(element.id)}>
              <SendToBack size={14} />
            </ControlButton>
            <ControlButton title="Pindah ke depan" onClick={() => onBringToFront(element.id)}>
              <BringToFront size={14} />
            </ControlButton>
            <ControlButton title="Ubah" onClick={() => onEdit(element)}>
              <Pencil size={14} />
            </ControlButton>
            <ControlButton title="Hapus" danger onClick={() => onDelete(element.id)}>
              <Trash2 size={14} />
            </ControlButton>
          </div>

          {/* Pegangan putar (bawah tengah, agar tidak bertumpuk dengan kontrol di atas) */}
          <div
            onPointerDown={beginRotate}
            {...handlers}
            title="Putar (Shift = kelipatan 15°)"
            className="pointer-events-auto absolute left-1/2 flex touch-none items-center justify-center rounded-full bg-white text-moss shadow ring-2 ring-moss"
            style={{
              bottom: -36 / zoom,
              width: 24,
              height: 24,
              marginLeft: -12,
              transform: `scale(${controlScale})`,
              cursor: "grab",
            }}
          >
            <RotateCw size={13} />
          </div>

          {/* Pegangan ubah ukuran (kanan bawah) */}
          <div
            onPointerDown={beginResize}
            {...handlers}
            title="Ubah ukuran"
            className="pointer-events-auto absolute touch-none rounded-md border-2 border-white bg-moss shadow"
            style={{
              right: -9,
              bottom: -9,
              width: 18,
              height: 18,
              transform: `scale(${controlScale})`,
              transformOrigin: "top left",
              cursor: "nwse-resize",
            }}
          />
        </div>
      )}
    </>
  );
}

function ControlButton({
  title,
  danger,
  onClick,
  children,
}: {
  title: string;
  danger?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex h-7 w-7 items-center justify-center rounded-full text-olive/60 transition ${
        danger
          ? "[@media(hover:hover)]:hover:bg-red-50 [@media(hover:hover)]:hover:text-red-600"
          : "[@media(hover:hover)]:hover:bg-moss [@media(hover:hover)]:hover:text-ivory-light"
      }`}
    >
      {children}
    </button>
  );
}

function ElementBody({
  element,
  imgError,
  setImgError,
}: {
  element: MoodboardElement;
  imgError: boolean;
  setImgError: (v: boolean) => void;
}) {
  const content = element.content as unknown;

  if (element.type === "image") {
    const { url } = content as ImageContent;
    if (!url || imgError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-[14px] border-2 border-dashed border-olive/15 bg-ivory text-olive/45">
          <ImageOff size={20} />
          <span className="px-2 text-center font-sans text-[11px]">
            {url ? "Gambar gagal dimuat" : "Ketuk dua kali untuk menambah gambar"}
          </span>
        </div>
      );
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        draggable={false}
        onError={() => setImgError(true)}
        className="pointer-events-none h-full w-full rounded-[14px] object-cover shadow-sm"
      />
    );
  }

  if (element.type === "note") {
    const { text, bg } = content as NoteContent;
    return (
      <div
        className="h-full w-full overflow-hidden rounded-[10px] p-3.5 shadow-[0_6px_16px_-8px_rgba(53,58,32,0.35)]"
        style={{ background: bg, color: PALETTE.olive }}
      >
        <p className="whitespace-pre-wrap break-words font-serif text-[17px] italic leading-snug">{text}</p>
      </div>
    );
  }

  if (element.type === "color") {
    const { hex } = content as ColorContent;
    return (
      <div className="flex h-full w-full flex-col overflow-hidden rounded-[10px] bg-white shadow-sm ring-1 ring-olive/10">
        <div className="flex-1" style={{ background: hex }} />
        <span className="py-1 text-center font-sans text-[10px] uppercase tracking-wide text-olive/55">{hex}</span>
      </div>
    );
  }

  const { kind, fill, stroke } = content as ShapeContent;
  return (
    <div
      className="h-full w-full"
      style={{ background: fill, border: `2px solid ${stroke}`, borderRadius: kind === "circle" ? "9999px" : 14 }}
    />
  );
}
