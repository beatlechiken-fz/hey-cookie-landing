"use client";
// src/modules/admin/raws/presentation/components/KitGalletasRecetarioView.tsx
//
// Recetario del "Kit de galletas para decorar": masa, royal icing y ajustes
// del kit. Lo que se guarda aquí lo usan el configurador del kit (costo) y la
// comanda (cantidades a preparar).

import { useEffect, useState } from "react";
import { useKitGalletasRecetario } from "../hooks/useKitGalletasRecetario";
import type {
  KitGalletasRecetario,
  KitReceta,
  KitRecetaClave,
} from "../../domain/entities/KitGalletasRecetario.entity";

interface IngredienteBusqueda {
  id: string;
  nombre: string;
  unidadBase: string;
  costoUnidadMinima: number | null;
}

interface Linea {
  ingredienteId: string;
  nombre: string;
  unidad: string;
  cantidad: number;
  costo: number;
}

interface RecetaForm {
  nombre: string;
  rindeGalletas: number;
  elaboracion: string;
  lineas: Linea[];
}

interface AjustesForm {
  minGalletas: number;
  maxGalletas: number;
  manoDeObraMinimo: number;
  gramosMaxManga: number;
  diametroCm: number;
  manga: { id: string; nombre: string; costo: number } | null;
}

const inputCls =
  "w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-hc-ink text-sm focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition placeholder:text-hc-soft";
const labelCls = "text-[11px] font-semibold text-hc-soft uppercase tracking-wider";

function toRecetaForm(r: KitReceta): RecetaForm {
  return {
    nombre: r.nombre,
    rindeGalletas: r.rindeGalletas,
    elaboracion: r.elaboracion ?? "",
    lineas: r.ingredientes.map((i) => ({
      ingredienteId: i.ingredienteId,
      nombre: i.nombre,
      unidad: i.unidad,
      cantidad: i.cantidad,
      costo: i.activo ? (i.costoUnidadMinima ?? 0) : 0,
    })),
  };
}

function toAjustesForm(r: KitGalletasRecetario): AjustesForm {
  const a = r.ajustes;
  return {
    minGalletas: a.minGalletas,
    maxGalletas: a.maxGalletas,
    manoDeObraMinimo: a.manoDeObraMinimo,
    gramosMaxManga: a.gramosMaxManga,
    diametroCm: a.diametroCm,
    manga: a.manga
      ? { id: a.manga.ingredienteId, nombre: a.manga.nombre, costo: a.manga.costoUnidadMinima ?? 0 }
      : null,
  };
}

