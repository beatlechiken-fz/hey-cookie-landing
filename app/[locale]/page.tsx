import { getTranslations } from "next-intl/server";
import FooterBar from "@/core/components/footer-bar/FooterBar";
import SectionCover, { BandaTemporada, fondoTemporada, tonoHex } from "@/core/components/section-cover/SectionCover";
import { portadaDe } from "@/core/data/portadas";
import { Link } from "@/i18n/navigation";
import Hero from "@/modules/home/presentation/components/Hero";
import Cookies from "@/modules/home/presentation/components/Cookies";
import CategoryCards from "@/modules/home/presentation/components/CategoryCards";
import PromoDuoBanner from "@/modules/home/presentation/components/PromoDuoBanner";
import SectionChips from "@/modules/home/presentation/components/SectionChips";
import { ArmaTuPastelBlock, EventosBlock } from "@/modules/home/presentation/components/HomeFeatures";
import ProductGrid from "@/modules/cake/presentation/components/ProductGrid";
import { fetchCatalogoPublico } from "@/modules/cake/data/datasources/CatalogoPublico.datasource";
import { getSupabaseAdmin } from "@/core/helpers/supabase";
import type { GalletaPublica } from "@/modules/home/presentation/components/Cookies";
import { esDuo, parsePromo } from "@/modules/admin/store/domain/entities/Promocion.entity";
import { toEntity as productoFromRow } from "@/modules/admin/store/data/datasources/Producto.datasource";
import { getPastelConfigCatalogoPublico } from "@/modules/admin/store/data/datasources/PastelConfigPublico.datasource";
import type { PastelConfigCatalogo } from "@/modules/admin/store/domain/entities/PastelPersonalizado.entity";
import { precioPublicoProducto } from "@/modules/admin/store/domain/usecases/PrecioPublico.usecase";
import { TEMPORADA, esDeTemporada } from "@/core/data/temporada";
import { fetchTemporada, type ProductoTemporada } from "@/modules/cake/data/datasources/Temporada.datasource";
import TemporadaGrid from "@/modules/cake/presentation/components/TemporadaGrid";
import TemporadaAcciones, { TemporadaVerCompleto } from "@/modules/cake/presentation/components/TemporadaAcciones";

/** Destacados de temporada para la home: hasta 2 por categoría, en orden de menú. */
function destacados(items: ProductoTemporada[]): ProductoTemporada[] {
  return (["pastel", "dessert", "gelatina", "cookie"] as const).flatMap((c) =>
    items.filter((i) => i.producto.categoria === c).slice(0, 2),
  );
}

/**
 * Galletas activas de una línea (sweet/fitness). Su precio sale de la misma
 * regla que el catálogo y el admin (precioPublicoProducto): precio fijo del
 * tamaño predeterminado o del producto; si no hay, el sugerido redondeado.
 */
async function fetchGalletas(
  linea: "sweet" | "fitness",
  catalogo: Promise<PastelConfigCatalogo | null>,
): Promise<GalletaPublica[]> {
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("productos")
      .select("*")
      .eq("categoria", "cookie")
      .eq("activo", true)
      .eq("linea", linea)
      .order("nombre");

    if (error) return [];
    const cat = await catalogo;

    return (data ?? []).filter((row: any) => !esDeTemporada(row)).map((row: any): GalletaPublica => {
      const p = productoFromRow(row);
      let precio: number | null = null;
      try {
        precio = cat ? precioPublicoProducto(p, cat) : null;
      } catch {
        precio = null;
      }
      return {
        id: p.id,
        nombre: p.nombre,
        descripcion: p.descripcion,
        imagenUrl: p.imagenUrl,
        precioEstablecido: precio,
        linea: (row.linea ?? linea) as GalletaPublica["linea"],
        promo: parsePromo(row.promo),
      };
    });
  } catch {
    return [];
  }
}

const CONTENIDO = "mx-auto max-w-6xl px-4 pb-10 pt-14 sm:px-6 md:pt-20";

