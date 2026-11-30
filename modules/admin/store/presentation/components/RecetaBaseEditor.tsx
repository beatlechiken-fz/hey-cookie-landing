"use client";
// Pestaña "Receta base" del editor de productos. La receta es una sola lista de
// ingredientes o, si el producto se arma con subproductos (ej. gelatina de agua
// + gelatina de leche), se separa en bloques con nombre. El mismo ingrediente
// puede repetirse en bloques distintos, por eso cada línea tiene su propio id.

import { useEffect, useState } from "react";
import type { Ingrediente } from "@/modules/admin/raws/domain/entities/Ingrediente.entity";
import {
  agruparPorBloque,
  type IngredienteBaseItem,
} from "../../domain/entities/Producto.entity";

export interface BloqueRow {
  id: string;
  nombre: string;
}

export interface IngLineaRow {
  id: string;
  /** null = receta sin bloques */
  bloqueId: string | null;
  ingredienteId: string;
  cantidad: number;
  _nombre: string;
  _unidad: string;
  _costoUnidad: number;
}

/** Sin bloques = lista simple; con bloques, toda línea pertenece a uno. */
export interface RecetaForm {
  bloques: BloqueRow[];
  lineas: IngLineaRow[];
}

export const RECETA_VACIA: RecetaForm = { bloques: [], lineas: [] };

const uid = () => Math.random().toString(36).slice(2, 9);

export function recetaDesdeIngredientes(
  ingredientes: IngredienteBaseItem[],
): RecetaForm {
  const grupos = agruparPorBloque(ingredientes);
  const conBloques = grupos.some((g) => g.bloque);
  const receta: RecetaForm = { bloques: [], lineas: [] };
  for (const g of grupos) {
    const bloqueId = conBloques ? uid() : null;
    if (bloqueId) receta.bloques.push({ id: bloqueId, nombre: g.bloque ?? "" });
    for (const ing of g.ingredientes) {
      receta.lineas.push({
        id: uid(),
        bloqueId,
        ingredienteId: ing.ingredienteId,
        cantidad: ing.cantidad,
        _nombre: ing.nombre,
        _unidad: ing.unidad,
        _costoUnidad: ing.costoUnidadMinima,
      });
    }
  }
  return receta;
}

/** Ingredientes en el orden de los bloques. Los bloques vacíos no se guardan. */
export function ingredientesDesdeReceta({
  bloques,
  lineas,
}: RecetaForm): IngredienteBaseItem[] {
  const toItem = (l: IngLineaRow, bloque?: string): IngredienteBaseItem => ({
    ingredienteId: l.ingredienteId,
    nombre: l._nombre,
    cantidad: l.cantidad,
    unidad: l._unidad as IngredienteBaseItem["unidad"],
    costoUnidadMinima: l._costoUnidad,
    ...(bloque ? { bloque } : {}),
  });
  if (bloques.length === 0) return lineas.map((l) => toItem(l));
  return bloques.flatMap((b) =>
    lineas
      .filter((l) => l.bloqueId === b.id)
      .map((l) => toItem(l, b.nombre.trim())),
  );
}

/** Mensaje de error, o null si la receta se puede guardar. */
export function validarReceta({ bloques, lineas }: RecetaForm): string | null {
  if (lineas.some((l) => !l.ingredienteId || l.cantidad <= 0))
    return "Todos los ingredientes deben tener cantidad mayor a 0";
  const nombres = bloques
    .filter((b) => lineas.some((l) => l.bloqueId === b.id))
    .map((b) => b.nombre.trim().toLowerCase());
  if (nombres.some((n) => !n))
    return "Todos los bloques con ingredientes deben tener nombre";
  if (new Set(nombres).size !== nombres.length)
    return "Hay bloques con el mismo nombre; usa uno distinto para cada uno";
  return null;
}

const costoDe = (lineas: IngLineaRow[]) =>
  lineas.reduce((s, l) => s + l.cantidad * l._costoUnidad, 0);

const inputCls =
  "w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-hc-ink text-sm focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition placeholder:text-hc-soft";

const btnAgregarCls =
  "flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-dashed border-hc-rose text-hc-rose text-[12px] font-semibold hover:bg-hc-hover transition";

