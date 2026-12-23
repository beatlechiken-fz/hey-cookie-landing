// src/modules/admin/store/domain/entities/Promocion.entity.ts

/**
 * Paquete: "llévate `cantidad` piezas por `precio`", opcionalmente limitado a
 * ciertos días de la semana (ej. viernes 2×$40).
 *
 * Productos con la MISMA promoción (cantidad + precio + días) se combinan entre
 * sí: 1 Vainilla Chips + 1 Café un viernes = un paquete de 2×$40.
 */
export interface PromoPaquete {
  cantidad: number;
  precio: number;
  /** Días en que aplica: 0 = domingo … 6 = sábado. Vacío = todos los días. */
  dias: number[];
}

/**
 * Dúo: dos piezas cualesquiera de los grupos participantes por el precio de su
 * combinación (`PRECIOS_DUO`), ej. 1 clásica + 1 brownie = $60.
 */
export interface PromoDuo {
  duo: GrupoDuo;
  dias: number[];
}

export type ProductoPromo = PromoPaquete | PromoDuo;

export const GRUPOS_DUO = ["clasica", "premium", "brownie"] as const;
export type GrupoDuo = (typeof GRUPOS_DUO)[number];

export const GRUPO_DUO_LABEL: Record<GrupoDuo, string> = {
  clasica: "Cookie clásica",
  premium: "Cookie premium",
  brownie: "Brownie",
};

/** Precio de cada combinación, tal como se anuncia ("¡Arma tu dúo!"). */
export const PRECIOS_DUO: Record<GrupoDuo, Record<GrupoDuo, number>> = {
  clasica: { clasica: 40, premium: 45, brownie: 60 },
  premium: { clasica: 45, premium: 50, brownie: 65 },
  brownie: { clasica: 60, premium: 65, brownie: 70 },
};

export function esDuo(promo: ProductoPromo): promo is PromoDuo {
  return "duo" in promo;
}

export const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const TIMEZONE = "America/Mexico_City";

/** Normaliza lo que venga de BD/JSON — null si no es una promoción válida. */
export function parsePromo(input: unknown): ProductoPromo | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const dias = Array.isArray(raw.dias)
    ? [...new Set<number>(raw.dias.map(Number))]
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        .sort()
    : [];
  if (raw.duo !== undefined) {
    const duo = GRUPOS_DUO.find((g) => g === raw.duo);
    return duo ? { duo, dias } : null;
  }
  const cantidad = Number(raw.cantidad);
  const precio = Number(raw.precio);
  if (!Number.isInteger(cantidad) || cantidad < 2 || !(precio > 0)) return null;
  return { cantidad, precio, dias };
}

/** Día de la semana (0-6) en horario de CDMX, sin importar la zona del servidor/navegador. */
export function diaSemanaMx(fecha: Date = new Date()): number {
  const nombre = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    weekday: "short",
  }).format(fecha);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(nombre);
}

export function promoAplica(
  promo: ProductoPromo,
  fecha: Date = new Date(),
): boolean {
  return promo.dias.length === 0 || promo.dias.includes(diaSemanaMx(fecha));
}

