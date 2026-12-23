// src/modules/admin/store/domain/usecases/PrecioPublico.usecase.ts

import {
  getPrecioEstablecidoEfectivo,
  getTamanoPredeterminado,
  OPCIONES_VACIAS,
  type Producto,
  type ProductoOpciones,
} from "../entities/Producto.entity";
import {
  normalizeOpciones,
  type PastelConfigCatalogo,
} from "../entities/PastelPersonalizado.entity";
import { calcularCostoProducto, type ProductoConfiguracion } from "./CalcularCostoProducto.usecase";

/** Redondea hacia arriba al siguiente múltiplo de $5 (343.45 → 345, 345 → 345). */
export function redondearPrecioCerrado(precio: number): number {
  const centavos = Math.round(precio * 100);
  return Math.ceil(centavos / 500) * 5;
}

/**
 * Precio de venta de un producto del catálogo, igual en el admin y en el sitio:
 * el precio fijo del tamaño elegido (o del producto) si existe y se usa; si no,
 * el sugerido redondeado al siguiente múltiplo de $5.
 */
export function precioVentaProducto(
  producto: Pick<Producto, "precioEstablecido" | "tamanosFijos">,
  precioSugerido: number,
  tamanoFijoId: string | null | undefined,
  usarEstablecido = true,
): number {
  const fijo = usarEstablecido ? getPrecioEstablecidoEfectivo(producto, tamanoFijoId) : null;
  return fijo ?? (precioSugerido > 0 ? redondearPrecioCerrado(precioSugerido) : 0);
}

/**
 * Precio sugerido (sin redondear) de la configuración que representa el precio
 * fijo: las opciones por defecto del producto, a su medida base o en el
 * tamaño fijo elegido.
 */
function sugeridoDeReferencia(
  producto: Producto,
  catalogo: PastelConfigCatalogo,
  tamanoFijoId: string | null | undefined,
): number {
  return calcularCostoProducto(
    producto,
    {
      opciones: normalizeOpciones({ ...OPCIONES_VACIAS, ...producto.opcionesDefault }),
      diametroCm: producto.medidaBaseCm ?? 0,
      tamanoFijoId: tamanoFijoId ?? null,
      cantidad: 1,
    },
    catalogo,
  ).precioSugerido;
}

/**
 * Huella de unas opciones: misma huella = mismas características. No depende
 * del orden de las filas, ignora filas sin elegir y toma factor 1 / cantidad
 * vacía como el valor normal, para que volver a poner lo mismo dé lo mismo.
 */
export function huellaOpciones(raw: Partial<ProductoOpciones> | null | undefined): string {
  const o = normalizeOpciones({ ...OPCIONES_VACIAS, ...(raw ?? {}) }) as ProductoOpciones;
  const num = (n: number | null | undefined, porDefecto: number | null) =>
    n == null || !Number.isFinite(Number(n)) ? porDefecto : Math.round(Number(n) * 1000) / 1000;
  const orden = (xs: string[]) => [...xs].sort();
  return JSON.stringify({
    coberturas: orden(
      o.coberturas
        .filter((c) => c.coberturaId)
        .map((c) => `${c.coberturaId}|${c.saborCoberturaId ?? ""}|${num(c.factor, 1)}`),
    ),
    rellenos: orden(
      o.rellenos
        .filter((r) => r.rellenoId)
        .map((r) => `${r.rellenoId}|${r.saborRellenoId ?? ""}|${num(r.factor, 1)}`),
    ),
    toppings: orden(
      o.toppings.filter((t) => t.ingredienteId).map((t) => `${t.ingredienteId}|${num(t.cantidad, null) ?? ""}`),
    ),
    jarabeId: o.jarabeId || null,
    saborJarabeId: o.jarabeId ? o.saborJarabeId || null : null,
    humedadJarabe: o.jarabeId ? o.humedadJarabe ?? null : null,
    licorId: o.licorId || null,
    empaqueIds: orden(o.empaqueIds.filter(Boolean)),
    ornamentos: orden(
      o.ornamentos.filter((x) => x.ornamentoId).map((x) => `${x.ornamentoId}|${num(x.cantidad, 1)}`),
    ),
  });
}

/** Tamaño al que pertenece el precio fijo: el elegido si trae precio propio; si no, el predeterminado. */
function tamanoDelPrecioFijo(producto: Producto, tamanoFijoId: string | null | undefined): string | null {
  const tamano = producto.tamanosFijos.find((t) => t.id === tamanoFijoId);
  return tamano?.precioEstablecido != null ? tamano.id : (getTamanoPredeterminado(producto)?.id ?? null);
}

/**
 * ¿Es exactamente la configuración a la que corresponde el precio fijo?
 * Opciones por defecto del producto, a su medida base (si se elige diámetro)
 * y en el tamaño al que pertenece el precio (si tiene tamaños fijos).
 */
