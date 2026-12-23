/**
 * Copias WebP de cada foto en varios anchos, para que cada pantalla baje solo
 * lo que necesita. Viven junto a la original: `foto.jpg` → `foto.jpg.w480.webp`.
 * Las crean `subirFoto` (fotos nuevas) y `scripts/optimizar-fotos.mjs` (las que
 * ya existían y las de public/img). Si cambian los anchos, cambiarlos también ahí.
 */
export const ANCHOS_FOTO = [160, 480, 960, 1600] as const;

const CON_VARIANTES =
  /(^\/img\/.+\.webp$)|(\/storage\/v1\/object\/public\/(raws|empaques|ornamentos|referencias-pedidos)\/[^?]+$)/;
const ES_VARIANTE = /\.w\d+\.webp$/;

/** Dirección de la copia más chica que cubre `ancho` (en pixeles reales). */
export function urlFoto(src: string, ancho: number): string {
  if (!CON_VARIANTES.test(src) || ES_VARIANTE.test(src)) return src;
  const w = ANCHOS_FOTO.find((a) => a >= ancho) ?? ANCHOS_FOTO[ANCHOS_FOTO.length - 1];
  return `${src}.w${w}.webp`;
}
