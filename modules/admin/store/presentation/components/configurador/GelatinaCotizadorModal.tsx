"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore, type CartItem } from "../../hooks/useCartStore";
import { usePastelConfigCatalogo } from "../../hooks/usePastelConfig";
import { calcularCostoGelatina } from "../../../domain/usecases/CalcularCostoGelatina.usecase";
import {
  GELATINA_CONFIG_VACIA,
  type CategoriaGelatina,
  type GelatinaCatalogo,
  type GelatinaCotizadorConfig,
  type TipoBaseGelatina,
  findCostoGelatina,
  findGelatina,
} from "../../../domain/entities/GelatinaCotizador.entity";
import type { CreateProductoDTO } from "../../../domain/entities/Producto.entity";
import type { Gelatina } from "@/modules/admin/raws/domain/entities/Gelatina.entity";
import { productoDesdeGelatina } from "../../../domain/usecases/ProductoDesdePersonalizado.usecase";
import { SelectField, NINGUNO } from "./SelectField";
import { MultiSelectField } from "./MultiselectField";
import { MultiCoberturaField } from "./MultiCoberturaField";
import { MultiSelectQuantityField } from "./MultiSelectQuantityField";
import { QuantityStepper } from "./QuantityStepper";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Item del carrito a editar — si viene, precarga la config y guarda in-place en vez de agregar uno nuevo. */
  editItem?: CartItem | null;
  /** Igual que en PastelConfiguradorModal — para editar una partida de una orden ya generada. */
  onSave?: (payload: Omit<CartItem, "id" | "origen">) => Promise<void> | void;
  /** Igual que en PastelConfiguradorModal — "Guardar como producto". */
  onGuardarComoProducto?: (dto: CreateProductoDTO) => Promise<void>;
}

/** Nombre descriptivo: "Gelatina Clásica (1L agua + 0.5L leche)". */
function nombreGelatina(config: GelatinaCotizadorConfig): string {
  const cat = CATEGORIAS.find((c) => c.id === config.categoria)?.label ?? "Gelatina";
  const bases: string[] = [];
  if (config.litrosAgua > 0)       bases.push(`${config.litrosAgua}L agua`);
  if (config.litrosLeche > 0)      bases.push(`${config.litrosLeche}L leche`);
  if (config.litrosTresLeches > 0) bases.push(`${config.litrosTresLeches}L tres leches`);
  if (config.litrosQuesoCrema > 0) bases.push(`${config.litrosQuesoCrema}L queso crema`);
  if (config.litrosYogurt > 0)     bases.push(`${config.litrosYogurt}L yogurt`);
  return `${cat} (${bases.join(" + ")})`;
}

const inputCls =
  "px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-hc-ink text-sm font-semibold text-center focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition w-20";

const CATEGORIAS: { id: CategoriaGelatina; label: string; desc: string }[] = [
  { id: "clasica",    label: "Gelatina Clásica",     desc: "Agua, leche, tres leches, queso crema, yogurt" },
  { id: "healthy",    label: "Gelatina Healthy",      desc: "Agua, leche, queso crema, yogurt" },
  { id: "sin_azucar", label: "Gelatina Sin Azúcar",   desc: "Agua, leche, queso crema, yogurt" },
];

interface LitroInputProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  costoXLitro: number;
}

function LitroInput({ label, value, onChange, costoXLitro }: LitroInputProps) {
  const fmt = (n: number) => `$${n.toFixed(2)}`;
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[10px] text-hc-muted font-semibold uppercase tracking-wide">{label}</span>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          min="0"
          step="0.5"
          value={value}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
          className={inputCls}
        />
        <span className="text-[12px] text-hc-muted">L</span>
      </div>
      {costoXLitro > 0 && (
        <span className="text-[10px] text-hc-soft">{fmt(costoXLitro)}/L</span>
      )}
    </div>
  );
}