export function esConfiguracionDelPrecioFijo(
  producto: Producto,
  config: Pick<ProductoConfiguracion, "opciones" | "diametroCm" | "tamanoFijoId">,
): boolean {
  if (producto.permiteMedidaPersonalizada && producto.medidaBaseCm) {
    const d = config.diametroCm ?? producto.medidaBaseCm;
    if (Math.abs(d - producto.medidaBaseCm) > 0.01) return false;
  }
  if (producto.tamanosFijos.length > 0) {
    const elegido = config.tamanoFijoId ?? getTamanoPredeterminado(producto)?.id ?? null;
    if (elegido !== tamanoDelPrecioFijo(producto, elegido)) return false;
  }
  return huellaOpciones(config.opciones) === huellaOpciones(producto.opcionesDefault);
}

/**
 * Precio fijo ajustado a lo que el cliente armó en el configurador.
 * - Con las características por defecto (ver `esConfiguracionDelPrecioFijo`)
 *   es SIEMPRE el precio fijo, sin importar cómo cambien los costos.
 * - Si cambia el diámetro/personas, el tamaño o cualquier opción, se escala en
 *   la misma proporción que el precio sugerido y se redondea al siguiente
 *   múltiplo de $5.
 * null si el producto (o su tamaño) no tiene precio fijo.
 */
export function precioFijoAjustado(
  producto: Producto,
  catalogo: PastelConfigCatalogo,
  config: Pick<ProductoConfiguracion, "opciones" | "diametroCm" | "tamanoFijoId">,
  precioSugerido: number,
): number | null {
  const fijo = getPrecioEstablecidoEfectivo(producto, config.tamanoFijoId);
  if (fijo == null) return null;
  if (esConfiguracionDelPrecioFijo(producto, config)) return fijo;
  const referencia = sugeridoDeReferencia(producto, catalogo, tamanoDelPrecioFijo(producto, config.tamanoFijoId));
  if (referencia <= 0 || precioSugerido <= 0) return fijo;
  const proporcion = precioSugerido / referencia;
  // Diferencias de centavos (redondeos) no deben mover el precio fijo.
  if (Math.abs(proporcion - 1) < 0.001) return fijo;
  return redondearPrecioCerrado(fijo * proporcion);
}

/**
 * Precio de venta de lo armado en un configurador (sitio y admin): el precio
 * fijo ajustado a la configuración si el producto tiene; si no, el sugerido
 * redondeado al siguiente múltiplo de $5.
 */
export function precioVentaConfigurado(
  producto: Producto,
  catalogo: PastelConfigCatalogo,
  config: Pick<ProductoConfiguracion, "opciones" | "diametroCm" | "tamanoFijoId">,
  precioSugerido: number,
): number {
  return (
    precioFijoAjustado(producto, catalogo, config, precioSugerido) ??
    (precioSugerido > 0 ? redondearPrecioCerrado(precioSugerido) : 0)
  );
}

/**
 * Precio a mostrar en el catálogo público: el precio fijo del producto (o de
 * su tamaño predeterminado) si lo tiene; si no, el sugerido.
 */
export function precioPublicoProducto(
  producto: Producto,
  catalogo: PastelConfigCatalogo,
): number | null {
  const fijo = getPrecioEstablecidoEfectivo(producto, getTamanoPredeterminado(producto)?.id ?? null);
  return fijo ?? precioSugeridoProducto(producto, catalogo);
}

/**
 * Precio sugerido con las opciones por defecto y la medida base (o el tamaño
 * predeterminado), redondeado al siguiente número cerrado.
 */
export function precioSugeridoProducto(
  producto: Producto,
  catalogo: PastelConfigCatalogo,
): number | null {
  const tamanoFijoId = getTamanoPredeterminado(producto)?.id ?? null;
  const { precioSugerido } = calcularCostoProducto(
    producto,
    {
      opciones: normalizeOpciones({ ...OPCIONES_VACIAS, ...producto.opcionesDefault }),
      diametroCm: producto.medidaBaseCm ?? 0,
      tamanoFijoId,
      cantidad: 1,
    },
    catalogo,
  );
  return precioSugerido > 0 ? redondearPrecioCerrado(precioSugerido) : null;
}

/**
 * Promo que le toca a una partida ya armada: la del producto, solo si se cobra
 * a su precio fijo y va tal cual (sin extras ni cambios). Las galletas no se
 * personalizan, así que su configuración no trae opciones.
 */
export function promoDePartida(
  producto: Producto,
  partida: {
    precioUnitario: number;
    configuracion: Partial<Pick<ProductoConfiguracion, "opciones" | "diametroCm" | "tamanoFijoId">>;
  },
): Producto["promo"] {
  if (!producto.promo) return null;
  const { opciones, diametroCm = null, tamanoFijoId = null } = partida.configuracion;
  const fijo = getPrecioEstablecidoEfectivo(producto, tamanoFijoId);
  if (fijo == null || Math.abs(Number(fijo) - partida.precioUnitario) > 0.005) return null;
  if (opciones && !esConfiguracionDelPrecioFijo(producto, { opciones, diametroCm, tamanoFijoId })) return null;
  return producto.promo;
}
