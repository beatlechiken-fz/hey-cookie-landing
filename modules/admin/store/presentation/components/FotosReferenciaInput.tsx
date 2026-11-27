"use client";
// Selector de fotos de ejemplo/referencia para una orden o cotización (máx.
// ORDEN_MAX_FOTOS). Cada foto se sube al elegirla y aquí solo se guardan las URLs.

import { useRef, useState } from "react";
import { ORDEN_MAX_FOTOS } from "../../domain/entities/Orden.entity";

interface Props {
  fotos: string[];
  onChange: (fotos: string[]) => void;
  /** Avisa al padre mientras hay una subida en curso (para no generar a medias). */
  onSubiendoChange?: (subiendo: boolean) => void;
}

async function subirFoto(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/admin/ordenes/upload-foto", { method: "POST", body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "No se pudo subir la foto");
  return json.url as string;
}

export function FotosReferenciaInput({ fotos, onChange, onSubiendoChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const restantes = ORDEN_MAX_FOTOS - fotos.length - subiendo;

  async function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? []).slice(0, Math.max(0, restantes));
    e.target.value = "";
    if (archivos.length === 0) return;
    setError(null);
    setSubiendo((n) => n + archivos.length);
    onSubiendoChange?.(true);
    const subidas: string[] = [];
    for (const f of archivos) {
      try {
        subidas.push(await subirFoto(f));
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo subir la foto");
      }
    }
    onChange([...fotos, ...subidas].slice(0, ORDEN_MAX_FOTOS));
    setSubiendo(0);
    onSubiendoChange?.(false);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
        Fotos de referencia{" "}
        <span className="text-hc-soft normal-case font-normal">
          (opcional, máx. {ORDEN_MAX_FOTOS})
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        {fotos.map((url, i) => (
          <div
            key={url}
            className="relative h-20 w-20 overflow-hidden rounded-lg border border-hc-line-strong bg-hc-hover"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Referencia ${i + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(fotos.filter((f) => f !== url))}
              aria-label={`Quitar foto ${i + 1}`}
              className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-hc-muted shadow hover:text-red-500 transition"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
        {Array.from({ length: subiendo }).map((_, i) => (
          <div
            key={`sub-${i}`}
            className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-hc-line-strong bg-hc-hover text-[11px] text-hc-soft"
          >
            Subiendo…
          </div>
        ))}
        {restantes > 0 && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-hc-line-strong bg-white text-hc-muted transition hover:border-hc-rose hover:text-hc-rose"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
            </svg>
            <span className="text-[11px] font-semibold">Agregar</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
        multiple
        hidden
        onChange={alElegir}
      />
      {error ? (
        <p className="text-[11px] text-red-600">{error}</p>
      ) : (
        <p className="text-[11px] text-hc-soft">
          Ejemplo del postre o referencia. Se verán en la comanda.
        </p>
      )}
    </div>
  );
}
