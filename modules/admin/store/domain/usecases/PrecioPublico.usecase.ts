// src/modules/admin/store/domain/usecases/PrecioPublico.usecase.ts

import {
  getPrecioEstablecidoEfectivo,
  getTamanoPredeterminado,
  OPCIONES_VACIAS,
  type Producto,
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
 * Precio fijo ajustado a lo que el cliente armó en el configurador. El precio
 * fijo vale para la configuración por defecto (opciones por defecto, medida
 * base o el tamaño elegido); si cambia el diámetro/personas o las opciones, se
 * escala en la misma proporción que el precio sugerido y se redondea al
 * siguiente múltiplo de $5. Sin cambios devuelve el precio fijo tal cual.
 * null si el producto (o su tamaño) no tiene precio fijo.
 */
export function precioFijoAjustado(
  producto: Producto,
  catalogo: PastelConfigCatalogo,
  config: Pick<ProductoConfiguracion, "tamanoFijoId">,
  precioSugerido: number,
): number | null {
  const fijo = getPrecioEstablecidoEfectivo(producto, config.tamanoFijoId);
  if (fijo == null) return null;
  // El precio fijo es del tamaño elegido si ese tamaño trae el suyo; si no, es
  // el del producto, que corresponde a su tamaño predeterminado.
  const tamano = producto.tamanosFijos.find((t) => t.id === config.tamanoFijoId);
  const tamanoDelFijo =
    tamano?.precioEstablecido != null ? tamano.id : (getTamanoPredeterminado(producto)?.id ?? null);
  const referencia = sugeridoDeReferencia(producto, catalogo, tamanoDelFijo);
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
  config: Pick<ProductoConfiguracion, "tamanoFijoId">,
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
