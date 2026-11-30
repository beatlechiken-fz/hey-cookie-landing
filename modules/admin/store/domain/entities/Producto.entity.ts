// src/modules/admin/productos/domain/entities/Producto.entity.ts

import type { PastelConfiguracion } from "@/modules/admin/store/domain/entities/PastelPersonalizado.entity";
import type { ProductoPromo } from "@/modules/admin/store/domain/entities/Promocion.entity";

export type LineaProducto = "sweet" | "fitness" | "healthy";
export type CategoriaProducto = "cookie" | "pastel" | "gelatina" | "dessert";

/**
 * Colección / temporada en la que se muestra un producto en el sitio público.
 * Es independiente de la línea: una galleta de la colección de Halloween sigue
 * siendo "sweet" (y así se etiqueta), pero sale en su propia sección.
 */
export type ColeccionProducto = "halloween-muertos" | "navidad";

export const COLECCIONES: { value: ColeccionProducto; label: string }[] = [
  { value: "halloween-muertos", label: "🎃 Halloween & Día de muertos" },
  { value: "navidad", label: "🎄 Navidad" },
];

/** Línea de receta congelada (snapshot) que representa el "bizcocho" del producto */
export interface IngredienteBaseItem {
  ingredienteId: string;
  nombre: string;
  cantidad: number; // a medida_base_cm (o tamaño único)
  unidad: "gr" | "ml" | "pieza" | "piezas";
  costoUnidadMinima: number; // costo por gr/ml/pieza, snapshot al momento de crear el producto
  /**
   * Bloque (subproducto) al que pertenece dentro de la receta, ej. "Gelatina de
   * leche". Vacío = receta sin bloques. Solo organiza: no cambia el costo.
   */
  bloque?: string | null;
}

/**
 * Agrupa los ingredientes de una receta por bloque, en el orden en que aparece
 * cada uno. Los que no tienen bloque quedan en un grupo con bloque null.
 */
export function agruparPorBloque<T extends { bloque?: string | null }>(
  ingredientes: T[],
): { bloque: string | null; ingredientes: T[] }[] {
  const grupos = new Map<string | null, T[]>();
  for (const ing of ingredientes) {
    const bloque = ing.bloque?.trim() || null;
    const grupo = grupos.get(bloque);
    if (grupo) grupo.push(ing);
    else grupos.set(bloque, [ing]);
  }
  return [...grupos].map(([bloque, items]) => ({ bloque, ingredientes: items }));
}

/**
 * Opciones configurables de un producto — mismas que PastelConfiguracion
 * MENOS bizcochoId (fijo, viene de ingredientes_base) y diametroCm
 * (se captura aparte solo si permite_medida_personalizada).
 */
export type ProductoOpciones = Omit<
  PastelConfiguracion,
  "bizcochoId" | "diametroCm" | "cantidad"
>;

export const OPCIONES_VACIAS: ProductoOpciones = {
  coberturas: [],
  rellenos: [],
  toppings: [],
  jarabeId: null,
  saborJarabeId: null,
  humedadJarabe: null,
  licorId: null,
  empaqueIds: [],
  ornamentos: [],
};

/** Variante de tamaño fijo (ej. Panna Cotta: Vaso grande / Vaso chico) */
export interface TamanoFijo {
  id: string; // slug único dentro del producto, ej. "vaso_grande"
  nombre: string; // "Vaso grande"
  factorCosto: number; // multiplicador sobre el costo de ingredientes_base (1 = igual)
  /** Tamaño con el que abre el producto y el que muestran las cards. Sin marca, es el primero. */
  predeterminado?: boolean;
  /**
   * Factor que se aplica a las opciones del catálogo (cobertura, relleno,
   * jarabe, toppings, licor) para este tamaño.
   * Las opciones del catálogo están calculadas a 24cm; este factor las escala
   * al tamaño real del producto.
   * Ejemplos:
   *   - Panna Cotta vaso grande: factorOpciones = 1/6  (~0.1667, porción individual)
   *   - Panna Cotta vaso chico:  factorOpciones = 1/10 (0.1)
   *   - Crème brûlée 8cm:        factorOpciones = (8/24)² ≈ 0.1111
   *   - Mini pavlova individual: factorOpciones = 1/20  (0.05)
   *   - Muffin individual:       factorOpciones = 1/6   (~0.1667)
   * Si no se especifica, se hereda el factorOpciones del Producto.
   */
  factorOpciones?: number | null;
  /** Si la variante tiene su propia receta en vez de escalar por factor */
  ingredientesOverride?: IngredienteBaseItem[] | null;

  /** Override de precio establecido para ESTA variante. null/undefined = usa el del producto. */
  precioEstablecido?: number | null;
  /** Override de mano de obra para ESTA variante. null/undefined = usa el del producto. */
  manoDeObraMinimo?: number | null;
  manoDeObraModo?: "fijo" | "dinamico" | null;
  /**
   * Precio de empaque específico para esta variante (empaqueId -> precio en
   * pesos) — reemplaza el precio del catálogo para ese empaque, sin aplicar
   * ningún factor de escala. Un empaqueId ausente aquí sigue usando el precio
   * del catálogo tal cual.
   */
  empaquePrecios?: Record<string, number>;
}

