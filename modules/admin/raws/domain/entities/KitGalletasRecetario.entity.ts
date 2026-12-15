// src/modules/admin/raws/domain/entities/KitGalletasRecetario.entity.ts
//
// Recetario del "Kit de galletas para decorar": la masa y el royal icing
// (tablas `kit_galletas_recetas` + `kit_galletas_receta_ingredientes`) y los
// ajustes del kit (`kit_galletas_config`, una sola fila). Cada receta guarda
// sus cantidades para `rindeGalletas` galletas; el kit las escala.

export type KitRecetaClave = "masa" | "royal";

export interface KitRecetaIngrediente {
  ingredienteId: string;
  nombre: string;
  unidad: string;
  cantidad: number;
  costoUnidadMinima: number | null;
  /** false si el insumo se desactivó en Insumos (no suma al costo). */
  activo: boolean;
}

export interface KitReceta {
  id: string;
  clave: KitRecetaClave;
  nombre: string;
  rindeGalletas: number;
  elaboracion: string | null;
  ingredientes: KitRecetaIngrediente[];
}

export interface KitManga {
  ingredienteId: string;
  nombre: string;
  costoUnidadMinima: number | null;
  activo: boolean;
}

export interface KitGalletasAjustes {
  minGalletas: number;
  maxGalletas: number;
  manoDeObraMinimo: number;
  /** Una manga no lleva más de esto; si el royal no cabe, se agregan mangas. */
  gramosMaxManga: number;
  diametroCm: number;
  manga: KitManga | null;
}

export interface KitGalletasRecetario {
  ajustes: KitGalletasAjustes;
  masa: KitReceta;
  royal: KitReceta;
}

export interface UpdateKitRecetaDTO {
  nombre: string;
  rindeGalletas: number;
  elaboracion: string | null;
  ingredientes: { ingredienteId: string; cantidad: number }[];
}

export interface UpdateKitGalletasDTO {
  ajustes: {
    minGalletas: number;
    maxGalletas: number;
    manoDeObraMinimo: number;
    gramosMaxManga: number;
    diametroCm: number;
    mangaIngredienteId: string | null;
  };
  masa: UpdateKitRecetaDTO;
  royal: UpdateKitRecetaDTO;
}
