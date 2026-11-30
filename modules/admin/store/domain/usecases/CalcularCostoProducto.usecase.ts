// src/modules/admin/productos/domain/usecases/calcularCostoProducto.ts

import {
  calcularFactorVolumenRelativo,
  type PastelConfigCatalogo,
  type PastelCostoDesglose,
} from "@/modules/admin/store/domain/entities/PastelPersonalizado.entity";
import {
  calcularCostoDesglose,
  type BaseEstructuralItem,
} from "@/modules/admin/store/domain/usecases/CalcularCostosDesgloce.usecase";
import {
  getTamanoPredeterminado,
  type IngredienteBaseItem,
  type Producto,
  type ProductoOpciones,
  type TamanoFijo,
} from "../entities/Producto.entity";

export interface ProductoConfiguracion {
  opciones: ProductoOpciones;
  diametroCm?: number | null;
  tamanoFijoId?: string | null;
  cantidad: number;
}

/**
 * Factores con los que se escala un producto según la medida o el tamaño
 * elegido. Es la única fuente para el costo y para la comanda: si cada uno los
 * calculara por su lado, se cobraría una cantidad y se produciría otra.
 */
export function resolverFactoresProducto(
  producto: Pick<
    Producto,
    | "ingredientesBase"
    | "medidaBaseCm"
    | "permiteMedidaPersonalizada"
    | "tamanosFijos"
    | "factorOpciones"
  >,
  config: Pick<ProductoConfiguracion, "diametroCm" | "tamanoFijoId">,
): {
  factorBase: number;
  factorOpciones: number;
  /** Solo si el producto tiene tamaños fijos. */
  tamanoFijo: TamanoFijo | undefined;
  /** Receta a escalar con factorBase. */
  receta: IngredienteBaseItem[];
} {
  const tamanoFijo =
    producto.tamanosFijos.find((t) => t.id === config.tamanoFijoId) ??
    getTamanoPredeterminado(producto);

  if (producto.permiteMedidaPersonalizada && producto.medidaBaseCm) {
    const factor = calcularFactorVolumenRelativo(
      config.diametroCm ?? producto.medidaBaseCm,
      producto.medidaBaseCm,
    );
    return {
      factorBase: factor,
      factorOpciones: factor, // opciones y receta escalan igual
      tamanoFijo,
      receta: producto.ingredientesBase,
    };
  }
  return {
    factorBase: tamanoFijo?.factorCosto ?? 1,
    factorOpciones: tamanoFijo?.factorOpciones ?? producto.factorOpciones ?? 1,
    tamanoFijo,
    receta: tamanoFijo?.ingredientesOverride ?? producto.ingredientesBase,
  };
}

/**
 * Antepone el bloque de la receta al detalle de la línea. Va en el detalle y no
 * en el concepto porque el desglose del cliente agrupa por prefijo del concepto
 * ("Relleno:", "Cobertura:"…) y un bloque podría llamarse igual.
 */
const conBloque = (ing: IngredienteBaseItem, detalle: string) =>
  ing.bloque ? `${ing.bloque} · ${detalle}` : detalle;

/**
 * Calcula el desglose de costos para un producto del catálogo.
 *
 * FACTORES INDEPENDIENTES:
 *
 * factorBase    → escala la RECETA BASE (ingredientes del bizcocho/masa)
 * factorOpciones → escala las OPCIONES del catálogo (cobertura, relleno,
 *                  jarabe, toppings, licor). Estas están calculadas para
 *                  un pastel de 24cm — productos más pequeños necesitan
 *                  su propio factor.
 *
 * Para productos personalizables: ambos factores = (d/medidaBase)²
 * Para tamaños fijos/únicos: factorBase usa factorCosto, factorOpciones
 *   viene de tamanoFijo.factorOpciones → producto.factorOpciones → 1
 *
 * Ejemplos de factorOpciones para productos pequeños:
 *   Tarta sablé 8cm:          (8/24)² = 0.1111
 *   Crème brûlée 8cm:         (8/24)² = 0.1111
 *   Mini pavlova individual:  1/20    = 0.05
 *   Muffin individual:        1/6     ≈ 0.1667
 *   Panna Cotta vaso grande:  1/6     ≈ 0.1667
 *   Panna Cotta vaso chico:   1/10    = 0.1
 */
export function calcularCostoProducto(
  producto: Producto,
  config: ProductoConfiguracion,
  catalogo: PastelConfigCatalogo,
): PastelCostoDesglose {
  const { factorBase, factorOpciones, tamanoFijo, receta } =
    resolverFactoresProducto(producto, config);
  let detalleFactor = "Tamaño único";
  let baseItems: BaseEstructuralItem[] = [];

  if (producto.permiteMedidaPersonalizada && producto.medidaBaseCm) {
    // ── Personalizable: ambos factores proporcionales al diámetro ──────────
    const diametroCm = config.diametroCm ?? producto.medidaBaseCm;
    detalleFactor = `Factor ${factorBase.toFixed(4)} (${diametroCm}cm / ${producto.medidaBaseCm}cm base)`;

    baseItems = producto.ingredientesBase.map((ing) => ({
      concepto: ing.nombre,
      costoBase: ing.cantidad * ing.costoUnidadMinima,
      detalle: conBloque(ing, `${ing.cantidad}${ing.unidad} a ${producto.medidaBaseCm}cm`),
    }));
  } else if (tamanoFijo) {
    // ── Tamaño fijo (Panna Cotta vaso grande/chico, etc.) ──────────────────
    detalleFactor =
      `Tamaño: ${tamanoFijo.nombre}` +
      (factorOpciones !== 1 ? ` · opciones ×${factorOpciones.toFixed(4)}` : "");

    // factorBase se aplica en calcularCostoDesglose
    baseItems = receta.map((ing) => ({
      concepto: `${ing.nombre} (${tamanoFijo.nombre})`,
      costoBase: ing.cantidad * ing.costoUnidadMinima,
      detalle: conBloque(ing, detalleFactor),
    }));
  } else {
    // ── Tamaño único sin variantes (muffins, crème brûlée, pavlovas, etc.) ─
    detalleFactor =
      factorOpciones !== 1
        ? `Opciones escaladas ×${factorOpciones.toFixed(4)} (porción individual)`
        : "Tamaño único";

    baseItems = producto.ingredientesBase.map((ing) => ({
      concepto: ing.nombre,
      costoBase: ing.cantidad * ing.costoUnidadMinima,
      detalle: conBloque(ing, `${ing.cantidad}${ing.unidad}`),
    }));
  }

  // Overrides de la variante de tamaño (si los define): mano de obra propia,
  // y precio de empaque específico (reemplaza el del catálogo, sin factor).
  const manoDeObraMinimo = tamanoFijo?.manoDeObraMinimo ?? producto.manoDeObraMinimo ?? 60;
  const manoDeObraModo = tamanoFijo?.manoDeObraModo ?? producto.manoDeObraModo ?? "dinamico";
  const catalogoConEmpaques =
    tamanoFijo?.empaquePrecios && Object.keys(tamanoFijo.empaquePrecios).length > 0
      ? {
          ...catalogo,
          empaques: catalogo.empaques.map((e) =>
            tamanoFijo.empaquePrecios![e.id] != null
              ? { ...e, precio: tamanoFijo.empaquePrecios![e.id] }
              : e,
          ),
        }
      : catalogo;

  return calcularCostoDesglose(
    baseItems,
    config.opciones,
    catalogoConEmpaques,
    factorOpciones,
    detalleFactor,
    factorBase,
    manoDeObraMinimo,
    manoDeObraModo,
  );
}
