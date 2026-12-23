import PromoBanner, { bannerCta, bannerEnlace } from "@/core/components/promo-banner/PromoBanner";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  PRECIOS_DUO,
  type GrupoDuo,
} from "@/modules/admin/store/domain/entities/Promocion.entity";

/** Combinaciones en orden de precio; el texto vive en `home.duo.combos`. */
const COMBOS = [
  ["clasica", "clasica"],
  ["clasica", "premium"],
  ["premium", "premium"],
  ["clasica", "brownie"],
  ["premium", "brownie"],
  ["brownie", "brownie"],
] as const satisfies readonly (readonly [GrupoDuo, GrupoDuo])[];

interface Props {
  /** Color de la sección de arriba y de la de abajo (rellenan las ondas). */
  anterior: string;
  siguiente: string;
  /** Adónde lleva el botón: la sección de galletas de la home. */
  hrefGalletas?: string;
  prioridad?: boolean;
}

/** Dúos de los viernes (home y /beneficios). */
export default function PromoDuoBanner({ anterior, siguiente, hrefGalletas = "#galletas", prioridad }: Props) {
  const t = useTranslations("home.duo");

  return (
    <PromoBanner
      id="promo-duo-titulo"
      imagen="/img/promo-duo.webp"
      encuadre="object-[8%_35%] lg:object-[0%_40%]"
      lado="derecha"
      titulo={t("title")}
      descripcion={t("desc")}
      anterior={anterior}
      siguiente={siguiente}
      prioridad={prioridad}
    >
      <ul className="mt-4 grid grid-cols-3 gap-x-4 gap-y-3 border-t border-crema/20 pt-4 lg:mt-6 lg:gap-x-6 lg:gap-y-4 lg:pt-5">
        {COMBOS.map(([a, b]) => (
          <li key={`${a}-${b}`} className="flex flex-col">
            <span className="font-subtitle text-2xl leading-none text-oro-texto [font-variant-numeric:lining-nums] lg:text-[1.75rem]">
              ${PRECIOS_DUO[a][b]}
            </span>
            <span className="mt-1 font-body text-xs leading-snug lg:mt-1.5 text-crema/85 lg:text-sm">
              {t(`combos.${a}-${b}`)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-7">
        {hrefGalletas.startsWith("#") ? (
          <a href={hrefGalletas} className={bannerCta}>{t("cta")}</a>
        ) : (
          <Link href={hrefGalletas} className={bannerCta}>{t("cta")}</Link>
        )}
        <Link href="/desserts" className={bannerEnlace}>{t("brownies")}</Link>
      </div>
    </PromoBanner>
  );
}
