// Crea las copias WebP por ancho de las fotos que no las tengan. Se puede correr
// las veces que sea: salta las ya hechas y nunca toca las originales.
//   node --env-file=.env scripts/optimizar-fotos.mjs            (Storage y public/img)
//   node --env-file=.env scripts/optimizar-fotos.mjs --revisar  (solo cuenta)
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const ANCHOS = [160, 480, 960, 1600]; // igual que core/helpers/fotoVariantes.ts
const BUCKETS = ["raws", "empaques", "ornamentos", "referencias-pedidos"];
const revisar = process.argv.includes("--revisar");
const nombre = (n, w) => `${n}.w${w}.webp`;
const copia = (buf, width) =>
  sharp(buf).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();

async function enParalelo(lista, n, fn) {
  const cola = [...lista];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (cola.length) await fn(cola.shift());
    }),
  );
}

// ── public/img: solo las que usa el código ──
const usadas = execSync("git grep --untracked -hoE '/img/[A-Za-z0-9_./-]+[.]webp' -- app core modules")
  .toString().split("\n").filter((f) => f && !/\.w\d+\.webp$/.test(f) && existsSync(`public${f}`));
let locales = 0;
for (const f of new Set(usadas))
  for (const w of ANCHOS) {
    const destino = `public${nombre(f, w)}`;
    if (existsSync(destino)) continue;
    locales++;
    if (!revisar) writeFileSync(destino, await copia(readFileSync(`public${f}`), w));
  }
console.log(`public/img: ${locales} copias ${revisar ? "por crear" : "creadas"}`);

// ── Storage ──
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
async function listar(bucket, carpeta = "") {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.storage.from(bucket).list(carpeta, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    for (const o of data) {
      const ruta = carpeta ? `${carpeta}/${o.name}` : o.name;
      if (o.id === null) out.push(...(await listar(bucket, ruta)));
      else out.push({ ruta, tipo: o.metadata?.mimetype ?? "" });
    }
    if (data.length < 1000) return out;
  }
}
let errores = 0;
for (const bucket of BUCKETS) {
  const todo = await listar(bucket);
  const hay = new Set(todo.map((o) => o.ruta));
  const faltan = todo
    .filter((o) => o.tipo.startsWith("image/") && !/\.w\d+\.webp$/.test(o.ruta))
    .map((o) => ({ ruta: o.ruta, anchos: ANCHOS.filter((w) => !hay.has(nombre(o.ruta, w))) }))
    .filter((o) => o.anchos.length);
  let bytes = 0;
  if (!revisar)
    await enParalelo(faltan, 8, async ({ ruta, anchos }) => {
      try {
        const { data, error } = await db.storage.from(bucket).download(ruta);
        if (error) throw error;
        const buf = Buffer.from(await data.arrayBuffer());
        for (const w of anchos) {
          const c = await copia(buf, w);
          bytes += c.length;
          const r = await db.storage.from(bucket).upload(nombre(ruta, w), c, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
          if (r.error) throw r.error;
        }
      } catch (e) {
        errores++;
        console.error(`  ✗ ${bucket}/${ruta}: ${e.message}`);
      }
    });
  console.log(`${bucket}: ${faltan.length} fotos ${revisar ? "por optimizar" : `optimizadas (${(bytes / 1e6).toFixed(1)} MB)`}`);
}
process.exit(errores ? 1 : 0);
