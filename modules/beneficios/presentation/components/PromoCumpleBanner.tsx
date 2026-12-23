import PromoBanner, { bannerCta, bannerEnlace } from "@/core/components/promo-banner/PromoBanner";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Descuento de cumpleaños para quien compra por primera vez. El de clientes sale
 * del beneficio "cumpleanos" del admin. Ambos se piden por WhatsApp, donde se
 * comprueba la fecha de cumpleaños.
 */
const DESCUENTO_NUEVOS = 15;
const WHATSAPP = "https://wa.me/5214433853472?text=";

const OPCIONES = [
  { key: "pasteles", href: "/cake" },
  { key: "gelatinas", href: "/jelly" },
  { key: "muffins", href: "/desserts" },
] as const;

interface Props {
  anterior: string;
  siguiente: string;
  /** Porcentaje para clientes (config del beneficio de cumpleaños). */
  descuentoClientes: number;
}

export default function PromoCumpleBanner({ anterior, siguiente, descuentoClientes }: Props) {
  const t = useTranslations("beneficios.cumple");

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
      <dl className="mt-4 grid max-w-md grid-cols-2 gap-x-6 border-t border-crema/20 pt-4 lg:mt-6 lg:pt-5">
        {([["clientes", descuentoClientes], ["nuevos", DESCUENTO_NUEVOS]] as const).map(([k, porcentaje]) => (
          <div key={k} className="flex flex-col-reverse justify-end">
            <dt className="mt-1.5 font-body text-sm leading-snug text-crema/85 lg:text-base">{t(k)}</dt>
            <dd className="font-subtitle text-3xl leading-none text-oro-texto [font-variant-numeric:lining-nums] lg:text-[2.75rem]">
              {porcentaje}%
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-[46ch] font-body text-xs leading-relaxed text-crema/85 lg:mt-4 lg:text-sm">{t("aplica")}</p>

      <div className="mt-5 lg:mt-7">
        <a
          href={WHATSAPP + encodeURIComponent(t("mensaje"))}
          target="_blank"
          rel="noopener noreferrer"
          className={bannerCta}
        >
          {t("cta")}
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