/** Buscador de insumos (mismo endpoint que el editor de gelatinas). */
function BuscadorInsumo({
  placeholder,
  onElegir,
}: {
  placeholder: string;
  onElegir: (i: IngredienteBusqueda) => void;
}) {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<IngredienteBusqueda[]>([]);

  useEffect(() => {
    if (texto.length < 2) return;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/admin/ingredientes?search=${encodeURIComponent(texto)}&pageSize=8`);
      const d = await res.json().catch(() => ({}));
      setResultados(d.data ?? []);
    }, 300);
    return () => clearTimeout(t);
  }, [texto]);

  const visibles = texto.length >= 2 ? resultados : [];

  return (
    <div className="relative">
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={placeholder}
        className={inputCls}
      />
      {visibles.length > 0 && (
        <div className="absolute z-10 left-0 right-0 top-full mt-1 bg-white rounded-xl border border-hc-line shadow-lg overflow-hidden">
          {visibles.map((ing) => (
            <button
              key={ing.id}
              type="button"
              onClick={() => {
                onElegir(ing);
                setTexto("");
                setResultados([]);
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-hc-hover text-left transition"
            >
              <span className="font-medium text-hc-ink">{ing.nombre}</span>
              <span className="text-[11px] text-hc-muted">{ing.unidadBase}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RecetaEditor({
  titulo,
  receta,
  onChange,
}: {
  titulo: string;
  receta: RecetaForm;
  onChange: (r: RecetaForm) => void;
}) {
  const costo = receta.lineas.reduce((s, l) => s + l.cantidad * l.costo, 0);
  const gramos = receta.lineas.filter((l) => l.unidad !== "pieza").reduce((s, l) => s + l.cantidad, 0);
  const rinde = receta.rindeGalletas > 0 ? receta.rindeGalletas : 1;
  const setLinea = (idx: number, cambios: Partial<Linea>) =>
    onChange({ ...receta, lineas: receta.lineas.map((l, i) => (i === idx ? { ...l, ...cambios } : l)) });

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-hc-line bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-bold text-hc-ink">{titulo}</h3>
        <div className="text-right text-[12px] text-hc-muted tabular-nums">
          <p>
            {Math.round(gramos)} g · <span className="font-bold text-hc-rose">${costo.toFixed(2)}</span>
          </p>
          <p>
            {Math.round(gramos / rinde)} g y ${(costo / rinde).toFixed(2)} por galleta
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Nombre</span>
          <input
            value={receta.nombre}
            onChange={(e) => onChange({ ...receta, nombre: e.target.value })}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelCls}>Rinde (galletas)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={receta.rindeGalletas || ""}
            onChange={(e) => onChange({ ...receta, rindeGalletas: Number(e.target.value) || 0 })}
            className={inputCls}
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <span className={labelCls}>Ingredientes</span>
        <BuscadorInsumo
          placeholder="Buscar insumo para agregar…"
          onElegir={(ing) =>
            onChange({
              ...receta,
              lineas: [
                ...receta.lineas,
                {
                  ingredienteId: ing.id,
                  nombre: ing.nombre,
                  unidad: ing.unidadBase,
                  cantidad: 0,
                  costo: ing.costoUnidadMinima ?? 0,
                },
              ],
            })
          }
        />
        {receta.lineas.map((l, idx) => (
          <div
            key={`${l.ingredienteId}-${idx}`}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-hc-hover border border-hc-line"
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-hc-ink truncate">{l.nombre}</p>
              <p className="text-[11px] text-hc-muted">${(l.cantidad * l.costo).toFixed(2)}</p>
            </div>
            <input
              type="number"
              min="0"
              step="0.1"
              value={l.cantidad || ""}
              onChange={(e) => setLinea(idx, { cantidad: parseFloat(e.target.value) || 0 })}
              aria-label={`Cantidad de ${l.nombre}`}
              className="w-20 px-2 py-1 rounded-lg border border-hc-line-strong text-sm text-right text-hc-ink focus:outline-none focus:border-hc-rose"
            />
            <span className="text-[11px] text-hc-muted w-10 shrink-0 truncate">{l.unidad}</span>
            <button
              type="button"
              onClick={() => onChange({ ...receta, lineas: receta.lineas.filter((_, i) => i !== idx) })}
              aria-label={`Quitar ${l.nombre}`}
              className="p-1 rounded-lg hover:bg-red-50 text-hc-muted hover:text-red-500 transition shrink-0"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className={labelCls}>Procedimiento (sale en la comanda)</span>
        <textarea
          value={receta.elaboracion}
          onChange={(e) => onChange({ ...receta, elaboracion: e.target.value })}
          rows={5}
          className={`${inputCls} resize-y`}
        />
      </label>
    </section>
  );
}

function CampoNumero({
  label,
  ayuda,
  value,
  onChange,
  step = 1,
}: {
  label: string;
  ayuda: string;
  value: number;
  onChange: (n: number) => void;
  step?: number;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelCls}>{label}</span>
      <input
        type="number"
        min={0}
        step={step}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(Number(e.target.value))}
        className={inputCls}
      />
      <span className="text-[11px] text-hc-muted">{ayuda}</span>
    </label>
  );
}

export function KitGalletasRecetarioView() {
  const { recetario, loading, error, guardar } = useKitGalletasRecetario();
  const [recetas, setRecetas] = useState<Record<KitRecetaClave, RecetaForm> | null>(null);
  const [ajustes, setAjustes] = useState<AjustesForm | null>(null);
  const [cargadoDe, setCargadoDe] = useState<KitGalletasRecetario | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  // Al llegar (o volver tras guardar) el recetario, se copia al formulario.
  if (recetario && recetario !== cargadoDe) {
    setCargadoDe(recetario);
    setRecetas({ masa: toRecetaForm(recetario.masa), royal: toRecetaForm(recetario.royal) });
    setAjustes(toAjustesForm(recetario));
  }

  async function handleGuardar() {
    if (!recetas || !ajustes) return;
    setGuardando(true);
    setMensaje(null);
    const receta = (r: RecetaForm) => ({
      nombre: r.nombre.trim(),
      rindeGalletas: r.rindeGalletas,
      elaboracion: r.elaboracion.trim() || null,
      ingredientes: r.lineas.map((l) => ({ ingredienteId: l.ingredienteId, cantidad: l.cantidad })),
    });
    try {
      await guardar({
        ajustes: {
          minGalletas: ajustes.minGalletas,
          maxGalletas: ajustes.maxGalletas,
          manoDeObraMinimo: ajustes.manoDeObraMinimo,
          gramosMaxManga: ajustes.gramosMaxManga,
          diametroCm: ajustes.diametroCm,
          mangaIngredienteId: ajustes.manga?.id ?? null,
        },
        masa: receta(recetas.masa),
        royal: receta(recetas.royal),
      });
      setMensaje({ tipo: "ok", texto: "Recetario guardado. Los kits nuevos ya usan estos valores." });
    } catch (e) {
      setMensaje({ tipo: "error", texto: e instanceof Error ? e.message : "No se pudo guardar" });
    } finally {
      setGuardando(false);
    }
  }

  if (loading && !recetario) return <p className="text-sm text-hc-soft py-8 text-center">Cargando recetario…</p>;
  if (error && !recetario)
    return (
      <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
    );
  if (!recetas || !ajustes) return null;

  const setAjuste = <K extends keyof AjustesForm>(k: K, v: AjustesForm[K]) =>
    setAjustes((a) => (a ? { ...a, [k]: v } : a));

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-hc-soft">Kit de galletas para decorar</h2>
          <p className="text-sm text-hc-muted">
            Recetas y reglas del kit. El configurador calcula el costo con esto y la comanda las
            cantidades a preparar.
          </p>
        </div>
        <button
          type="button"
          onClick={handleGuardar}
          disabled={guardando}
          className="px-5 py-2.5 rounded-xl bg-hc-rose text-white text-sm font-bold hover:bg-hc-rose-hover disabled:opacity-50 transition"
        >
          {guardando ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>

      {mensaje && (
        <p
          className={`text-sm rounded-lg px-3 py-2 border ${
            mensaje.tipo === "ok"
              ? "text-[#3F6B48] bg-[#EFF6EF] border-[#CFE3D2]"
              : "text-red-600 bg-red-50 border-red-200"
          }`}
        >
          {mensaje.texto}
        </p>
      )}

      <section className="flex flex-col gap-4 rounded-2xl border border-hc-line bg-white p-5">
        <h3 className="font-bold text-hc-ink">Reglas del kit</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <CampoNumero
            label="Mínimo de galletas"
            ayuda="El configurador no deja bajar de aquí"
            value={ajustes.minGalletas}
            onChange={(n) => setAjuste("minGalletas", n)}
          />
          <CampoNumero
            label="Máximo de galletas"
            ayuda="Tope por kit"
            value={ajustes.maxGalletas}
            onChange={(n) => setAjuste("maxGalletas", n)}
          />
          <CampoNumero
            label="Mano de obra mínima ($)"
            ayuda="O 25% de los insumos, lo que sea mayor"
            value={ajustes.manoDeObraMinimo}
            onChange={(n) => setAjuste("manoDeObraMinimo", n)}
          />
          <CampoNumero
            label="Gramos máximos por manga"
            ayuda="Si el royal no cabe, se agregan mangas"
            value={ajustes.gramosMaxManga}
            onChange={(n) => setAjuste("gramosMaxManga", n)}
          />
          <CampoNumero
            label="Diámetro de la galleta (cm)"
            ayuda="Solo informativo (comanda y configurador)"
            value={ajustes.diametroCm}
            onChange={(n) => setAjuste("diametroCm", n)}
            step={0.5}
          />
          <div className="flex flex-col gap-1.5">
            <span className={labelCls}>Insumo de la manga</span>
            {ajustes.manga ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-hc-hover border border-hc-line">
                <span className="text-sm text-hc-ink truncate">
                  {ajustes.manga.nombre} · ${ajustes.manga.costo.toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={() => setAjuste("manga", null)}
                  className="text-[12px] text-hc-soft underline hover:text-hc-ink"
                >
                  Cambiar
                </button>
              </div>
            ) : (
              <BuscadorInsumo
                placeholder="Buscar manga…"
                onElegir={(i) =>
                  setAjuste("manga", { id: i.id, nombre: i.nombre, costo: i.costoUnidadMinima ?? 0 })
                }
              />
            )}
            <span className="text-[11px] text-hc-muted">Se cobra una por cada manga del kit</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RecetaEditor
          titulo="Masa"
          receta={recetas.masa}
          onChange={(r) => setRecetas((p) => (p ? { ...p, masa: r } : p))}
        />
        <RecetaEditor
          titulo="Royal icing"
          receta={recetas.royal}
          onChange={(r) => setRecetas((p) => (p ? { ...p, royal: r } : p))}
        />
      </div>
    </div>
  );
}
