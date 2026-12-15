// src/modules/admin/store/domain/entities/KitGalletas.entity.ts
//
// "Kit de galletas para decorar": galletas sin decorar + royal icing en mangas,
// para que el cliente las decore. El admin solo elige cuántas galletas,
// toppings y empaques. Las recetas (masa y royal) y los ajustes del kit viven
// en la BD (ver KitGalletasRecetario.entity en raws): cada receta trae sus
// cantidades para `rindeGalletas` galletas y aquí se escalan.

import { OPCIONES_VACIAS, type ProductoOpciones } from "./Producto.entity";
import type {
  KitGalletasAjustes,
  KitGalletasRecetario,
  KitReceta,
  KitRecetaIngrediente,
} from "@/modules/admin/raws/domain/entities/KitGalletasRecetario.entity";

/** Marca la configuración de una partida como kit (así se reconoce su origen). */
export const KIT_GALLETAS_TIPO = "kit-galletas" as const;

/** Configuración guardada en la partida: solo lo que elige el admin. */
export interface KitGalletasConfiguracion extends ProductoOpciones {
  tipo: typeof KIT_GALLETAS_TIPO;
  galletas: number;
  /** Número de kits iguales. */
  cantidad: number;
}

export const KIT_GALLETAS_CONFIG_VACIA: KitGalletasConfiguracion = {
  ...OPCIONES_VACIAS,
  tipo: KIT_GALLETAS_TIPO,
  galletas: 10,
  cantidad: 1,
};

export function esKitGalletas(conf: unknown): conf is KitGalletasConfiguracion {
  return (conf as Record<string, unknown> | null)?.tipo === KIT_GALLETAS_TIPO;
}

export function clampGalletas(n: number, ajustes: KitGalletasAjustes): number {
  if (!Number.isFinite(n)) return ajustes.minGalletas;
  return Math.min(ajustes.maxGalletas, Math.max(ajustes.minGalletas, Math.round(n)));
}

/** Cantidad de una línea de receta para N galletas, redondeada a décimas. */
export function cantidadPara(
  ing: Pick<KitRecetaIngrediente, "cantidad">,
  receta: Pick<KitReceta, "rindeGalletas">,
  galletas: number,
): number {
  return Math.round(((ing.cantidad * galletas) / receta.rindeGalletas) * 10) / 10;
}

/** Gramos (gr + ml) que da una receta para N galletas. Las piezas no pesan. */
function gramosPara(receta: KitReceta, galletas: number): number {
  return receta.ingredientes
    .filter((i) => i.unidad !== "pieza")
    .reduce((s, i) => s + (i.cantidad * galletas) / receta.rindeGalletas, 0);
}

export interface ResumenKit {
  galletas: number;
  masaG: number;
  royalG: number;
  mangas: number;
  gramosPorManga: number;
}

/**
 * Cuánta masa y royal lleva un kit, y en cuántas mangas va el royal:
 * 2 galletas o menos → 2 colores; hasta 6 → 3; más → 4, o las necesarias
 * para que ninguna pase de `gramosMaxManga` (más grande es incómoda).
 */
export function resumenKit(galletasRaw: number, recetario: KitGalletasRecetario): ResumenKit {
  const galletas = clampGalletas(galletasRaw, recetario.ajustes);
  const royalG = gramosPara(recetario.royal, galletas);
  const mangas =
    galletas <= 2
      ? 2
      : galletas <= 6
        ? 3
        : Math.max(4, Math.ceil(royalG / recetario.ajustes.gramosMaxManga));
  return {
    galletas,
    masaG: Math.round(gramosPara(recetario.masa, galletas)),
    royalG: Math.round(royalG),
    mangas,
    gramosPorManga: Math.round(royalG / mangas),
  };
}
