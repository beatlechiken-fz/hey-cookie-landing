import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  CASHBACK_PORCENTAJE,
  cashbackDeOrden,
} from "@/modules/admin/store/domain/entities/Cashback.entity";

/** Compras de muestra del estado de cuenta (el cashback se calcula con la regla real). */
const EJEMPLO = [
  { key: "pastel", monto: 650 },
  { key: "galletas", monto: 300 },
  { key: "postre", monto: 450 },
] as const;

const dinero = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Beneficios de tener cuenta: lista a la izquierda y muestra de la cuenta a la derecha. */
export default function ClubBeneficios({ fondo }: { fondo: string }) {
  const t = useTranslations("beneficios.club");
  const porcentaje = Math.round(CASHBACK_PORCENTAJE * 100);
  const total = EJEMPLO.reduce((s, e) => s + cashbackDeOrden(e.monto), 0);

  return (
    <section aria-labelledby="club-titulo" style={{ backgroundColor: fondo }}>
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-14 md:py-20 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
        <div>
          <h2 id="club-titulo" className="font-title-light text-[clamp(1.75rem,4.2vw,3.5rem)] leading-[1.05] text-espresso text-balance">
            {t("title")}
          </h2>
          <p className="mt-3 max-w-[50ch] font-body text-sm leading-relaxed text-espresso/80 md:text-base">{t("desc")}</p>

          <dl className="mt-8 divide-y divide-espresso/15 border-y border-espresso/15">
            {(["cashback", "cupones", "pedidos"] as const).map((k) => (
              <div key={k} className="py-5">
                <dt className="font-subtitle text-xl font-medium leading-tight text-espresso [font-variant-numeric:lining-nums] md:text-2xl">
                  {t(`${k}.title`, { porcentaje })}
                </dt>
                <dd className="mt-1.5 max-w-[52ch] font-body text-sm leading-relaxed text-espresso/80 md:text-base">
                  {t(`${k}.desc`)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link
              href="/club/login"
              className="inline-flex rounded-full bg-frambuesa px-6 py-3 font-body font-semibold text-white shadow-[0_8px_24px_-10px_rgba(122,36,64,0.6)] transition-colors hover:bg-frambuesa-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso"
            >
              {t("cta")}
            </Link>
            <Link
              href="/club/signin"
              className="font-body text-sm font-semibold text-espresso underline decoration-espresso/40 underline-offset-4 transition-colors hover:decoration-espresso focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-espresso"
            >
              {t("crear")}
            </Link>
          </div>
        </div>

        <figure className="mx-auto w-full max-w-sm rotate-[-1.5deg] rounded-[20px] bg-white px-6 pb-6 pt-5 shadow-[0_24px_48px_-24px_rgba(58,31,20,0.45)]">
          <figcaption className="flex items-baseline justify-between gap-4">
            <span className="font-subtitle text-xl text-espresso">{t("ejemplo.title")}</span>
            <span className="font-body text-xs text-espresso/70">{t("ejemplo.kicker")}</span>
          </figcaption>
          <ul className="mt-4 divide-y divide-dashed divide-espresso/20 border-t border-dashed border-espresso/20">
            {EJEMPLO.map((e) => (
              <li key={e.key} className="flex items-center justify-between gap-4 py-3.5 font-body">
                <span>
                  <span className="block text-sm font-semibold text-espresso">{t(`ejemplo.${e.key}`)}</span>
                  <span className="block text-xs text-espresso/70">{t("ejemplo.compra", { monto: dinero(e.monto) })}</span>
                </span>
                <span className="font-semibold tabular-nums text-espresso">+{dinero(cashbackDeOrden(e.monto))}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 flex items-end justify-between gap-4 border-t border-espresso pt-4">
            <span className="font-body text-sm text-espresso/80">{t("ejemplo.total")}</span>
            <span className="font-subtitle text-4xl leading-none text-frambuesa-texto [font-variant-numeric:lining-nums]">{dinero(total)}</span>
          </p>
        </figure>
      </div>
    </section>
  );
}