export function GelatinaCotizadorModal({
  open,
  onClose,
  editItem,
  onSave,
  onGuardarComoProducto,
}: Props) {
  const { catalogo, loading: catLoading } = usePastelConfigCatalogo();
  const addItem = useCartStore((s) => s.addItem);
  const updateItem = useCartStore((s) => s.updateItem);

  const [gelatinas, setGelatinas] = useState<GelatinaCatalogo[]>([]);
  const [loadingGel, setLoadingGel] = useState(false);

  const [config, setConfig] = useState<GelatinaCotizadorConfig>({ ...GELATINA_CONFIG_VACIA });
  const [added, setAdded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingProducto, setSavingProducto] = useState(false);

  const update = <K extends keyof GelatinaCotizadorConfig>(k: K, v: GelatinaCotizadorConfig[K]) =>
    setConfig((c) => ({ ...c, [k]: v }));

  useEffect(() => {
    if (!open) {
      setAdded(false);
      setSaveError(null);
      setConfig({ ...GELATINA_CONFIG_VACIA });
      return;
    }
    // En modo edición precarga la config del item del carrito en vez de arrancar vacío.
    setConfig(
      editItem
        ? (editItem.configuracion as unknown as GelatinaCotizadorConfig)
        : { ...GELATINA_CONFIG_VACIA },
    );
    setLoadingGel(true);
    fetch("/api/admin/gelatinas")
      .then((r) => r.json())
      .then((data: GelatinaCatalogo[]) => setGelatinas(data))
      .catch(() => {})
      .finally(() => setLoadingGel(false));
  }, [open, editItem]);

  const totalLitros = config.litrosAgua + config.litrosLeche + config.litrosTresLeches + config.litrosQuesoCrema + config.litrosYogurt;

  const desglose = useMemo(() => {
    if (!catalogo || !gelatinas.length || totalLitros <= 0) return null;
    return calcularCostoGelatina(gelatinas, config, catalogo);
  }, [catalogo, gelatinas, config, totalLitros]);

  const costo = (tipo: "agua" | "leche" | "tres_leches" | "queso_crema" | "yogurt") =>
    findCostoGelatina(gelatinas, tipo === "tres_leches" ? "clasica" : config.categoria, tipo);

  async function handleAddToCart() {
    if (!desglose) return;
    const base = {
      nombre: nombreGelatina(config),
      configuracion: {
        tipo: "gelatina",
        categoria: config.categoria,
        litrosAgua: config.litrosAgua,
        litrosLeche: config.litrosLeche,
        litrosTresLeches: config.litrosTresLeches,
        litrosQuesoCrema: config.litrosQuesoCrema,
        litrosYogurt: config.litrosYogurt,
        // Descarta filas de cobertura/relleno que se agregaron pero se dejaron sin elegir.
        coberturas: config.coberturas.filter((c) => c.coberturaId),
        rellenos: config.rellenos.filter((r) => r.rellenoId),
        toppings: config.toppings,
        jarabeId: config.jarabeId,
        saborJarabeId: config.saborJarabeId,
        licorId: config.licorId,
        empaqueIds: config.empaqueIds,
        ornamentos: config.ornamentos,
        conTransfer: config.conTransfer,
        conBlonda: config.conBlonda,
      },
      cantidad: config.cantidad,
      costoUnitario: desglose.costoProduccionTotal,
      precioUnitario: desglose.precioSugerido,
      desgloseCostos: {
        costoInsumos: desglose.costoInsumos,
        cargosAdicionales: [
          { concepto: "Servicios (10%)",  monto: desglose.servicios },
          { concepto: "Mano de obra",     monto: desglose.manoDeObra },
          { concepto: "Utilidad (90%)",   monto: desglose.utilidad },
          { concepto: "Cargo decoración", monto: desglose.cargoDecoracion },
        ],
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
      } catch (e: any) {
        setSaveError(e.message ?? "No se pudo guardar el cambio");
        setSaving(false);
        return;
      }
      setSaving(false);
      setAdded(true);
      setTimeout(() => { setAdded(false); onClose(); }, 900);
      return;
    }

    const payload = { ...base, origen: "gelatina-configurador" as const };
    if (editItem) updateItem(editItem.id, payload);
    else addItem(payload);
    setAdded(true);
    setTimeout(() => { setAdded(false); onClose(); }, 900);
  }

  async function handleGuardarComoProducto() {
    if (!onGuardarComoProducto || !catalogo) return;
    setSaveError(null);
    setSavingProducto(true);
    try {
      const litrosPorTipo: [TipoBaseGelatina, number][] = [
        ["agua", config.litrosAgua],
        ["leche", config.litrosLeche],
        ["tres_leches", config.litrosTresLeches],
        ["queso_crema", config.litrosQuesoCrema],
        ["yogurt", config.litrosYogurt],
      ];
      const bases = await Promise.all(
        litrosPorTipo
          .filter(([, litros]) => litros > 0)
          .map(async ([tipo, litros]) => {
            // Tres leches solo existe en la línea clásica (igual que en el costeo).
            const g = findGelatina(
              gelatinas,
              tipo === "tres_leches" ? "clasica" : config.categoria,
              tipo,
            );
            if (!g) throw new Error(`No hay base de gelatina para "${tipo}" en raws`);
            const res = await fetch(`/api/admin/gelatinas/${g.id}`);
            if (!res.ok) throw new Error(`No se pudo cargar la receta de ${g.nombre}`);
            const receta: Gelatina = await res.json();
            return { nombre: g.nombre, lineas: receta.ingredientes, litros };
          }),
      );
      await onGuardarComoProducto(
        productoDesdeGelatina(config, bases, catalogo, nombreGelatina(config)),
      );
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "No se pudo crear el producto");
      setSavingProducto(false);
      return;
    }
    setSavingProducto(false);
    onClose();
  }

  const Row = ({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) => (
    <div className={`flex justify-between text-[13px] py-1 ${highlight ? "font-bold" : ""}`}>
      <span className="text-hc-muted">{label}</span>
      <span className={highlight ? "text-hc-rose text-[15px]" : "text-hc-ink"}>{value}</span>
    </div>
  );

  const fmt = (n: number) => `$${n.toFixed(2)}`;

  const isClasica = config.categoria === "clasica";

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="bd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} className="fixed inset-0 bg-hc-cacao/25 backdrop-blur-[2px] z-40" />

          <motion.div key="modal" initial={{ opacity: 0, scale: 0.97, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }} transition={{ duration: 0.18 }}
            className="fixed z-50 inset-0 flex items-center justify-center p-4 pointer-events-none">
            <div className="pointer-events-auto w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-[0_24px_64px_-16px_rgba(58,31,20,0.28)] border border-hc-line flex flex-col overflow-hidden">

              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-hc-line bg-hc-hover shrink-0">
                <div>
                  <h2 className="font-bold text-hc-soft text-lg">{editItem ? "Editar gelatina personalizada" : "Gelatina personalizada"}</h2>
                  <p className="text-[12px] text-hc-muted">{editItem ? "Modifica tu gelatina — se actualizará en el carrito" : "Elige categoría, litros y extras"}</p>
                </div>
                <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-hc-sunken transition text-hc-muted">
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
                {(loadingGel || catLoading) && (
                  <p className="text-center text-hc-soft text-sm py-6">Cargando…</p>
                )}

                {!loadingGel && !catLoading && catalogo && (
                  <>
                    {/* Categoría */}
                    <div className="flex flex-col gap-2">
                      <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                        Tipo de gelatina
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {CATEGORIAS.map((cat) => (
                          <button key={cat.id} type="button"
                            onClick={() => update("categoria", cat.id)}
                            className={`px-4 py-2.5 rounded-xl text-[13px] font-semibold border transition ${
                              config.categoria === cat.id
                                ? "bg-hc-rose text-white border-hc-rose"
                                : "bg-white text-hc-soft border-hc-line-strong hover:bg-hc-hover"
                            }`}>
                            {cat.label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[12px] text-hc-muted">
                        {CATEGORIAS.find((c) => c.id === config.categoria)?.desc}
                      </p>
                    </div>

                    {/* Litros */}
                    <div className="flex flex-col gap-2">
                      <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                        Litros por base
                      </label>
                      <div className="flex gap-4 flex-wrap">
                        <LitroInput label="💧 Agua"      value={config.litrosAgua}       onChange={(v) => update("litrosAgua", v)}       costoXLitro={costo("agua")} />
                        <LitroInput label="🥛 Leche"     value={config.litrosLeche}      onChange={(v) => update("litrosLeche", v)}      costoXLitro={costo("leche")} />
                        {isClasica && (
                          <LitroInput label="🍰 Tres Leches" value={config.litrosTresLeches} onChange={(v) => update("litrosTresLeches", v)} costoXLitro={costo("tres_leches")} />
                        )}
                        <LitroInput label="🧀 Queso Crema" value={config.litrosQuesoCrema}  onChange={(v) => update("litrosQuesoCrema", v)}  costoXLitro={costo("queso_crema")} />
                        <LitroInput label="🫙 Yogurt"    value={config.litrosYogurt}     onChange={(v) => update("litrosYogurt", v)}     costoXLitro={costo("yogurt")} />

                        {totalLitros > 0 && (
                          <div className="flex flex-col justify-end pb-1">
                            <span className="text-[11px] text-hc-muted">
                              Total: <strong className="text-hc-soft">{totalLitros}L</strong>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="h-px bg-hc-sunken" />

                    {/* Opciones catálogo */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <MultiCoberturaField
                          label="Coberturas"
                          items={config.coberturas.map((c) => ({ id: c.coberturaId, saborId: c.saborCoberturaId, factor: c.factor ?? 1 }))}
                          onChange={(items) =>
                            update(
                              "coberturas",
                              items.map((it) => ({ coberturaId: it.id, saborCoberturaId: it.saborId, factor: it.factor ?? 1 })),
                            )
                          }
                          options={catalogo.coberturas.map((c) => ({ value: c.id, label: c.nombre }))}
                          sabores={catalogo.saboresCobertura.map((s) => ({ value: s.id, label: s.nombre, sublabel: s.precio != null ? `+$${s.precio}` : undefined }))}
                          addLabel="+ Agregar cobertura"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <MultiCoberturaField
                          label="Rellenos"
                          items={config.rellenos.map((r) => ({ id: r.rellenoId, saborId: r.saborRellenoId, factor: r.factor ?? 1 }))}
                          onChange={(items) =>
                            update(
                              "rellenos",
                              items.map((it) => ({ rellenoId: it.id, saborRellenoId: it.saborId, factor: it.factor ?? 1 })),
                            )
                          }
                          options={catalogo.coberturas.map((c) => ({ value: c.id, label: c.nombre }))}
                          sabores={catalogo.saboresCobertura.map((s) => ({ value: s.id, label: s.nombre, sublabel: s.precio != null ? `+$${s.precio}` : undefined }))}
                          addLabel="+ Agregar relleno"
                        />
                      </div>

                      <SelectField label="Jarabe" value={config.jarabeId ?? NINGUNO}
                        options={catalogo.jarabes.map((j) => ({ value: j.id, label: j.nombre }))}
                        onChange={(v) => update("jarabeId", v === NINGUNO ? null : v)} />
                      <SelectField label="Sabor de jarabe" value={config.saborJarabeId ?? NINGUNO}
                        options={catalogo.saboresJarabe.map((s) => ({ value: s.id, label: s.nombre, sublabel: s.precio != null ? `+$${s.precio}` : undefined }))}
                        onChange={(v) => update("saborJarabeId", v === NINGUNO ? null : v)} />
                      <SelectField label="Licor" value={config.licorId ?? NINGUNO}
                        options={catalogo.licores.filter((l) => l.cantidad != null).map((l) => ({ value: l.ingredienteId, label: l.nombre, sublabel: `${l.cantidad}ml` }))}
                        onChange={(v) => update("licorId", v === NINGUNO ? null : v)} />
                    </div>

                    <div className="h-px bg-hc-sunken" />

                    <MultiSelectField label="Toppings" values={config.toppings.map((t) => t.ingredienteId)}
                      options={catalogo.toppings.filter((t) => t.cantidad != null)
                        .map((t) => ({ value: t.ingredienteId, label: t.nombre, sublabel: `${t.cantidad}${t.unidad}` }))
                        .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }))}
                      onChange={(ids) =>
                        update(
                          "toppings",
                          ids.map((id) => config.toppings.find((t) => t.ingredienteId === id) ?? { ingredienteId: id }),
                        )
                      } />
                    {/* Cantidad ajustable por topping — override manual solo para esta orden */}
                    {config.toppings.map((sel) => {
                      const t = catalogo.toppings.find((x) => x.ingredienteId === sel.ingredienteId);
                      if (!t || t.cantidad == null) return null;
                      const overridden = sel.cantidad != null;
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
                          <span className="text-[11px] text-hc-muted">{t.unidad}</span>
                          {overridden && (
                            <button
                              type="button"
                              onClick={() =>
                                update(
                                  "toppings",
                                  config.toppings.map((x) =>
                                    x.ingredienteId === sel.ingredienteId ? { ...x, cantidad: undefined } : x,
                                  ),
                                )
                              }
                              className="text-[11px] text-hc-soft underline hover:text-hc-ink transition cursor-pointer"
                            >
                              Restablecer ({t.cantidad}{t.unidad})
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <MultiSelectField label="Empaques" values={config.empaqueIds}
                      options={catalogo.empaques.map((e) => ({ value: e.id, label: e.nombre, sublabel: `$${e.precio}` }))}
                      onChange={(v) => update("empaqueIds", v)} />

                    {(catalogo.ornamentos?.length ?? 0) > 0 && (
                      <MultiSelectQuantityField label="Ornamentos"
                        items={(config.ornamentos ?? []).map((o) => ({ id: o.ornamentoId, cantidad: o.cantidad }))}
                        options={(catalogo.ornamentos ?? []).map((o) => ({ value: o.id, label: o.nombre, sublabel: `$${o.precio}` }))}
                        onChange={(items) => update("ornamentos", items.map((it) => ({ ornamentoId: it.id, cantidad: it.cantidad })))} />
                    )}

                    {/* Extras exclusivos */}
                    <div className="flex flex-col gap-2">
                      <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">Extras de gelatina</label>
                      <div className="flex gap-3 flex-wrap">
                        {([{ key: "conTransfer" as const, label: "✨ Transfer Jelly Pop" }, { key: "conBlonda" as const, label: "🎀 Blonda" }]).map((opt) => (
                          <button key={opt.key} type="button" onClick={() => update(opt.key, !config[opt.key])}
                            className={`px-4 py-2 rounded-xl text-[13px] font-semibold border transition ${
                              config[opt.key] ? "bg-hc-rose text-white border-hc-rose" : "bg-white text-hc-soft border-hc-line-strong hover:bg-hc-hover"
                            }`}>
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="h-px bg-hc-sunken" />

                    {/* Cantidad */}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">Cantidad</p>
                        <p className="text-[11px] text-hc-muted mt-0.5">Número de gelatinas con esta configuración</p>
                      </div>
                      <QuantityStepper value={config.cantidad} onChange={(v) => update("cantidad", v)} />
                    </div>

                    {/* Desglose */}
                    {desglose && (
                      <div className="bg-hc-hover border border-hc-line rounded-xl p-4 flex flex-col gap-1">
                        <p className="text-[11px] font-bold text-hc-soft uppercase tracking-wider mb-2">Desglose de costos</p>
                        {desglose.costoBaseAgua > 0       && <Row label={`Agua (${config.litrosAgua}L)`}             value={fmt(desglose.costoBaseAgua)} />}
                        {desglose.costoBaseLeche > 0      && <Row label={`Leche (${config.litrosLeche}L)`}            value={fmt(desglose.costoBaseLeche)} />}
                        {desglose.costoBaseTresLeches > 0 && <Row label={`Tres Leches (${config.litrosTresLeches}L)`} value={fmt(desglose.costoBaseTresLeches)} />}
                        {desglose.costoBaseQuesoCrema > 0 && <Row label={`Queso Crema (${config.litrosQuesoCrema}L)`} value={fmt(desglose.costoBaseQuesoCrema)} />}
                        {desglose.costoBaseYogurt > 0     && <Row label={`Yogurt (${config.litrosYogurt}L)`}          value={fmt(desglose.costoBaseYogurt)} />}
                        {desglose.costoCobertura > 0 && <Row label="Cobertura"  value={fmt(desglose.costoCobertura)} />}
                        {desglose.costoRelleno > 0   && <Row label="Relleno"    value={fmt(desglose.costoRelleno)} />}
                        {desglose.costoJarabe > 0    && <Row label="Jarabe"     value={fmt(desglose.costoJarabe)} />}
                        {desglose.costoToppings > 0  && <Row label="Toppings"   value={fmt(desglose.costoToppings)} />}
                        {desglose.costoLicor > 0     && <Row label="Licor"      value={fmt(desglose.costoLicor)} />}
                        {desglose.costoEmpaques > 0    && <Row label="Empaques"    value={fmt(desglose.costoEmpaques)} />}
                        {desglose.costoOrnamentos > 0  && <Row label="Ornamentos"  value={fmt(desglose.costoOrnamentos)} />}
                        {desglose.costoTransfer > 0    && <Row label="Transfer"    value={fmt(desglose.costoTransfer)} />}
                        {desglose.costoBlonda > 0    && <Row label="Blonda"     value={fmt(desglose.costoBlonda)} />}
                        <div className="border-t border-hc-line-strong my-1" />
                        <Row label="Insumos totales"   value={fmt(desglose.costoInsumos)} />
                        <Row label="Servicios (10%)"   value={fmt(desglose.servicios)} />
                        <Row label="Mano de obra"      value={fmt(desglose.manoDeObra)} />
                        <Row label="Utilidad (90%)"    value={fmt(desglose.utilidad)} />
                        <Row label="Cargo decoración"  value={fmt(desglose.cargoDecoracion)} />
                        <div className="border-t border-hc-line-strong my-1" />
                        <Row label="Precio por gelatina" value={fmt(desglose.precioSugerido)} highlight />
                        {config.cantidad > 1 && (
                          <Row label={`Total (×${config.cantidad})`} value={fmt(desglose.precioSugerido * config.cantidad)} highlight />
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="flex flex-col gap-2 px-6 py-4 border-t border-hc-line bg-white shrink-0">
                {saveError && (
                  <p className="text-[12px] text-[#C0392B] text-center">{saveError}</p>
                )}
                {onGuardarComoProducto && !editItem && (
                  <button
                    type="button"
                    onClick={handleGuardarComoProducto}
                    disabled={!desglose || catLoading || savingProducto || saving}
                    className="w-full py-2.5 rounded-xl border border-hc-rose text-hc-rose text-sm font-semibold hover:bg-hc-rose-tint disabled:opacity-50 transition"
                  >
                    {savingProducto ? "Creando producto…" : "Guardar como producto"}
                  </button>
                )}
                <div className="flex gap-3">
                <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-hc-line-strong text-hc-muted text-sm font-semibold hover:bg-hc-hover transition">
                  Cancelar
                </button>
                <button onClick={handleAddToCart} disabled={!desglose || catLoading || saving}
                  className="flex-1 py-2.5 rounded-xl bg-hc-rose text-white text-sm font-bold hover:bg-hc-rose-hover disabled:opacity-50 transition flex items-center justify-center gap-2">
                  {saving ? "Guardando…" : added ? (
                    <>
                      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                      {editItem ? "Cambios guardados" : "Agregada"}
                    </>
                  ) : (editItem ? "Guardar cambios" : "Agregar al carrito")}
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
