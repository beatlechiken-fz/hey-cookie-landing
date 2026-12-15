import { getSupabaseAdmin } from "@/core/helpers/supabase";
import type {
  KitGalletasRecetario,
  KitReceta,
  KitRecetaClave,
  UpdateKitGalletasDTO,
  UpdateKitRecetaDTO,
} from "../../domain/entities/KitGalletasRecetario.entity";

interface IngredienteRow {
  id: string;
  nombre: string;
  unidad_base: string;
  costo_unidad_minima: number | string | null;
  activo: boolean;
}

interface RecetaRow {
  id: string;
  clave: KitRecetaClave;
  nombre: string;
  rinde_galletas: number | string;
  elaboracion: string | null;
  ingredientes: {
    cantidad: number | string;
    orden: number;
    ingrediente: IngredienteRow | null;
  }[];
}

interface ConfigRow {
  min_galletas: number;
  max_galletas: number;
  mano_de_obra_minimo: number | string;
  gramos_max_manga: number | string;
  diametro_cm: number | string;
  manga: IngredienteRow | null;
}

const num = (v: number | string | null | undefined) => (v == null ? null : Number(v));

function toReceta(row: RecetaRow): KitReceta {
  return {
    id: row.id,
    clave: row.clave,
    nombre: row.nombre,
    rindeGalletas: Number(row.rinde_galletas),
    elaboracion: row.elaboracion,
    ingredientes: [...(row.ingredientes ?? [])]
      .sort((a, b) => a.orden - b.orden)
      .filter((i) => i.ingrediente)
      .map((i) => ({
        ingredienteId: i.ingrediente!.id,
        nombre: i.ingrediente!.nombre,
        unidad: i.ingrediente!.unidad_base,
        cantidad: Number(i.cantidad),
        costoUnidadMinima: num(i.ingrediente!.costo_unidad_minima),
        activo: i.ingrediente!.activo,
      })),
  };
}

export class KitGalletasRecetarioSupabaseDatasource {
  async get(): Promise<KitGalletasRecetario> {
    const db = getSupabaseAdmin();
    const ING = "id, nombre, unidad_base, costo_unidad_minima, activo";
    const [{ data: recetas, error: e1 }, { data: config, error: e2 }] = await Promise.all([
      db
        .from("kit_galletas_recetas")
        .select(
          `id, clave, nombre, rinde_galletas, elaboracion,
           ingredientes:kit_galletas_receta_ingredientes (cantidad, orden, ingrediente:ingredientes (${ING}))`,
        ),
      db
        .from("kit_galletas_config")
        .select(
          `min_galletas, max_galletas, mano_de_obra_minimo, gramos_max_manga, diametro_cm,
           manga:ingredientes (${ING})`,
        )
        .eq("id", 1)
        .single(),
    ]);
    if (e1) throw new Error(e1.message);
    if (e2) throw new Error(e2.message);

    const rows = (recetas ?? []) as unknown as RecetaRow[];
    const masa = rows.find((r) => r.clave === "masa");
    const royal = rows.find((r) => r.clave === "royal");
    if (!masa || !royal) throw new Error("Falta la receta de masa o de royal del kit de galletas");

    const c = config as unknown as ConfigRow;
    return {
      ajustes: {
        minGalletas: c.min_galletas,
        maxGalletas: c.max_galletas,
        manoDeObraMinimo: Number(c.mano_de_obra_minimo),
        gramosMaxManga: Number(c.gramos_max_manga),
        diametroCm: Number(c.diametro_cm),
        manga: c.manga
          ? {
              ingredienteId: c.manga.id,
              nombre: c.manga.nombre,
              costoUnidadMinima: num(c.manga.costo_unidad_minima),
              activo: c.manga.activo,
            }
          : null,
      },
      masa: toReceta(masa),
      royal: toReceta(royal),
    };
  }

  private async updateReceta(clave: KitRecetaClave, dto: UpdateKitRecetaDTO) {
    const db = getSupabaseAdmin();
    const { data: receta, error } = await db
      .from("kit_galletas_recetas")
      .update({
        nombre: dto.nombre,
        rinde_galletas: dto.rindeGalletas,
        elaboracion: dto.elaboracion,
      })
      .eq("clave", clave)
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { error: eDel } = await db
      .from("kit_galletas_receta_ingredientes")
      .delete()
      .eq("receta_id", receta.id);
    if (eDel) throw new Error(eDel.message);

    const filas = dto.ingredientes
      .filter((i) => i.ingredienteId && i.cantidad > 0)
      .map((i, idx) => ({
        receta_id: receta.id,
        ingrediente_id: i.ingredienteId,
        cantidad: i.cantidad,
        orden: idx + 1,
      }));
    if (filas.length > 0) {
      const { error: eIns } = await db.from("kit_galletas_receta_ingredientes").insert(filas);
      if (eIns) throw new Error(eIns.message);
    }
  }

  async update(dto: UpdateKitGalletasDTO): Promise<KitGalletasRecetario> {
    const a = dto.ajustes;
    const { error } = await getSupabaseAdmin()
      .from("kit_galletas_config")
      .update({
        min_galletas: a.minGalletas,
        max_galletas: a.maxGalletas,
        mano_de_obra_minimo: a.manoDeObraMinimo,
        gramos_max_manga: a.gramosMaxManga,
        diametro_cm: a.diametroCm,
        manga_ingrediente_id: a.mangaIngredienteId,
      })
      .eq("id", 1);
    if (error) throw new Error(error.message);

    await this.updateReceta("masa", dto.masa);
    await this.updateReceta("royal", dto.royal);
    return this.get();
  }
}
