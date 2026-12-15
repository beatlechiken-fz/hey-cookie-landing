"use client";
// src/modules/admin/store/presentation/components/configurador/KitGalletasConfiguradorModal.tsx
//
// "Kit de galletas para decorar": el admin solo elige cuántas galletas lleva
// el kit (con un mínimo), toppings y empaques. Masa, royal icing y mangas se
// calculan solos (ver KitGalletas.entity / CalcularCostoKitGalletas.usecase).

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useKitGalletasConfigurador } from "../../hooks/useKitGalletasConfig";
import { useCartStore, type CartItem } from "../../hooks/useCartStore";
import { MultiSelectField } from "./MultiselectField";
import { QuantityStepper } from "./QuantityStepper";
import { CostoDesgloseTable } from "./CostoDesgloceTable";
import {
  cantidadPara,
  resumenKit,
  type KitGalletasConfiguracion,
} from "../../../domain/entities/KitGalletas.entity";

const ATAJOS_GALLETAS = [2, 4, 6, 10, 12, 20];

interface Props {
  open: boolean;
  onClose: () => void;
  /** Item del carrito a editar — si viene, precarga la config y guarda in-place. */
  editItem?: CartItem | null;
  /** Para partidas de una orden ya generada: persiste en la orden en vez del carrito. */
  onSave?: (payload: Omit<CartItem, "id" | "origen">) => Promise<void> | void;
}

