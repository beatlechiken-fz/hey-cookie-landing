import ProductImage from "@/core/components/product-image/ProductImage";
import type { ReactNode } from "react";

const WAVE =
  "M0,60 C120,100 240,20 360,60 C480,100 600,20 720,60 C840,100 960,20 1080,60 C1200,100 1320,20 1440,60 L1440,140 L0,140 Z";

/** Dónde va el texto en escritorio: la foto se oscurece de ese lado. */
const LADO = {
  derecha: {
    foto: "",
    texto: "lg:ml-auto",
    penumbra:
      "bg-[linear-gradient(to_left,rgba(38,17,2,0.9)_0%,rgba(38,17,2,0.84)_38%,rgba(38,17,2,0.35)_58%,rgba(38,17,2,0.05)_75%)]",
  },
  // La foto se recorre a la derecha para que el texto no tape a nadie importante.
  izquierda: {
    foto: "lg:left-[20%]",
    texto: "",
    penumbra:
      "bg-[linear-gradient(to_right,#261102_0%,rgba(38,17,2,0.86)_24%,rgba(38,17,2,0.35)_46%,rgba(38,17,2,0.04)_66%)]",
  },
} as const;

interface Props {
  /** id del título (también nombra la sección). */
  id: string;
  imagen: string;
  /** Encuadre: clases object-[x_y] para celular y lg:object-[x_y]. */
  encuadre: string;
  lado: keyof typeof LADO;
  titulo: string;
  descripcion: string;
  children: ReactNode;
  /** Color de la sección de arriba y de la de abajo (rellenan las ondas). */
  anterior: string;
  siguiente: string;
  /** Cargar la foto de inmediato (banner visible al entrar). */
  prioridad?: boolean;
}

/**
 * Banner promocional al 75% de la pantalla con foto de fondo y ondas. En
 * escritorio el texto va sobre el lado oscurecido de la foto; en celular la
 * foto queda arriba y se funde con el fondo donde va el texto.
 */
export default function PromoBanner({
  id, imagen, encuadre, lado, titulo, descripcion, children, anterior, siguiente, prioridad,
}: Props) {
  const l = LADO[lado];
  return (
    <section
      aria-labelledby={id}
      className="relative flex min-h-[75svh] items-end overflow-hidden lg:items-center"
      // Los bordes llevan el color vecino: así no asoma una línea café sobre las ondas.
      style={{
        background: `linear-gradient(to bottom, ${anterior} 4px, #261102 4px calc(100% - 4px), ${siguiente} calc(100% - 4px))`,
      }}
    >
      <div className={`absolute inset-x-0 top-1 h-[50%] lg:bottom-1 lg:h-auto ${l.foto}`}>
        <ProductImage src={imagen} alt="" fill priority={prioridad} sizes="(max-width: 1024px) 150vw, 100vw" className={`object-cover ${encuadre}`} />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(38,17,2,0.1)_35%,#261102_100%)] lg:hidden" />
        <div aria-hidden="true" className={`absolute inset-0 hidden lg:block ${l.penumbra}`} />
      </div>

      <svg viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -top-px left-0 z-10 h-12 w-full rotate-180 md:h-16">
        <path d={WAVE} fill={anterior} />
      </svg>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-14 pt-44 lg:pb-20 lg:pt-20">
        <div className={`lg:w-[46%] ${l.texto}`}>
          <h2 id={id} className="font-title-light text-[clamp(1.6rem,4.2vw,3.5rem)] leading-[1.05] text-crema text-balance">
            {titulo}
          </h2>
          <p className="mt-2 max-w-[42ch] font-body text-sm leading-relaxed text-crema/85 lg:mt-3 lg:text-base">
            {descripcion}
          </p>
          {children}
        </div>
      </div>

      <svg viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -bottom-px left-0 z-10 h-12 w-full md:h-16">
        <path d={WAVE} fill={siguiente} />
      </svg>
    </section>
  );
}

export const bannerCta =
  "inline-flex rounded-full bg-crema px-6 py-3 font-body font-semibold text-espresso transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crema";
export const bannerEnlace =
  "font-body text-sm font-semibold text-crema underline decoration-crema/40 underline-offset-4 transition-colors hover:decoration-crema focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-crema";
