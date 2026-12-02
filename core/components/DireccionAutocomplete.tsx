"use client";
// Campo de dirección con sugerencias de Google Maps (Places API "New").
//
// - Con NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (o si Maps ya está cargado en la
//   página), sugiere direcciones de México con prioridad en Morelia mientras se
//   escribe; al elegir una, devuelve calle, colonia, ciudad y CP.
// - Sin clave, o si Google falla, es un campo de texto normal: el cliente
//   siempre puede escribir la dirección libremente.
//
// La clave debe tener habilitadas "Maps JavaScript API" y "Places API (New)" y
// estar restringida por referer HTTP a los dominios del sitio.

import { useEffect, useId, useRef, useState } from "react";

export interface DireccionElegida {
  calle: string;
  colonia: string;
  ciudad: string;
  cp: string;
  /** Dirección completa como la muestra Google. */
  completa: string;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Al elegir una sugerencia: sus partes, para llenar los demás campos. */
  onSelect?: (direccion: DireccionElegida) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}

// ── Tipos mínimos de la parte de Maps que se usa ─────────────────────────────

interface PlacePrediction {
  text: { toString(): string };
  mainText?: { toString(): string } | null;
  secondaryText?: { toString(): string } | null;
  toPlace(): {
    fetchFields(o: { fields: string[] }): Promise<unknown>;
    addressComponents?: { longText: string | null; types: string[] }[] | null;
    formattedAddress?: string | null;
  };
}
interface PlacesLibrary {
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions(request: Record<string, unknown>): Promise<{
      suggestions: { placePrediction: PlacePrediction | null }[];
    }>;
  };
  AutocompleteSessionToken: new () => unknown;
}
type MapsWindow = Window & {
  google?: { maps?: { importLibrary?: (name: string) => Promise<unknown> } };
  __hcMapsListo?: () => void;
};

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
/** Centro de Morelia: las sugerencias cercanas salen primero. */
const MORELIA = { lat: 19.7027, lng: -101.1923 };

let placesPromise: Promise<PlacesLibrary | null> | null = null;

