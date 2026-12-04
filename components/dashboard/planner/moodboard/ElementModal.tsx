"use client";

import { useRef, useState } from "react";
import { Loader2, UploadCloud } from "lucide-react";
import { Field, Modal, ModalActions, inputClass } from "../../ui";
import {
  ACCEPTED_IMAGE_TYPES,
  NOTE_BG_PRESETS,
  SWATCH_PRESETS,
  type ColorContent,
  type ElementContent,
  type ElementType,
  type ImageContent,
  type NoteContent,
  type ShapeContent,
} from "./lib";

interface Props {
  type: ElementType;
  initial: ElementContent;
  isNew: boolean;
  saving: boolean;
  onUpload: (file: File) => Promise<string | null>;
  onClose: () => void;
  onSave: (content: ElementContent) => void;
}

const TITLES: Record<ElementType, string> = {
  image: "Gambar",
  note: "Catatan",
  color: "Warna",
  shape: "Bentuk",
};

const FORM_ID = "moodboard-element-form";

// Induk me-remount komponen ini dengan `key` baru per elemen, jadi `initial`
// cukup jadi nilai awal state — tanpa sinkronisasi lewat effect.
export default function ElementModal({ type, initial, isNew, saving, onUpload, onClose, onSave }: Props) {
  const [content, setContent] = useState<ElementContent>(initial);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleFile(file?: File | null) {
    if (!file) return;
    setUploading(true);
    const url = await onUpload(file);
    setUploading(false);
    if (url) setContent({ url });
  }

  const imageUrl = type === "image" ? (content as ImageContent).url : "";

  return (
    <Modal
      title={`${isNew ? "Tambah" : "Ubah"} ${TITLES[type]}`}
      onClose={onClose}
      footer={
        <ModalActions
          form={FORM_ID}
          onCancel={onClose}
          saving={saving || uploading}
          disabled={type === "image" && !imageUrl.trim()}
        />
      }
    >
      <form
        id={FORM_ID}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(type === "image" ? { url: imageUrl.trim() } : content);
        }}
        className="space-y-4"
      >
        {type === "image" && (
          <>
            {imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" className="h-44 w-full rounded-2xl border border-olive/10 bg-white object-cover" />
            )}

            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files?.[0]);
              }}
              className="flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-olive/20 bg-white py-6 text-olive/60 transition hover:border-moss hover:text-olive"
            >
              {uploading ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  <span className="font-sans text-xs">Mengunggah…</span>
                </>
              ) : (
                <>
                  <UploadCloud size={22} className="text-moss" />
                  <span className="font-sans text-xs">Ketuk atau seret gambar ke sini</span>
                  <span className="font-sans text-[10px] text-olive/45">PNG, JPG, WEBP, GIF · maks. 5 MB</span>
                </>
              )}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES}
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            <Field
              label="Atau tempel URL gambar"
              htmlFor="mb-image-url"
              hint="Bisa juga tempel gambar (Ctrl/Cmd+V) atau seret file langsung ke kanvas."
            >
              <input
                id="mb-image-url"
                value={imageUrl}
                onChange={(e) => setContent({ url: e.target.value })}
                placeholder="https://images.unsplash.com/…"
                className={inputClass}
              />
            </Field>
          </>
        )}

        {type === "note" && (
          <>
            <Field label="Teks catatan" htmlFor="mb-note-text">
              <textarea
                id="mb-note-text"
                value={(content as NoteContent).text}
                onChange={(e) => setContent({ ...(content as NoteContent), text: e.target.value })}
                rows={4}
                placeholder="Tulis ide di sini…"
                className={`${inputClass} resize-none`}
              />
            </Field>
            <SwatchRow
              label="Warna kertas"
              presets={NOTE_BG_PRESETS}
              value={(content as NoteContent).bg}
              onPick={(c) => setContent({ ...(content as NoteContent), bg: c })}
            />
          </>
        )}

        {type === "color" && (
          <SwatchRow
            label="Warna palet"
            presets={SWATCH_PRESETS}
            value={(content as ColorContent).hex}
            onPick={(c) => setContent({ hex: c })}
            showHexInput
          />
        )}

        {type === "shape" && (
          <>
            <Field label="Bentuk">
              <div className="grid grid-cols-2 gap-2">
                {(["rect", "circle"] as const).map((kind) => {
                  const active = (content as ShapeContent).kind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setContent({ ...(content as ShapeContent), kind })}
                      className={`rounded-full border py-2.5 font-sans text-xs transition ${
                        active ? "border-moss bg-moss text-ivory-light" : "border-olive/15 bg-white text-olive/65 hover:border-olive/40"
                      }`}
                    >
                      {kind === "rect" ? "Kotak" : "Lingkaran"}
                    </button>
                  );
                })}
              </div>
            </Field>
            <SwatchRow
              label="Warna isi"
              presets={SWATCH_PRESETS}
              value={(content as ShapeContent).fill}
              onPick={(c) => setContent({ ...(content as ShapeContent), fill: c })}
            />
            <SwatchRow
              label="Warna garis"
              presets={SWATCH_PRESETS}
              value={(content as ShapeContent).stroke}
              onPick={(c) => setContent({ ...(content as ShapeContent), stroke: c })}
            />
          </>
        )}
      </form>
    </Modal>
  );
}

function SwatchRow({
  label,
  presets,
  value,
  onPick,
  showHexInput,
}: {
  label: string;
  presets: string[];
  value: string;
  onPick: (c: string) => void;
  showHexInput?: boolean;
}) {
  const isHex = /^#[0-9a-fA-F]{6}$/.test(value);
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((c) => {
          const active = value.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              title={c}
              aria-label={`Warna ${c}`}
              onClick={() => onPick(c)}
              className={`h-8 w-8 rounded-full border border-olive/15 transition hover:scale-110 ${
                active ? "ring-2 ring-moss ring-offset-2 ring-offset-paper" : ""
              }`}
              style={{ background: c }}
            />
          );
        })}
        <input
          type="color"
          value={isHex ? value : "#777956"}
          onChange={(e) => onPick(e.target.value)}
          title="Warna lain"
          aria-label="Pilih warna lain"
          className="h-8 w-8 cursor-pointer rounded-full border border-olive/15 bg-transparent"
        />
        {showHexInput && (
          <input
            value={value}
            onChange={(e) => onPick(e.target.value)}
            maxLength={7}
            aria-label="Kode warna hex"
            className={`${inputClass} !w-28 !py-1.5 uppercase`}
          />
        )}
      </div>
    </Field>
  );
}
