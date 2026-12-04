"use client";

import {
  Copy,
  Hand,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  MousePointer2,
  Palette,
  Redo2,
  Square,
  StickyNote,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import type { CanvasTool, ElementType } from "./lib";

interface Props {
  onAdd: (type: ElementType) => void;
  zoom: number;
  fullscreen: boolean;
  tool: CanvasTool;
  onToolChange: (tool: CanvasTool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  selectedCount: number;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onToggleFullscreen: () => void;
}

const ADD_BUTTONS: { type: ElementType; label: string; icon: LucideIcon }[] = [
  { type: "image", label: "Gambar", icon: ImageIcon },
  { type: "note", label: "Catatan", icon: StickyNote },
  { type: "color", label: "Warna", icon: Palette },
  { type: "shape", label: "Bentuk", icon: Square },
];

/** Grup tombol berbentuk pil. */
function Group({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-center gap-0.5 rounded-full border border-olive/10 bg-ivory-light p-1 shadow-[0_1px_2px_rgba(53,58,32,0.04)] ${className}`}>
      {children}
    </div>
  );
}

function IconButton({
  title,
  active,
  disabled,
  danger,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition disabled:opacity-30 disabled:hover:bg-transparent sm:h-8 sm:w-8 ${
        active
          ? "bg-moss text-ivory-light"
          : danger
            ? "text-olive/60 [@media(hover:hover)]:hover:bg-red-50 [@media(hover:hover)]:hover:text-red-600"
            : "text-olive/65 active:bg-olive/10 [@media(hover:hover)]:hover:bg-olive/[0.07] [@media(hover:hover)]:hover:text-olive"
      }`}
    >
      {children}
    </button>
  );
}

export default function Toolbar({
  onAdd,
  zoom,
  fullscreen,
  tool,
  onToolChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  selectedCount,
  onClearSelection,
  onDeleteSelected,
  onDuplicateSelected,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onToggleFullscreen,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {/* Alat: pilih (kotak seleksi) vs tangan (geser kanvas) */}
      <Group>
        <IconButton title="Pilih / seleksi (V)" active={tool === "select"} onClick={() => onToolChange("select")}>
          <MousePointer2 size={15} />
        </IconButton>
        <IconButton title="Geser kanvas (H)" active={tool === "pan"} onClick={() => onToolChange("pan")}>
          <Hand size={15} />
        </IconButton>
      </Group>

      <Group>
        <IconButton title="Urungkan (Ctrl/Cmd+Z)" disabled={!canUndo} onClick={onUndo}>
          <Undo2 size={15} />
        </IconButton>
        <IconButton title="Ulangi (Ctrl/Cmd+Shift+Z)" disabled={!canRedo} onClick={onRedo}>
          <Redo2 size={15} />
        </IconButton>
      </Group>

      {/* Tambah elemen */}
      <Group>
        {ADD_BUTTONS.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            onClick={() => onAdd(type)}
            title={`Tambah ${label.toLowerCase()}`}
            aria-label={`Tambah ${label.toLowerCase()}`}
            className="flex h-9 w-9 items-center justify-center gap-1.5 rounded-full font-sans text-xs text-olive transition active:bg-moss active:text-ivory-light sm:h-8 sm:w-auto sm:px-3 [@media(hover:hover)]:hover:bg-moss [@media(hover:hover)]:hover:text-ivory-light"
          >
            <Icon size={15} />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </Group>

      {selectedCount > 0 && (
        <Group className="bg-moss/10">
          <span className="px-2.5 font-sans text-xs font-medium text-olive">{selectedCount} terpilih</span>
          <IconButton title="Duplikat (Ctrl/Cmd+D)" onClick={onDuplicateSelected}>
            <Copy size={14} />
          </IconButton>
          <IconButton title="Hapus yang terpilih (Delete)" danger onClick={onDeleteSelected}>
            <Trash2 size={14} />
          </IconButton>
          <IconButton title="Batalkan pilihan (Esc)" onClick={onClearSelection}>
            <X size={14} />
          </IconButton>
        </Group>
      )}

      <Group className="ml-auto">
        <IconButton title="Perkecil" onClick={onZoomOut}>
          <ZoomOut size={15} />
        </IconButton>
        <button
          type="button"
          onClick={onZoomReset}
          title="Kembali ke 100%"
          className="w-12 rounded-full py-1.5 text-center font-sans text-xs font-medium text-olive transition [@media(hover:hover)]:hover:bg-olive/[0.07]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <IconButton title="Perbesar" onClick={onZoomIn}>
          <ZoomIn size={15} />
        </IconButton>
        <span className="mx-0.5 h-5 w-px bg-olive/10" />
        <IconButton title={fullscreen ? "Keluar layar penuh (Esc)" : "Layar penuh"} onClick={onToggleFullscreen}>
          {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </IconButton>
      </Group>
    </div>
  );
}
