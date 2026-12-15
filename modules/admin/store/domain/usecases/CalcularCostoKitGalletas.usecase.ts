// src/modules/admin/store/domain/usecases/CalcularCostoKitGalletas.usecase.ts

import type { PastelConfigCatalogo, PastelCostoDesglose } from "../entities/PastelPersonalizado.entity";
import type { KitGalletasRecetario } from "@/modules/admin/raws/domain/entities/KitGalletasRecetario.entity";
import {
  cantidadPara,
  resumenKit,
  type KitGalletasConfiguracion,
} from "../entities/KitGalletas.entity";
import {
  calcularCostoDesglose,
  type BaseEstructuralItem,
} from "./CalcularCostosDesgloce.usecase";

export interface KitGalletasCosto {
  desglose: PastelCostoDesglose;
  /** Insumos de la receta desactivados o sin costo (no suman al precio). */
  faltantes: string[];
}

/**
 * Costo de UN kit: masa + royal + mangas son la línea estructural (llevan
 * armado 10%, mano de obra mínima del recetario y proceso 90%, igual que
 * cualquier producto); toppings y empaques van con las reglas de siempre.
 */
export function calcularCostoKitGalletas(
  config: KitGalletasConfiguracion,
  recetario: KitGalletasRecetario,
  catalogo: PastelConfigCatalogo,
): KitGalletasCosto {
  const resumen = resumenKit(config.galletas, recetario);
  const baseItems: BaseEstructuralItem[] = [];
  const faltantes: string[] = [];

  const agregar = (
    prefijo: string,
    nombre: string,
    costoUnidadMinima: number | null,
    activo: boolean,
    cantidad: number,
    unidad: string,
  ) => {
    if (!activo || costoUnidadMinima == null) {
      faltantes.push(nombre);
      return;
    }
    baseItems.push({
      concepto: `${prefijo}: ${nombre}`,
      costoBase: cantidad * costoUnidadMinima,
      detalle: `${cantidad}${unidad}`,
    });
  };

  for (const [prefijo, receta] of [
    ["Masa", recetario.masa],
    ["Royal", recetario.royal],
  ] as const) {
    for (const i of receta.ingredientes)
      agregar(prefijo, i.nombre, i.costoUnidadMinima, i.activo, cantidadPara(i, receta, resumen.galletas), i.unidad);
  }
  const manga = recetario.ajustes.manga;
  if (manga) agregar("Mangas", manga.nombre, manga.costoUnidadMinima, manga.activo, resumen.mangas, "pieza");

  const desglose = calcularCostoDesglose(
    baseItems,
    config,
    catalogo,
    1,
    `${resumen.galletas} galletas`,
    1,
    recetario.ajustes.manoDeObraMinimo,
    "dinamico",
  );
  return { desglose, faltantes: [...new Set(faltantes)] };
}
