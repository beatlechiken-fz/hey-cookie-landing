import sharp from "sharp";
import { getSupabaseAdmin } from "@/core/helpers/supabase";
import { ANCHOS_FOTO } from "@/core/helpers/fotoVariantes";

const CALIDAD = 80;
const UN_ANIO = "31536000";

/**
 * Sube una foto a Storage convertida a WebP (máx. 1600 px) junto con sus copias
 * en varios anchos. `ruta` va sin extensión. Solo servidor.
 * Si el formato no se puede convertir (p. ej. HEIC), sube el archivo tal cual:
 * las pantallas usan la original cuando no hay copias.
 */
export async function subirFoto(bucket: string, ruta: string, file: File) {
  const storage = getSupabaseAdmin().storage.from(bucket);
  const original = Buffer.from(await file.arrayBuffer());

  const subir = async (path: string, datos: Buffer, contentType: string) => {
    const { error } = await storage.upload(path, datos, {
      contentType,
      cacheControl: UN_ANIO,
      upsert: false,
    });
    if (error) throw new Error(`Error al subir imagen: ${error.message}`);
  };

  let copias: Buffer[] | null = null;
  try {
    copias = await Promise.all(
      ANCHOS_FOTO.map((width) =>
        sharp(original)
          .rotate() // respeta la orientación con que se tomó la foto
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: CALIDAD })
          .toBuffer(),
      ),
    );
  } catch (e) {
    console.warn("[subirFoto] no se pudo convertir a WebP:", e);
  }

  let path: string;
  if (copias) {
    path = `${ruta}.webp`;
    const principal = path;
    // Primero las copias: si algo falla, nunca queda una foto sin las suyas.
    await Promise.all(
      copias.map((c, i) => subir(`${principal}.w${ANCHOS_FOTO[i]}.webp`, c, "image/webp")),
    );
    await subir(principal, copias[copias.length - 1], "image/webp");
  } else {
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    path = `${ruta}.${ext}`;
    await subir(path, original, file.type);
  }

  return { url: storage.getPublicUrl(path).data.publicUrl, path };
}
