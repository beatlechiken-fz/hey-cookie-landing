// POST /api/admin/ordenes/upload-foto
// Sube una foto de ejemplo/referencia para una orden o cotización del admin.
// Devuelve la URL pública; la orden guarda hasta ORDEN_MAX_FOTOS de estas URLs.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAdminSession } from "@/core/helpers/auth";
import { getSupabaseAdmin } from "@/core/helpers/supabase";

const BUCKET = "referencias-pedidos";
const PREFIX = "ordenes/";
const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

export async function POST(req: NextRequest) {
  if (!(await getAdminSession()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;

    if (!file)
      return NextResponse.json({ error: "No se recibió ningún archivo" }, { status: 400 });
    if (!ALLOWED_TYPES.has(file.type))
      return NextResponse.json(
        { error: "Solo se permiten imágenes (JPG, PNG, WEBP, GIF, HEIC)" },
        { status: 400 },
      );
    if (file.size > MAX_SIZE_BYTES)
      return NextResponse.json({ error: "La imagen no debe superar 5 MB" }, { status: 400 });

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const fileName = `${PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const db = getSupabaseAdmin();

    const { error } = await db.storage.from(BUCKET).upload(fileName, buffer, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (error)
      return NextResponse.json({ error: `Error al subir imagen: ${error.message}` }, { status: 500 });

    const { data } = db.storage.from(BUCKET).getPublicUrl(fileName);
    return NextResponse.json({ url: data.publicUrl }, { status: 201 });
  } catch (e: unknown) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Error al subir imagen" },
      { status: 500 },
    );
  }
}
