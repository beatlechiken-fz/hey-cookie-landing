import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  PRECIOS_DUO,
  type GrupoDuo,
} from "@/modules/admin/store/domain/entities/Promocion.entity";

const WAVE =
  "M0,60 C120,100 240,20 360,60 C480,100 600,20 720,60 C840,100 960,20 1080,60 C1200,100 1320,20 1440,60 L1440,140 L0,140 Z";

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
}

/**
 * Banner de los dúos de los viernes. La foto tiene a la pareja a la izquierda y
 * pared libre a la derecha: en escritorio el texto va sobre la pared; en
 * celular la foto queda arriba y se funde con el fondo donde va el texto.
 */
export default function PromoDuoBanner({ anterior, siguiente }: Props) {
  const t = useTranslations("home.duo");

  return (
    <section
      aria-labelledby="promo-duo-titulo"
      className="relative flex min-h-[75svh] items-end overflow-hidden bg-cafe-footer lg:items-center"
    >
      <div className="absolute inset-x-0 top-0 h-[50%] lg:h-full">
        <Image
          src="/img/promo-duo.webp"
          alt=""
          fill
          // Ya viene ligera (~100 KB): sin pasar por el optimizador de Vercel,
          // que responde 402 al agotarse su cuota mensual.
          unoptimized
          className="object-cover object-[8%_35%] lg:object-[0%_40%]"
        />
        {/* Celular: la foto se funde hacia abajo. Escritorio: penumbra desde la
            derecha, donde va el texto, y una viñeta leve en el resto. */}
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(38,17,2,0.1)_35%,#261102_100%)] lg:hidden" />
        <div aria-hidden="true" className="absolute inset-0 hidden bg-[linear-gradient(to_left,rgba(38,17,2,0.9)_0%,rgba(38,17,2,0.84)_38%,rgba(38,17,2,0.35)_58%,rgba(38,17,2,0.05)_75%)] lg:block" />
      </div>

      <svg viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -top-px left-0 z-10 h-12 w-full rotate-180 md:h-16">
        <path d={WAVE} fill={anterior} />
      </svg>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-14 pt-44 lg:pb-20 lg:pt-20">
        <div className="lg:ml-auto lg:w-[46%]">
          <h2
            id="promo-duo-titulo"
            className="font-title-light text-[clamp(1.6rem,4.2vw,3.5rem)] leading-[1.05] text-crema text-balance"
          >
            {t("title")}
          </h2>
          <p className="mt-2 max-w-[42ch] font-body text-sm leading-relaxed lg:mt-3 text-crema/85 lg:text-base">
            {t("desc")}
          </p>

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

          <div className="mt-5 flex lg:mt-7 flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href="#galletas"
              className="inline-flex rounded-full bg-crema px-6 py-3 font-body font-semibold text-espresso transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crema"
            >
              {t("cta")}
            </a>
            <Link
              href="/desserts"
              className="font-body text-sm font-semibold text-crema underline decoration-crema/40 underline-offset-4 transition-colors hover:decoration-crema focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-crema"
            >
              {t("brownies")}
            </Link>
          </div>
        </div>
      </div>

      <svg viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -bottom-px left-0 z-10 h-12 w-full md:h-16">
        <path d={WAVE} fill={siguiente} />
      </svg>
    </section>
  );
}