/** "Lunes y Viernes"; null si aplica todos los días. */
function diasTexto(promo: ProductoPromo): string | null {
  if (promo.dias.length === 0 || promo.dias.length === 7) return null;
  const nombres = promo.dias.map((d) => DIAS_SEMANA[d]);
  return nombres.length === 1
    ? nombres[0]
    : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** "Dúo viernes", "Viernes 2×$40", "Lunes y Viernes 3×$60" o "2×$40" (todos los días). */
export function promoEtiqueta(promo: ProductoPromo): string {
  const dias = diasTexto(promo);
  if (esDuo(promo)) return dias ? `Dúo ${dias.toLowerCase()}` : "Arma tu dúo";
  const oferta = `${promo.cantidad}×$${promo.precio.toFixed(0)}`;
  return dias ? `${dias} ${oferta}` : oferta;
}

/** Explicación para el cliente: con qué se combina, a qué precio y cuándo se descuenta. */
export function promoMensaje(promo: ProductoPromo, fecha: Date = new Date()): string {
  const hoy = promoAplica(promo, fecha);
  const cuando = hoy
    ? "Se descuenta en el carrito."
    : "Se descuenta en el carrito el día de la promoción.";
  const inicio = hoy && diasTexto(promo) ? "¡Hoy aplica! " : "";
  if (!esDuo(promo)) return `${inicio}Combínala con otros sabores de la promo. ${cuando}`;
  const p = PRECIOS_DUO[promo.duo];
  return `${inicio}Arma tu dúo: con una cookie clásica $${p.clasica}, con una premium $${p.premium} o con un brownie $${p.brownie}. ${cuando}`;
}

function promoKey(promo: PromoPaquete): string {
  return `${promo.cantidad}|${promo.precio}|${promo.dias.join(",")}`;
}

export interface PromoLinea {
  cantidad: number;
  precioUnitario: number;
  /** Snapshot de la promo del producto (vive en `configuracion.promo` del item). */
  promo?: unknown;
}

/**
 * Mejor descuento posible al armar dúos con unas piezas. Como dos dúos mixtos
 * iguales nunca salen más baratos que dos dúos del mismo grupo, basta probar 0 o
 * 1 dúo de cada combinación mixta y emparejar el resto dentro de su grupo.
 */
function descuentoDuos(piezas: Record<GrupoDuo, number[]>): number {
  const mixtos: [GrupoDuo, GrupoDuo][] = [
    ["clasica", "premium"],
    ["clasica", "brownie"],
    ["premium", "brownie"],
  ];
  let mejor = 0;
  for (let combo = 0; combo < 1 << mixtos.length; combo++) {
    // Las piezas más caras primero: son las que más se benefician.
    const resto = Object.fromEntries(
      GRUPOS_DUO.map((g) => [g, [...piezas[g]].sort((a, b) => b - a)]),
    ) as Record<GrupoDuo, number[]>;
    let descuento = 0;
    let posible = true;
    mixtos.forEach(([a, b], i) => {
      if (!(combo & (1 << i))) return;
      const pa = resto[a].shift();
      const pb = resto[b].shift();
      if (pa === undefined || pb === undefined) posible = false;
      else descuento += pa + pb - PRECIOS_DUO[a][b];
    });
    if (!posible) continue;
    for (const g of GRUPOS_DUO) {
      for (let i = 0; i + 1 < resto[g].length; i += 2) {
        descuento += Math.max(0, resto[g][i] + resto[g][i + 1] - PRECIOS_DUO[g][g]);
      }
    }
    mejor = Math.max(mejor, descuento);
  }
  return mejor;
}

/**
 * Descuento total por promociones para un conjunto de partidas en una fecha.
 * Agrupa las piezas por promoción idéntica, arma paquetes empezando por las
 * piezas más caras y descuenta (suma de los precios del paquete − precio promo).
 * Los dúos se combinan entre todos los grupos participantes (`descuentoDuos`).
 * Las piezas que no completan un paquete o dúo se cobran a precio normal.
 */
export function calcularDescuentoPromos(
  lineas: PromoLinea[],
  fecha: Date = new Date(),
): number {
  const grupos = new Map<string, { promo: PromoPaquete; precios: number[] }>();
  const duos: Record<GrupoDuo, number[]> = { clasica: [], premium: [], brownie: [] };

  for (const l of lineas) {
    const promo = parsePromo(l.promo);
    if (!promo || !promoAplica(promo, fecha)) continue;
    if (esDuo(promo)) {
      for (let i = 0; i < l.cantidad; i++) duos[promo.duo].push(l.precioUnitario);
      continue;
    }
    const key = promoKey(promo);
    const g = grupos.get(key) ?? { promo, precios: [] };
    for (let i = 0; i < l.cantidad; i++) g.precios.push(l.precioUnitario);
    grupos.set(key, g);
  }

  let descuento = descuentoDuos(duos);
  for (const { promo, precios } of grupos.values()) {
    precios.sort((a, b) => b - a);
    const paquetes = Math.floor(precios.length / promo.cantidad);
    for (let p = 0; p < paquetes; p++) {
      const suma = precios
        .slice(p * promo.cantidad, (p + 1) * promo.cantidad)
        .reduce((s, x) => s + x, 0);
      descuento += Math.max(0, suma - promo.precio);
    }
  }
  return Math.round(descuento * 100) / 100;
}

/** Atajo para partidas de carrito/orden: la promo viaja en `configuracion.promo`. */
export function descuentoPromosDeItems(
  items: { cantidad: number; precioUnitario: number; configuracion?: unknown }[],
  fecha: Date = new Date(),
): number {
  return calcularDescuentoPromos(
    items.map((i) => ({
      cantidad: Number(i.cantidad),
      precioUnitario: Number(i.precioUnitario),
      promo: (i.configuracion as { promo?: unknown } | null | undefined)?.promo,
    })),
    fecha,
  );
}

/**
 * Etiqueta de la promo de una partida ("Dúo viernes") solo si aplica en esa
 * fecha; null si el producto no participa o hoy no toca.
 */
export function promoVigenteDeItem(
  item: { configuracion?: unknown },
  fecha: Date = new Date(),
): string | null {
  const promo = parsePromo((item.configuracion as { promo?: unknown } | null | undefined)?.promo);
  return promo && promoAplica(promo, fecha) ? promoEtiqueta(promo) : null;
}

/** Nombre del renglón de descuento: "Descuento Dúo viernes". */
export function promoConcepto(items: { configuracion?: unknown }[], fecha: Date = new Date()): string {
  const etiquetas = new Set(items.map((i) => promoVigenteDeItem(i, fecha)).filter(Boolean));
  return `Descuento ${etiquetas.size > 0 ? [...etiquetas].join(" y ") : "por promoción"}`;
}