export function KitGalletasConfiguradorModal({ open, onClose, editItem, onSave }: Props) {
  const { catalogo, recetario, loading, error, config, setConfig, update, setGalletas, reset, costo } =
    useKitGalletasConfigurador();
  const addItem = useCartStore((s) => s.addItem);
  const updateItem = useCartStore((s) => s.updateItem);
  const [added, setAdded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [verReceta, setVerReceta] = useState(false);
  // Texto mientras se escribe en el campo de galletas (null = no se está
  // editando); se valida contra el mínimo/máximo al salir del campo.
  const [galletasEditando, setGalletasEditando] = useState<string | null>(null);
  const galletasTexto = galletasEditando ?? String(config.galletas);

  useEffect(() => {
    if (open && editItem) setConfig(editItem.configuracion as KitGalletasConfiguracion);
  }, [open, editItem, setConfig]);

  const ajustes = recetario?.ajustes;
  const minGalletas = ajustes?.minGalletas ?? 1;
  const maxGalletas = ajustes?.maxGalletas ?? 99;
  const resumen = recetario ? resumenKit(config.galletas, recetario) : null;
  const galletasEscritas = Number(galletasTexto);
  const bajoMinimo =
    galletasTexto !== "" && Number.isFinite(galletasEscritas) && galletasEscritas < minGalletas;

  function handleClose() {
    reset();
    setAdded(false);
    setSaveError(null);
    setVerReceta(false);
    onClose();
  }

  async function handleAddToCart() {
    if (!costo || !resumen) return;
    const { desglose } = costo;
    const configuracion: KitGalletasConfiguracion = {
      ...config,
      galletas: resumen.galletas,
      coberturas: [],
      rellenos: [],
      ornamentos: [],
      jarabeId: null,
      saborJarabeId: null,
      humedadJarabe: null,
      licorId: null,
    };
    const base = {
      nombre: `Kit de galletas para decorar (${resumen.galletas} galletas)`,
      configuracion,
      cantidad: config.cantidad,
      costoUnitario: desglose.costoProduccionTotal,
      precioUnitario: desglose.precioSugerido,
      desgloseCostos: {
        costoInsumos: desglose.costoInsumos,
        cargosAdicionales: desglose.cargosAdicionales,
        costoProduccionTotal: desglose.costoProduccionTotal,
        precioSugerido: desglose.precioSugerido,
      },
      cuponesItem: editItem?.cuponesItem ?? [],
      observaciones: editItem?.observaciones ?? null,
    };

    if (onSave) {
      setSaveError(null);
      setSaving(true);
      try {
        await onSave(base);
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : "No se pudo guardar el cambio");
        setSaving(false);
        return;
      }
      setSaving(false);
      setAdded(true);
      setTimeout(() => handleClose(), 900);
      return;
    }

    const payload = { ...base, origen: "kit-galletas-configurador" as const };
    if (editItem) updateItem(editItem.id, payload);
    else addItem(payload);
    setAdded(true);
    setTimeout(() => handleClose(), 900);
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="bd"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-hc-cacao/25 backdrop-blur-[2px] z-40"
          />

          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.18 }}
            className="fixed z-50 inset-0 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="pointer-events-auto w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-[0_24px_64px_-16px_rgba(58,31,20,0.28)] border border-hc-line flex flex-col overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-hc-line bg-hc-hover shrink-0">
                <div>
                  <h2 className="font-bold text-hc-soft text-lg">
                    {editItem ? "Editar kit de galletas" : "Kit de galletas para decorar"}
                  </h2>
                  <p className="text-[12px] text-hc-muted">
                    Galletas de {ajustes?.diametroCm ?? 8} cm sin decorar + royal icing en mangas — el
                    royal se calcula según el número de galletas
                  </p>
                </div>
                <button
                  onClick={handleClose}
                  className="p-1.5 rounded-lg hover:bg-hc-sunken transition text-hc-muted"
                  aria-label="Cerrar"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                {loading && (
                  <p className="text-center text-hc-soft text-sm py-8">Cargando catálogo…</p>
                )}
                {error && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                {catalogo && recetario && resumen && (
                  <>
                    {/* Número de galletas */}
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                            Galletas por kit
                          </p>
                          <p className="text-[11px] text-hc-muted mt-0.5">
                            Mínimo {minGalletas} galletas (se cambia en Materias primas → Kit de galletas)
                          </p>
                        </div>
                        <div className="inline-flex items-center rounded-xl border border-hc-line-strong bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setGalletas(resumen.galletas - 1)}
                            disabled={resumen.galletas <= minGalletas}
                            className="w-9 h-9 flex items-center justify-center text-hc-rose hover:bg-hc-hover disabled:opacity-30 disabled:cursor-not-allowed transition text-lg font-bold"
                            aria-label="Una galleta menos"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={minGalletas}
                            max={maxGalletas}
                            value={galletasTexto}
                            onChange={(e) => setGalletasEditando(e.target.value)}
                            onBlur={() => {
                              const n = Number(galletasTexto);
                              if (galletasTexto !== "" && Number.isFinite(n)) setGalletas(n);
                              setGalletasEditando(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                            }}
                            aria-label="Galletas por kit"
                            className="w-14 h-9 text-center text-sm font-semibold text-hc-ink border-x border-hc-line-strong focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            onClick={() => setGalletas(resumen.galletas + 1)}
                            disabled={resumen.galletas >= maxGalletas}
                            className="w-9 h-9 flex items-center justify-center text-hc-rose hover:bg-hc-hover disabled:opacity-30 disabled:cursor-not-allowed transition text-lg font-bold"
                            aria-label="Una galleta más"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      {bajoMinimo && (
                        <p className="text-[12px] text-[#A0522D]">
                          El kit lleva mínimo {minGalletas} galletas; se ajustará a {minGalletas}.
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {ATAJOS_GALLETAS.filter((n) => n >= minGalletas && n <= maxGalletas).map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setGalletas(n)}
                            className={`px-3 py-1 rounded-full text-[12px] font-semibold border transition ${
                              resumen.galletas === n
                                ? "bg-hc-rose text-white border-hc-rose"
                                : "bg-white text-hc-muted border-hc-line-strong hover:bg-hc-hover"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Lo que lleva el kit, calculado */}
                    <div className="rounded-xl border border-hc-line bg-hc-hover px-4 py-3 flex flex-col gap-2">
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div>
                          <p className="text-[11px] text-hc-muted">Masa</p>
                          <p className="text-[14px] font-bold text-hc-ink tabular-nums">{resumen.masaG} g</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-hc-muted">Royal icing</p>
                          <p className="text-[14px] font-bold text-hc-ink tabular-nums">{resumen.royalG} g</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-hc-muted">Mangas</p>
                          <p className="text-[14px] font-bold text-hc-ink tabular-nums">
                            {resumen.mangas} × {resumen.gramosPorManga} g
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVerReceta((v) => !v)}
                        className="self-center text-[12px] text-hc-soft underline hover:text-hc-ink transition"
                      >
                        {verReceta ? "Ocultar receta" : "Ver receta para este kit"}
                      </button>
                      {verReceta && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          {[recetario.masa, recetario.royal].map((r) => (
                            <div key={r.clave}>
                              <p className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider mb-1">
                                {r.nombre}
                              </p>
                              <ul className="text-[12px] text-hc-ink flex flex-col gap-0.5">
                                {r.ingredientes.map((l, idx) => (
                                  <li key={`${l.ingredienteId}-${idx}`} className="flex justify-between gap-2">
                                    <span>{l.nombre}</span>
                                    <span className="tabular-nums text-hc-muted">
                                      {cantidadPara(l, r, resumen.galletas)} {l.unidad}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {costo && costo.faltantes.length > 0 && (
                      <p className="text-[12px] text-[#A0522D] bg-[#FDF3EC] border border-[#F1D9C6] rounded-lg px-3 py-2">
                        Estos insumos de la receta no están activos en el catálogo y no suman al costo:{" "}
                        {costo.faltantes.join(", ")}.
                      </p>
                    )}

                    <div className="h-px bg-hc-sunken" />

                    {/* Toppings */}
                    <MultiSelectField
                      label="Toppings"
                      values={config.toppings.map((t) => t.ingredienteId)}
                      options={catalogo.toppings
                        .filter((t) => t.cantidad != null)
                        .map((t) => ({
                          value: t.ingredienteId,
                          label: t.nombre,
                          sublabel: `${t.cantidad}${t.unidad}`,
                        }))
                        .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }))}
                      onChange={(ids) =>
                        update(
                          "toppings",
                          ids.map(
                            (id) =>
                              config.toppings.find((t) => t.ingredienteId === id) ?? { ingredienteId: id },
                          ),
                        )
                      }
                    />
                    {config.toppings.map((sel) => {
                      const t = catalogo.toppings.find((x) => x.ingredienteId === sel.ingredienteId);
                      if (!t || t.cantidad == null) return null;
                      return (
                        <div key={sel.ingredienteId} className="flex items-center gap-2 -mt-1">
                          <span className="text-[12px] text-hc-muted shrink-0">{t.nombre}:</span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={sel.cantidad ?? t.cantidad}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              update(
                                "toppings",
                                config.toppings.map((x) =>
                                  x.ingredienteId === sel.ingredienteId
                                    ? { ...x, cantidad: Number.isFinite(n) && n >= 0 ? n : 0 }
                                    : x,
                                ),
                              );
                            }}
                            className="w-20 px-2 py-1 rounded-lg border border-hc-line-strong bg-white text-hc-ink text-[12px] font-semibold text-center focus:outline-none focus:border-hc-rose"
                          />
                          <span className="text-[11px] text-hc-muted">{t.unidad} por kit</span>
                        </div>
                      );
                    })}

                    {/* Empaques */}
                    <MultiSelectField
                      label="Empaques"
                      values={config.empaqueIds}
                      options={catalogo.empaques.map((e) => ({
                        value: e.id,
                        label: e.nombre,
                        sublabel: `$${e.precio}`,
                      }))}
                      onChange={(v) => update("empaqueIds", v)}
                    />

                    <div className="h-px bg-hc-sunken" />

                    {/* Cantidad de kits */}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                          Kits
                        </p>
                        <p className="text-[11px] text-hc-muted mt-0.5">Número de kits iguales</p>
                      </div>
                      <QuantityStepper value={config.cantidad} onChange={(v) => update("cantidad", v)} />
                    </div>

                    <div className="h-px bg-hc-sunken" />

                    {costo && <CostoDesgloseTable desglose={costo.desglose} cantidad={config.cantidad} />}
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="flex flex-col gap-2 px-6 py-4 border-t border-hc-line bg-white shrink-0">
                {saveError && <p className="text-[12px] text-[#C0392B] text-center">{saveError}</p>}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="flex-1 py-2.5 rounded-xl border border-hc-line-strong text-hc-muted text-sm font-semibold hover:bg-hc-hover transition"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleAddToCart}
                    disabled={!costo || loading || saving}
                    className="flex-1 py-2.5 rounded-xl bg-hc-rose text-white text-sm font-bold hover:bg-hc-rose-hover disabled:opacity-50 transition flex items-center justify-center gap-2"
                  >
                    {saving ? (
                      "Guardando…"
                    ) : added ? (
                      <>
                        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                        {editItem ? "Cambios guardados" : "Agregado al carrito"}
                      </>
                    ) : editItem ? (
                      "Guardar cambios"
                    ) : (
                      "Agregar al carrito"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
