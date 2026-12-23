import { getSupabaseAdmin } from "@/core/helpers/supabase";
import { esDuo, parsePromo } from "@/modules/admin/store/domain/entities/Promocion.entity";

/** ¿Hay galletas sweet activas con promo de dúo? (misma regla que la home). */
export async function hayDuosActivos(): Promise<boolean> {
  const { data } = await getSupabaseAdmin()
    .from("productos")
    .select("promo")
    .eq("categoria", "cookie")
    .eq("linea", "sweet")
    .eq("activo", true)
    .not("promo", "is", null);
  return (data ?? []).some((p) => {
    const promo = parsePromo(p.promo);
    return !!promo && esDuo(promo);
  });
}