export function RecetaBaseEditor({
  receta,
  onChange,
}: {
  receta: RecetaForm;
  onChange: React.Dispatch<React.SetStateAction<RecetaForm>>;
}) {
  const { bloques, lineas } = receta;
  const conBloques = bloques.length > 0;

  const addIngrediente = (ing: Ingrediente, bloqueId: string | null) =>
    onChange((r) => ({
      ...r,
      lineas: [
        ...r.lineas,
        {
          id: uid(),
          bloqueId,
          ingredienteId: ing.id,
          cantidad: 0,
          _nombre: ing.nombre,
          _unidad: ing.unidadBase,
          _costoUnidad: ing.costoUnidadMinima ?? 0,
        },
      ],
    }));

  const updateLinea = (id: string, patch: Partial<IngLineaRow>) =>
    onChange((r) => ({
      ...r,
      lineas: r.lineas.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));

  const removeLinea = (id: string) =>
    onChange((r) => ({ ...r, lineas: r.lineas.filter((l) => l.id !== id) }));

  /** La lista actual pasa al primer bloque y se agrega otro vacío. */
  const separarEnBloques = () => {
    const primero = { id: uid(), nombre: "" };
    const segundo = { id: uid(), nombre: "" };
    onChange((r) => ({
      bloques: [primero, segundo],
      lineas: r.lineas.map((l) => ({ ...l, bloqueId: primero.id })),
    }));
  };

  const addBloque = () => {
    const nuevo = { id: uid(), nombre: "" };
    onChange((r) => ({ ...r, bloques: [...r.bloques, nuevo] }));
  };

  const renameBloque = (id: string, nombre: string) =>
    onChange((r) => ({
      ...r,
      bloques: r.bloques.map((b) => (b.id === id ? { ...b, nombre } : b)),
    }));

  /**
   * Quita el bloque sin perder sus ingredientes: pasan al bloque anterior (o al
   * siguiente si era el primero). Al quitar el último, vuelve a la lista simple.
   */
  const removeBloque = (id: string) =>
    onChange((r) => {
      const i = r.bloques.findIndex((b) => b.id === id);
      const destino = (r.bloques[i - 1] ?? r.bloques[i + 1])?.id ?? null;
      return {
        bloques: r.bloques.filter((b) => b.id !== id),
        lineas: r.lineas.map((l) =>
          l.bloqueId === id ? { ...l, bloqueId: destino } : l,
        ),
      };
    });

  const renderIngredientes = (bloqueId: string | null) => {
    const propias = lineas.filter((l) => l.bloqueId === bloqueId);
    return (
      <>
        <IngredienteBuscador
          usados={propias.map((l) => l.ingredienteId)}
          onSelect={(ing) => addIngrediente(ing, bloqueId)}
        />
        {propias.length > 0 ? (
          <IngredientesTabla
            lineas={propias}
            bloques={bloques}
            totalLabel={conBloques ? "Subtotal" : "Total"}
            onUpdate={updateLinea}
            onRemove={removeLinea}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-hc-line-strong bg-white py-6 px-3 text-center text-hc-soft text-sm">
            Escribe en el buscador para agregar ingredientes
          </div>
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
          {conBloques ? "Bloques de la receta" : "Ingredientes"}
        </span>
        <span className="text-[11px] text-hc-muted">
          {lineas.length} agregado{lineas.length !== 1 ? "s" : ""} · costo $
          {costoDe(lineas).toFixed(2)}
        </span>
      </div>

      {!conBloques && (
        <>
          {renderIngredientes(null)}
          <button type="button" onClick={separarEnBloques} className={btnAgregarCls}>
            <PlusIcon />
            Separar en bloques
          </button>
          <p className="text-[11px] text-hc-muted">
            Úsalo si el producto se arma con subproductos, por ejemplo gelatina
            de agua y gelatina de leche.
          </p>
        </>
      )}

      {conBloques && (
        <>
          {bloques.map((b, i) => (
            <section
              key={b.id}
              aria-label={b.nombre.trim() || `Bloque ${i + 1}`}
              className="flex flex-col gap-3 p-2 sm:p-4 rounded-xl bg-hc-hover border border-hc-line"
            >
              <div className="flex items-center gap-2">
                <input
                  className={inputCls + " font-semibold"}
                  value={b.nombre}
                  onChange={(e) => renameBloque(b.id, e.target.value)}
                  placeholder={`Nombre del bloque ${i + 1} (ej: Gelatina de leche)`}
                  aria-label={`Nombre del bloque ${i + 1}`}
                />
                <button
                  type="button"
                  onClick={() => removeBloque(b.id)}
                  aria-label={`Quitar bloque ${b.nombre.trim() || i + 1}`}
                  title={
                    bloques.length > 1
                      ? "Quitar bloque (sus ingredientes pasan a otro bloque)"
                      : "Quitar bloque (los ingredientes vuelven a una sola lista)"
                  }
                  className="p-1.5 rounded-lg hover:bg-red-50 text-hc-soft hover:text-red-500 transition"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
              {renderIngredientes(b.id)}
            </section>
          ))}
          <button type="button" onClick={addBloque} className={btnAgregarCls}>
            <PlusIcon />
            Agregar bloque
          </button>
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-hc-hover border border-hc-line">
            <span className="text-[11px] font-semibold text-hc-muted uppercase">
              Total de la receta
            </span>
            <span className="font-bold text-hc-rose text-base">
              ${costoDe(lineas).toFixed(2)}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

// ── Buscador ──────────────────────────────────────────────────────────────────

function IngredienteBuscador({
  usados,
  onSelect,
}: {
  /** Ingredientes que ya están en este bloque (no se pueden volver a agregar). */
  usados: string[];
  onSelect: (ing: Ingrediente) => void;
}) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Ingrediente[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (search.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/ingredientes?search=${encodeURIComponent(search)}&pageSize=8`,
          { signal: ctrl.signal },
        );
        const data = await res.json();
        setResults(data.data ?? []);
      } catch {
        // Búsqueda cancelada o fallida: se queda sin resultados nuevos.
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
      setLoading(false);
    };
  }, [search]);

  return (
    <div className="relative">
      <input
        className={inputCls + " pr-9"}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          if (e.target.value.length < 2) setResults([]);
        }}
        placeholder="Buscar y agregar ingrediente…"
        aria-label="Buscar y agregar ingrediente"
      />
      {loading ? (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 border-2 border-hc-rose border-t-transparent rounded-full animate-spin" />
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-hc-soft pointer-events-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>
      )}
      {results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-hc-line rounded-xl shadow-lg z-10 overflow-hidden">
          {results.map((ing) => (
            <button
              key={ing.id}
              type="button"
              onClick={() => {
                onSelect(ing);
                setSearch("");
                setResults([]);
              }}
              disabled={usados.includes(ing.id)}
              className="w-full flex items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-hc-hover disabled:opacity-40 transition border-b border-hc-line last:border-0"
            >
              <span className="text-hc-ink font-medium">{ing.nombre}</span>
              <span className="text-[11px] text-hc-muted">
                ${ing.costoUnidadMinima?.toFixed(4)} / {ing.unidadBase}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tabla ─────────────────────────────────────────────────────────────────────

function IngredientesTabla({
  lineas,
  bloques,
  totalLabel,
  onUpdate,
  onRemove,
}: {
  lineas: IngLineaRow[];
  bloques: BloqueRow[];
  totalLabel: string;
  onUpdate: (id: string, patch: Partial<IngLineaRow>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="rounded-xl border border-hc-line bg-white overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-hc-hover border-b border-hc-line">
            <th className="px-1.5 sm:px-3 py-2 text-left text-[10px] font-semibold text-hc-muted uppercase">
              Ingrediente
            </th>
            <th className="px-1.5 sm:px-3 py-2 text-center text-[10px] font-semibold text-hc-muted uppercase">
              Cantidad
            </th>
            <th className="px-1.5 sm:px-3 py-2 text-right text-[10px] font-semibold text-hc-muted uppercase">
              Costo
            </th>
            <th className="px-1.5 sm:px-3 py-2 sm:w-8" />
          </tr>
        </thead>
        <tbody className="divide-y divide-hc-line">
          {lineas.map((l) => (
            <tr key={l.id}>
              <td className="px-1.5 sm:px-3 py-2">
                <p className="font-medium text-hc-ink text-[13px]">{l._nombre}</p>
                <p className="text-[11px] text-hc-muted">
                  ${l._costoUnidad.toFixed(4)}/{l._unidad}
                </p>
                {bloques.length > 1 && (
                  <select
                    value={l.bloqueId ?? ""}
                    onChange={(e) => onUpdate(l.id, { bloqueId: e.target.value })}
                    aria-label={`Bloque de ${l._nombre}`}
                    title="Mover a otro bloque"
                    className="mt-1 max-w-[90px] sm:max-w-[180px] rounded-md border border-hc-line bg-white px-1.5 py-0.5 text-[11px] text-hc-muted focus:outline-none focus:border-hc-rose"
                  >
                    {bloques.map((b, i) => (
                      <option key={b.id} value={b.id}>
                        {b.nombre.trim() || `Bloque ${i + 1}`}
                      </option>
                    ))}
                  </select>
                )}
              </td>
              <td className="px-1.5 sm:px-3 py-2">
                <div className="flex items-center gap-1 justify-center">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={l.cantidad || ""}
                    onChange={(e) =>
                      onUpdate(l.id, { cantidad: Number(e.target.value) })
                    }
                    aria-label={`Cantidad de ${l._nombre}`}
                    className="w-14 sm:w-20 text-center px-1 sm:px-2 py-1 rounded-lg border border-hc-line-strong text-sm focus:outline-none focus:border-hc-rose transition"
                  />
                  <span className="text-[11px] text-hc-muted">{l._unidad}</span>
                </div>
              </td>
              <td className="px-1.5 sm:px-3 py-2 text-right font-medium text-hc-soft text-[13px]">
                ${(l.cantidad * l._costoUnidad).toFixed(2)}
              </td>
              <td className="px-1.5 sm:px-3 py-2">
                <button
                  type="button"
                  onClick={() => onRemove(l.id)}
                  aria-label={`Quitar ${l._nombre}`}
                  className="p-1 rounded-lg hover:bg-red-50 text-hc-soft hover:text-red-500 transition"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-hc-hover border-t border-hc-line">
            <td
              colSpan={2}
              className="px-1.5 sm:px-3 py-2 text-right text-[11px] font-semibold text-hc-muted uppercase"
            >
              {totalLabel}
            </td>
            <td className="px-1.5 sm:px-3 py-2 text-right font-bold text-hc-rose text-base">
              ${costoDe(lineas).toFixed(2)}
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// ── Íconos ────────────────────────────────────────────────────────────────────

function XIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-3.5 h-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