export interface Producto {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagenUrl: string | null;
  linea: LineaProducto;
  categoria: CategoriaProducto | null;
  elaboracion: string | null;

  ingredientesBase: IngredienteBaseItem[];
  opcionesDefault: ProductoOpciones;

  medidaBaseCm: number | null;
  permiteMedidaPersonalizada: boolean;

  tamanosFijos: TamanoFijo[];

  /**
   * Factor que se aplica a las opciones del catálogo (cobertura, relleno,
   * jarabe, toppings, licor) cuando el producto tiene medida personalizable.
   * Para pasteles redondos normales este factor = factorVolumen (se calcula
   * automáticamente del diámetro). Para productos con tamaño único sin
   * medida personalizable, este campo permite override manual.
   * NULL = usar el mismo factor que la receta base (comportamiento default).
   */
  factorOpciones: number | null;

  /**
   * Mínimo de mano de obra en pesos (Cargo 2 = max(manoDeObraMinimo, 25% baseEstructura)
   * en modo "dinamico"; valor fijo directo en modo "fijo").
   * NULL = usar el default global de $60 (pasteles estándar).
   * Productos individuales tienen mínimos más bajos:
   *   tarta sablé $45, panna cotta $20, crème brûlée $30, pavlova $5, muffin $10
   */
  manoDeObraMinimo: number | null;
  /**
   * "dinamico" (default) = manoDeObraMinimo es un PISO, Cargo 2 = max(piso, 25% base).
   * "fijo" = manoDeObraMinimo se usa TAL CUAL como Cargo 2, sin importar la base.
   */
  manoDeObraModo: "fijo" | "dinamico";
  precioEstablecido: number | null;
  /** Promoción por volumen (ej. viernes 2×$40). null = sin promoción. */
  promo: ProductoPromo | null;
  /** Colección de temporada. null = catálogo regular. */
  coleccion: ColeccionProducto | null;

  activo: boolean;
  orden: number;

  /** Existencias actuales en inventario — solo relevante para productos que se producen por lote (galletas, etc.). */
  stockActual: number;

  createdAt: string;
  updatedAt: string;
}

export interface CreateProductoDTO {
  nombre: string;
  descripcion?: string | null;
  imagenUrl?: string | null;
  linea: LineaProducto;
  categoria?: CategoriaProducto | null;
  elaboracion?: string | null;
  ingredientesBase: IngredienteBaseItem[];
  opcionesDefault: ProductoOpciones;
  medidaBaseCm?: number | null;
  permiteMedidaPersonalizada?: boolean;
  tamanosFijos?: TamanoFijo[];
  factorOpciones?: number | null;
  manoDeObraMinimo?: number | null;
  manoDeObraModo?: "fijo" | "dinamico";
  precioEstablecido?: number | null;
  promo?: ProductoPromo | null;
  coleccion?: ColeccionProducto | null;
  activo?: boolean;
  orden?: number;
}

export type UpdateProductoDTO = Partial<CreateProductoDTO>;

/** Resumen para tarjetas de catálogo (sin desglose de receta) */
export interface ProductoResumen {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagenUrl: string | null;
  linea: LineaProducto;
  activo: boolean;
  permiteMedidaPersonalizada: boolean;
  medidaBaseCm: number | null;
  tieneTamanosFijos: boolean;
}

export function toProductoResumen(p: Producto): ProductoResumen {
  return {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    imagenUrl: p.imagenUrl,
    linea: p.linea,
    activo: p.activo,
    permiteMedidaPersonalizada: p.permiteMedidaPersonalizada,
    medidaBaseCm: p.medidaBaseCm,
    tieneTamanosFijos: p.tamanosFijos.length > 0,
  };
}

/**
 * Precio establecido a usar para una configuración de producto — el de la
 * variante de tamaño elegida si la variante define uno propio, si no el del
 * producto (o null si ninguno de los dos define precio establecido).
 */
export function getPrecioEstablecidoEfectivo(
  producto: Pick<Producto, "precioEstablecido" | "tamanosFijos">,
  tamanoFijoId?: string | null,
): number | null {
  const tamano = producto.tamanosFijos.find((t) => t.id === tamanoFijoId);
  return tamano?.precioEstablecido ?? producto.precioEstablecido ?? null;
}

/** Tamaño fijo predeterminado: el marcado como tal, o el primero. */
export function getTamanoPredeterminado(
  producto: Pick<Producto, "tamanosFijos">,
): TamanoFijo | undefined {
  return producto.tamanosFijos.find((t) => t.predeterminado) ?? producto.tamanosFijos[0];
}

/**
 * Tamaño predeterminado para mostrar en las cards: el nombre del tamaño fijo
 * predeterminado ("2 L", "Individual") o la medida base de los pasteles por
 * diámetro ("24 cm"). null si el producto no tiene tamaño definido.
 */
export function etiquetaTamanoPredeterminado(
  producto: Pick<Producto, "tamanosFijos" | "permiteMedidaPersonalizada" | "medidaBaseCm">,
): string | null {
  const tamano = getTamanoPredeterminado(producto);
  if (tamano) return tamano.nombre;
  if (producto.permiteMedidaPersonalizada && producto.medidaBaseCm) {
    return `${Number(producto.medidaBaseCm).toFixed(0)} cm`;
  }
  return null;
}