export default async function Home() {
  const catalogoCostos = getPastelConfigCatalogoPublico().catch(() => null);
  const [sweet, fitness, catalogoPasteles, temporada, t, tc, tt] = await Promise.all([
    fetchGalletas("sweet", catalogoCostos),
    fetchGalletas("fitness", catalogoCostos),
    fetchCatalogoPublico("pastel"),
    fetchTemporada(),
    getTranslations("home"),
    getTranslations("cookies"),
    getTranslations(TEMPORADA?.mensajes ?? "navidad"),
  ]);
  const pasteles = {
    ...catalogoPasteles,
    productos: catalogoPasteles.productos.filter((p) => !esDeTemporada(p)),
  };
  const temporadaHome = destacados(temporada);
  const hayTemporada = !!TEMPORADA && temporadaHome.length > 0;
  // El banner sale mientras haya galletas con dúo; al quitarles la promo, desaparece.
  const hayDuos = sweet.some((g) => g.promo && esDuo(g.promo));

  return (
    <main className="bg-crema min-h-full">
      <Hero />

      <CategoryCards />

      <SectionChips temporada={hayTemporada} />

      {TEMPORADA && temporadaHome.length > 0 && (
        <BandaTemporada
          id="temporada"
          tono={TEMPORADA.tono}
          kicker={tt("kicker")}
          titulo={tt("title")}
          descripcion={tt("desc")}
          imagen={portadaDe("temporada", temporadaHome[0]?.producto.imagenUrl)}
          anterior="#FAF3E0"
          siguiente={hayDuos ? fondoTemporada(TEMPORADA.tono) : tonoHex("rosa")}
          acciones={<TemporadaAcciones />}
        >
          <TemporadaGrid items={temporadaHome} tono={TEMPORADA.tono} vacio={tt("proximamente")} mostrarLinea />
          <TemporadaVerCompleto />
        </BandaTemporada>
      )}

      {hayDuos && (
        <PromoDuoBanner
          anterior={hayTemporada && TEMPORADA ? fondoTemporada(TEMPORADA.tono) : "#FAF3E0"}
          siguiente={tonoHex("rosa")}
        />
      )}

      <section aria-label={tc("title")}>
        <SectionCover
          id="galletas"
          kicker={t("galletas.kicker")}
          titulo={tc("title")}
          descripcion={t("galletas.desc")}
          tono="rosa"
          imagen={portadaDe("galletas", sweet[0]?.imagenUrl)}
        />
        <div className={CONTENIDO}>
          <Cookies productos={sweet} />
        </div>
      </section>

      <section aria-label={tc("titleFiness")}>
        <SectionCover
          id="fitness"
          kicker={t("fitness.kicker")}
          titulo={tc("titleFiness")}
          descripcion={t("fitness.desc")}
          tono="olivo"
          imagen={portadaDe("fitness", fitness[0]?.imagenUrl)}
        />
        <div className={CONTENIDO}>
          <Cookies productos={fitness} />
        </div>
      </section>

      <section aria-label={t("pasteles.kicker")}>
        <SectionCover
          id="pasteles"
          kicker={t("pasteles.kicker")}
          titulo={t("chips.pasteles")}
          descripcion={t("pasteles.desc")}
          tono="caramelo"
          imagen={portadaDe("pasteles", pasteles.productos[0]?.imagenUrl)}
          acciones={
            <Link
              href="/cake"
              className="inline-flex rounded-full border-2 border-espresso/70 px-5 py-2 font-body text-sm font-semibold text-espresso transition-colors hover:bg-espresso hover:text-crema"
            >
              {t("pasteles.verTodos")}
            </Link>
          }
        />
        <div className={CONTENIDO}>
          <ProductGrid
            items={pasteles.productos.map((producto) => ({
              producto,
              precio: pasteles.precios[producto.id] ?? null,
              incluye: pasteles.incluye[producto.id] ?? [],
            }))}
          />
        </div>
      </section>

      <ArmaTuPastelBlock />

      <EventosBlock />

      <FooterBar />
    </main>
  );
}
