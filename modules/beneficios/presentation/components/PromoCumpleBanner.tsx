import PromoBanner, { bannerCta, bannerEnlace } from "@/core/components/promo-banner/PromoBanner";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Descuento anunciado del mes de cumpleaños. Se pide por WhatsApp y se aplica a
 * mano: es independiente del cupón automático (tabla `beneficios`, "cumpleanos").
 */
const DESCUENTO_CUMPLE = 15;
const WHATSAPP = "https://wa.me/5214433853472?text=";

const OPCIONES = [
  { key: "pasteles", href: "/cake" },
  { key: "gelatinas", href: "/jelly" },
  { key: "muffins", href: "/desserts" },
] as const;

export default function PromoCumpleBanner({ anterior, siguiente }: { anterior: string; siguiente: string }) {
  const t = useTranslations("beneficios.cumple");
  const porcentaje = DESCUENTO_CUMPLE;

  return (
    <PromoBanner
      id="promo-cumple-titulo"
      imagen="/img/promo-birthday.webp"
      encuadre="object-[82%_30%] lg:object-[70%_35%]"
      lado="izquierda"
      titulo={t("title")}
      descripcion={t("desc")}
      anterior={anterior}
      siguiente={siguiente}
    >
      <p className="mt-4 border-t border-crema/20 pt-4 lg:mt-6 lg:pt-5">
        <span className="block font-subtitle text-3xl leading-none text-oro-texto [font-variant-numeric:lining-nums] lg:text-[2.5rem]">
          {t("descuento", { porcentaje })}
        </span>
        <span className="mt-1.5 block font-body text-sm text-crema/85 lg:text-base">{t("aplica")}</span>
      </p>

      <div className="mt-5 lg:mt-7">
        <a
          href={WHATSAPP + encodeURIComponent(t("mensaje", { porcentaje }))}
          target="_blank"
          rel="noopener noreferrer"
          className={bannerCta}
        >
          {t("cta", { porcentaje })}
        </a>
        <ul aria-label={t("ver")} className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          {OPCIONES.map((o) => (
            <li key={o.key}>
              <Link href={o.href} className={bannerEnlace}>{t(o.key)}</Link>
            </li>
          ))}
        </ul>
      </div>
    </PromoBanner>
  );
}
