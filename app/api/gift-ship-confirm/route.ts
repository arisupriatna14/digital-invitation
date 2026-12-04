import { NextRequest, NextResponse } from "next/server";
import { generateId } from "@/lib/utils";
import path from "path";

interface GiftShipment {
  id: string;
  name: string;
  /** Kado yang dikirim */
  item: string;
  /** Ekspedisi & nomor resi (opsional) */
  courier: string;
  /** Nama file foto di data/uploads (dev) atau null bila tidak ada / tidak tersimpan (production) */
  photoFile: string | null;
  createdAt: string;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

// In-memory store for production (Vercel read-only filesystem)
const memoryStore: GiftShipment[] = [];

async function readStore(): Promise<GiftShipment[]> {
  if (process.env.NODE_ENV === "production") return memoryStore;
  try {
    const { promises: fs } = await import("fs");
    const filePath = path.join(process.cwd(), "data", "gift-shipments.json");
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeStore(data: GiftShipment[]): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    memoryStore.length = 0;
    memoryStore.push(...data);
    return;
  }
  const { promises: fs } = await import("fs");
  const filePath = path.join(process.cwd(), "data", "gift-shipments.json");
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

// Simpan foto kado/resi ke data/uploads (hanya saat development)
async function savePhoto(id: string, file: File): Promise<string | null> {
  if (process.env.NODE_ENV === "production") return null;
  const { promises: fs } = await import("fs");
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const dir = path.join(process.cwd(), "data", "uploads");
  await fs.mkdir(dir, { recursive: true });
  const fileName = `kado-${id}.${ext}`;
  await fs.writeFile(path.join(dir, fileName), Buffer.from(await file.arrayBuffer()));
  return fileName;
}

export async function GET() {
  const data = await readStore();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const name = form.get("name");
  const item = form.get("item");
  const courier = form.get("courier");
  const photo = form.get("photo");

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "Nama wajib diisi" }, { status: 400 });
  }
  if (!item || typeof item !== "string" || item.trim().length === 0) {
    return NextResponse.json({ error: "Kado yang dikirim wajib diisi" }, { status: 400 });
  }

  const hasPhoto = photo instanceof File && photo.size > 0;
  if (hasPhoto && !photo.type.startsWith("image/")) {
    return NextResponse.json({ error: "Foto harus berupa gambar" }, { status: 400 });
  }
  if (hasPhoto && photo.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Ukuran gambar maksimal 5 MB" }, { status: 400 });
  }

  const id = generateId();
  const entry: GiftShipment = {
    id,
    name: name.trim(),
    item: item.trim(),
    courier: typeof courier === "string" ? courier.trim() : "",
    photoFile: hasPhoto ? await savePhoto(id, photo) : null,
    createdAt: new Date().toISOString(),
  };

  const data = await readStore();
  data.unshift(entry);
  await writeStore(data);

  return NextResponse.json(entry, { status: 201 });
}