/** Carga la librería de Places una sola vez. null = sin sugerencias (texto libre). */
function cargarPlaces(): Promise<PlacesLibrary | null> {
  if (placesPromise) return placesPromise;
  placesPromise = new Promise<PlacesLibrary | null>((resolve) => {
    const w = window as MapsWindow;
    const importar = () =>
      w.google?.maps?.importLibrary
        ? (w.google.maps.importLibrary("places") as Promise<PlacesLibrary>).then(resolve, () => resolve(null))
        : resolve(null);
    if (w.google?.maps?.importLibrary) return importar();
    if (!API_KEY) return resolve(null);
    w.__hcMapsListo = importar;
    const script = document.createElement("script");
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(API_KEY)}` +
      "&v=weekly&loading=async&language=es&region=MX&callback=__hcMapsListo";
    script.async = true;
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  return placesPromise;
}

function parteDe(
  componentes: { longText: string | null; types: string[] }[],
  ...tipos: string[]
): string {
  for (const tipo of tipos) {
    const c = componentes.find((x) => x.types.includes(tipo));
    if (c?.longText) return c.longText;
  }
  return "";
}

export function DireccionAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder,
  className,
  "aria-label": ariaLabel,
}: Props) {
  const listaId = useId();
  const [places, setPlaces] = useState<PlacesLibrary | null>(null);
  const [sugerencias, setSugerencias] = useState<PlacePrediction[]>([]);
  const [activa, setActiva] = useState(-1);
  const [abierta, setAbierta] = useState(false);
  const tokenRef = useRef<unknown>(null);
  // Tras elegir una sugerencia el valor cambia, pero no hay que volver a buscar.
  const omitirBusqueda = useRef(false);

  useEffect(() => {
    let vivo = true;
    cargarPlaces().then((lib) => vivo && setPlaces(lib));
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!places) return;
    if (omitirBusqueda.current) {
      omitirBusqueda.current = false;
      return;
    }
    const texto = value.trim();
    if (texto.length < 3) {
      setSugerencias([]);
      return;
    }
    let vigente = true;
    const t = setTimeout(async () => {
      try {
        tokenRef.current ??= new places.AutocompleteSessionToken();
        const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: texto,
          sessionToken: tokenRef.current,
          includedRegionCodes: ["mx"],
          locationBias: { center: MORELIA, radius: 30000 },
          language: "es-MX",
          region: "mx",
        });
        if (!vigente) return;
        const lista = suggestions
          .map((s) => s.placePrediction)
          .filter((p): p is PlacePrediction => !!p)
          .slice(0, 5);
        setSugerencias(lista);
        setActiva(-1);
        setAbierta(lista.length > 0);
      } catch {
        // Google no respondió: se sigue escribiendo a mano.
        if (vigente) setSugerencias([]);
      }
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [value, places]);

  async function elegir(p: PlacePrediction) {
    setAbierta(false);
    setSugerencias([]);
    const texto = p.mainText?.toString() || p.text.toString();
    omitirBusqueda.current = true;
    onChange(texto);
    try {
      const place = p.toPlace();
      await place.fetchFields({ fields: ["addressComponents", "formattedAddress"] });
      const comp = place.addressComponents ?? [];
      const calle = [parteDe(comp, "route"), parteDe(comp, "street_number")].filter(Boolean).join(" ");
      const direccion: DireccionElegida = {
        calle: calle || texto,
        colonia: parteDe(comp, "sublocality_level_1", "sublocality", "neighborhood"),
        ciudad: parteDe(comp, "locality", "administrative_area_level_2"),
        cp: parteDe(comp, "postal_code"),
        completa: place.formattedAddress ?? p.text.toString(),
      };
      omitirBusqueda.current = direccion.calle !== texto;
      onChange(direccion.calle);
      onSelect?.(direccion);
    } catch {
      onSelect?.({ calle: texto, colonia: "", ciudad: "", cp: "", completa: p.text.toString() });
    } finally {
      // Una sesión de Places termina al elegir un lugar.
      tokenRef.current = null;
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!abierta || sugerencias.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiva((i) => (i + 1) % sugerencias.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiva((i) => (i <= 0 ? sugerencias.length - 1 : i - 1));
    } else if (e.key === "Enter" && activa >= 0) {
      e.preventDefault();
      elegir(sugerencias[activa]);
    } else if (e.key === "Escape") {
      setAbierta(false);
    }
  }

  const mostrarLista = abierta && sugerencias.length > 0;

  return (
    <div className="relative">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => sugerencias.length > 0 && setAbierta(true)}
        onBlur={() => setTimeout(() => setAbierta(false), 150)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        autoComplete={places ? "off" : "street-address"}
        role={places ? "combobox" : undefined}
        aria-expanded={places ? mostrarLista : undefined}
        aria-controls={places ? listaId : undefined}
        aria-autocomplete={places ? "list" : undefined}
        aria-activedescendant={mostrarLista && activa >= 0 ? `${listaId}-${activa}` : undefined}
        className={className}
      />
      {mostrarLista && (
        <ul
          id={listaId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-[#e8c4a0] bg-white shadow-lg"
        >
          {sugerencias.map((s, i) => (
            <li
              key={`${s.text.toString()}-${i}`}
              id={`${listaId}-${i}`}
              role="option"
              aria-selected={i === activa}
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(s);
              }}
              onMouseEnter={() => setActiva(i)}
              className={`cursor-pointer px-3 py-2 text-sm font-body ${i === activa ? "bg-[#fdf0f4]" : ""}`}
            >
              <span className="block text-[#3A1F14]">{s.mainText?.toString() || s.text.toString()}</span>
              {s.secondaryText && (
                <span className="block text-xs text-[#AA6A42]/80">{s.secondaryText.toString()}</span>
              )}
            </li>
          ))}
          <li aria-hidden className="px-3 py-1 text-right text-xs text-[#AA6A42]/60">
            Sugerencias de Google
          </li>
        </ul>
      )}
    </div>
  );
}
