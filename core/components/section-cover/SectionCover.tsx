import ProductImage from "@/core/components/product-image/ProductImage";
import type { ReactNode } from "react";

/**
 * Portada corta de sección (rediseño 2026-10): banda pastel con título serif
 * y un producto emplatado que "se sale" de la banda y se monta sobre la onda.
 * Es corta a propósito (~280–340px): los productos empiezan justo debajo.
 *
 * `imagen` acepta la portada propia de la sección (core/data/portadas.ts) o,
 * mientras no exista, la foto de un producto de la sección.
 */

const TONO_HEX = {
  rosa: "#F6DDE4",
  olivo: "#E4E8D3",
  menta: "#DCEBDD",
  caramelo: "#F1DCC9",
  durazno: "#F9E1D2",
  lila: "#E9DFF0",
  calabaza: "#F8DCC4",
  // Fondo base de la página (bloques que no son de categoría, p. ej. Eventos).
  crema: "#FAF3E0",
  // Temporadas (fondo oscuro, texto claro): Halloween & Día de muertos y Navidad.
  noche: "#34203F",
  pino: "#1F3D2D",
} as const;

/** Fondo de la banda de productos bajo la portada de cada temporada. */
const BANDA_TEMPORADA = {
  noche: { fondo: "#1E1517", clase: "bg-noche", kicker: "text-calabaza-texto" },
  pino: { fondo: "#12261C", clase: "bg-pino", kicker: "text-oro-texto" },
} as const;

export type TonoTemporada = keyof typeof BANDA_TEMPORADA;

export type TonoPortada = keyof typeof TONO_HEX;

/** Color de fondo de una portada (para empatar ondas de la sección anterior). */
export function tonoHex(tono: TonoPortada): string {
  return TONO_HEX[tono];
}

/** Color de la banda de productos de una temporada (para empatar ondas). */
export function fondoTemporada(tono: TonoTemporada): string {
  return BANDA_TEMPORADA[tono].fondo;
}

interface Props {
  id?: string;
  kicker: string;
  titulo: string;
  descripcion?: string | null;
  tono: TonoPortada;
  imagen?: string | null;
  /** Botones extra (p. ej. "Descargar menú"). */
  acciones?: ReactNode;
  /** Color de lo que sigue debajo (la onda se rellena con él). */
  siguiente?: string;
  /** Usa h1 en páginas propias (/cake, /jelly…); h2 dentro de la home. */
  nivel?: "h1" | "h2";
  /** Versión en espejo: imagen a la derecha y texto alineado a la derecha. */
  espejo?: boolean;
}

export default function SectionCover({
  id,
  kicker,
  titulo,
  descripcion,
  tono,
  imagen,
  acciones,
  siguiente = "#FAF3E0",
  nivel = "h2",
  espejo = false,
}: Props) {
  const Heading = nivel;
  const oscuro = tono === "noche" || tono === "pino";
  return (
    <header
      id={id}
      className="relative scroll-mt-20"
      style={{ backgroundColor: TONO_HEX[tono] }}
    >
      {/* Plato primero y luego el texto, centrados verticalmente dentro de
          la portada (pedido del cliente: el círculo no debe bajar al contenido). */}
      <div className={`relative z-10 mx-auto flex max-w-6xl items-center ${espejo ? "flex-row-reverse text-right" : ""} gap-5 px-6 pb-20 pt-12 sm:gap-8 md:gap-12 md:pb-24 md:pt-16`}>
        {imagen && (
          <div className="relative w-32 shrink-0 sm:w-40 md:w-64">
            <div
              aria-hidden="true"
              className="absolute inset-x-[12%] -bottom-3 h-[12%] rounded-full bg-espresso/25 blur-lg"
            />
            <div className={`relative aspect-square rounded-full ${oscuro ? "bg-crema" : "bg-white"} p-[2.5%] shadow-[0_18px_36px_-14px_rgba(58,31,20,0.5)]`}>
              <div className="relative h-full w-full overflow-hidden rounded-full">
                <ProductImage src={imagen} alt="" fill sizes="(max-width: 640px) 128px, (max-width: 768px) 160px, 256px" className="object-cover" />
              </div>
            </div>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <p className={`font-body text-xs font-semibold uppercase tracking-[0.25em] ${oscuro ? BANDA_TEMPORADA[tono as TonoTemporada].kicker : "text-cacao"}`}>
            {kicker}
          </p>
          <Heading className={`mt-2 font-title-light text-[clamp(1.6rem,4.2vw,3.5rem)] leading-[1.05] ${oscuro ? "text-crema" : "text-espresso"}`}>
            {titulo}
          </Heading>
          {descripcion && (
            <p className={`mt-3 max-w-[46ch] ${espejo ? "ml-auto" : ""} font-body text-sm md:text-base leading-relaxed ${oscuro ? "text-crema/80" : "text-espresso/80"}`}>
              {descripcion}
            </p>
          )}
          {acciones && (
            <div className={`mt-5 flex flex-wrap gap-3 ${espejo ? "justify-end" : ""}`}>{acciones}</div>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 1440 140"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute -bottom-px left-0 h-14 w-full md:h-20 pointer-events-none"
      >
        <path
          d="M0,60 C120,100 240,20 360,60 C480,100 600,20 720,60 C840,100 960,20 1080,60 C1200,100 1320,20 1440,60 L1440,140 L0,140 Z"
          fill={siguiente}
        />
      </svg>
    </header>
  );
}

const ONDA =
  "M0,60 C120,100 240,20 360,60 C480,100 600,20 720,60 C840,100 960,20 1080,60 C1200,100 1320,20 1440,60 L1440,140 L0,140 Z";

interface BandaProps extends Omit<Props, "tono" | "siguiente"> {
  children: ReactNode;
  tono: TonoTemporada;
  /** Color de lo que hay arriba; si se pasa, abre con una onda de ese color. */
  anterior?: string;
  /** Color de lo que sigue abajo (la onda final se rellena con él). */
  siguiente?: string;
}

/**
 * Sección de temporada: portada oscura (morado noche o verde pino) y productos
 * sobre un fondo aún más oscuro, con ondas de entrada y salida. Es el único
 * lugar donde el sitio rompe su paleta clara.
 */
export function BandaTemporada({ children, tono, anterior, siguiente = "#FAF3E0", ...cover }: BandaProps) {
  const banda = BANDA_TEMPORADA[tono];
  return (
    <section aria-label={cover.titulo} className={`relative ${banda.clase}`}>
      {anterior && (
        <svg viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -top-px left-0 z-20 h-12 w-full rotate-180 md:h-16">
          <path d={ONDA} fill={anterior} />
        </svg>
      )}
      <SectionCover {...cover} tono={tono} siguiente={banda.fondo} />
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-14 sm:px-6 md:pb-28 md:pt-20">{children}</div>
      <svg viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -bottom-px left-0 h-14 w-full md:h-20">
        <path d={ONDA} fill={siguiente} />
      </svg>
    </section>
  );
}
