import AppBar from "@/core/components/app-bar/AppBar";
import FooterBar from "@/core/components/footer-bar/FooterBar";
import { tonoHex } from "@/core/components/section-cover/SectionCover";
import { HeaderWaveRibbon } from "@/core/components/wave-divider/WaveDivider";
import Images from "@/core/assets/Images";
import { Link } from "@/i18n/navigation";
import { hayDuosActivos } from "@/modules/beneficios/data/datasources/DuosActivos.datasource";
import { descuentoCumpleClientes } from "@/modules/beneficios/data/datasources/DescuentoCumple.datasource";
import ClubBeneficios from "@/modules/beneficios/presentation/components/ClubBeneficios";
import PromoCumpleBanner from "@/modules/beneficios/presentation/components/PromoCumpleBanner";
import PromoDuoBanner from "@/modules/home/presentation/components/PromoDuoBanner";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

// Los dúos se apagan desde el admin: se revisa en cada visita.
export const dynamic = "force-dynamic";

const CREMA = "#FAF3E0";

export async function generateMetadata() {
  const [t, tm] = await Promise.all([getTranslations("beneficios"), getTranslations("mainnav")]);
  return { title: `${tm("beneficios")} · Hey Cookie`, description: t("desc") };
}

export default async function BeneficiosPage() {
  const [duos, descuentoClientes, t] = await Promise.all([hayDuosActivos(), descuentoCumpleClientes(), getTranslations("beneficios")]);
  const barra = tonoHex("caramelo");
  const rosa = tonoHex("rosa");

  return (
    <main className="bg-crema">
      <div className="relative z-9" style={{ backgroundColor: barra }}>
        <div className="flex h-[60px] md:h-[70px]">
          <div className="relative w-[100px] h-[86px] ml-3 lg:ml-8 md:-mt-1 overflow-visible">
            <Link href="/">
              <Image src={Images.logoShortOpacity} unoptimized alt="Hey Cookie" width={100} height={100} className="absolute cursor-pointer" />
            </Link>
          </div>
          <AppBar />
        </div>
      </div>
      <HeaderWaveRibbon topFill={barra} bottomFill={CREMA} />

      <div className="relative -mt-0.5 bg-crema">
      <header className="mx-auto max-w-3xl px-6 pb-8 pt-6 text-center md:pb-10 md:pt-8">
        <h1 className="font-title-light text-[clamp(2.25rem,5vw,4rem)] leading-[1.05] text-espresso text-balance">{t("title")}</h1>
        <p className="mx-auto mt-3 max-w-[48ch] font-body text-sm leading-relaxed text-espresso/80 md:text-base">{t("desc")}</p>
      </header>
      </div>

      {duos && <PromoDuoBanner anterior={CREMA} siguiente={rosa} hrefGalletas="/#galletas" prioridad />}

      <ClubBeneficios fondo={duos ? rosa : CREMA} />

      <PromoCumpleBanner anterior={duos ? rosa : CREMA} siguiente={CREMA} descuentoClientes={descuentoClientes} />

      <FooterBar />
    </main>
  );
}
