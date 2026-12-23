// POST /api/public/upload-referencia
// Sube una imagen de referencia al bucket de Supabase Storage.
// Valida tipo (solo imágenes) y tamaño (máx 5 MB).

import { NextRequest, NextResponse } from "next/server";
import { subirFoto } from "@/core/helpers/subirFoto";

const BUCKET = "referencias-pedidos";
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No se recibió ningún archivo" }, { status: 400 });
    }
    if (!ALLOWED.has(file.type)) {
      return NextResponse.json(
        { error: "Solo se permiten imágenes (JPG, PNG, WEBP, GIF, HEIC)" },
        { status: 400 },
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "La imagen no debe superar 5 MB" },
        { status: 400 },
      );
    }

    const filename = `ref_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const foto = await subirFoto(BUCKET, filename, file);
    return NextResponse.json({ url: foto.url });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
