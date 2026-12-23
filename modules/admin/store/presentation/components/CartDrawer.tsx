"use client";
// src/modules/admin/store/presentation/components/CartDrawer.tsx

import { useState, useRef, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore, resolveOrigen, type CartItem } from "../hooks/useCartStore";
import { usePromosCarrito } from "../hooks/usePromosCarrito";
import { promoConcepto, promoVigenteDeItem } from "../../domain/entities/Promocion.entity";
import { useOrdenes, useValidarCupon } from "../hooks/useOrdenes";
import { PastelConfiguradorModal } from "./configurador/PastelConfiguradorModal";
import { GelatinaCotizadorModal } from "./configurador/GelatinaCotizadorModal";
import { KitGalletasConfiguradorModal } from "./configurador/KitGalletasConfiguradorModal";
import { PersonalizadoConfiguradorModal } from "./configurador/PersonalizadoConfiguradorModal";
import { ProductoConfiguradorModal } from "./ProductoConfiguradorModal";
import { ProductoPickerModal } from "./ProductoPickerModal";
import { EVENTO_ORDEN_CREADA, useCartDrawerAdmin } from "../hooks/useCartDrawerAdmin";
import { AgregarItemCustomModal, type AddItemPayload } from "./AgregarItemCustomModal";
import { FotosReferenciaInput } from "./FotosReferenciaInput";
import type {
  CreateOrdenDTO,
  OrdenItem,
} from "../../domain/entities/Orden.entity";
import type { ClienteResumen } from "../../domain/entities/Cliente.entity";
import {
  calcularDescuentoCupon,
  type Cupon,
  type TipoDescuento,
} from "../../domain/entities/Cupon.entity";
import type { Producto } from "../../domain/entities/Producto.entity";
import { useRouter } from "@/i18n/navigation";

interface Props {
  open: boolean;
  onClose: () => void;
}

const noSuscribir = () => () => {};

type Agregando = "catalogo" | "pastel" | "gelatina" | "armado" | "kit" | "libre";

// Formas de sumar productos a la orden sin salir del carrito.
const OPCIONES_AGREGAR: { key: Agregando; label: string; d: string }[] = [
  { key: "catalogo", label: "Del catálogo", d: "M4 6h16M4 12h16M4 18h10" },
  { key: "pastel", label: "Pastel", d: "M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1ZM4 15h16M12 3v4M9 7h6" },
  { key: "gelatina", label: "Gelatina", d: "M4 18h16l-1.5-9.5A2 2 0 0 0 16.5 7h-9a2 2 0 0 0-2 1.5ZM3 21h18" },
  { key: "armado", label: "Armado", d: "M3 7h7v7H3ZM17.5 14a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM4 18h16" },
  { key: "kit", label: "Kit galletas", d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9h.01M15 10h.01M10 15h.01M14.5 14.5h.01" },
];

// En una prueba también se puede capturar una línea libre (nombre + montos).
const OPCION_LIBRE = {
  key: "libre" as const,
  label: "Custom",
  d: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",
};

/** Hoy en formato YYYY-MM-DD (hora local). */
function hoyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function CartDrawer({ open, onClose }: Props) {
  // Se monta en <body> con un portal: dentro de la topbar (que usa
  // backdrop-blur) un `fixed` queda confinado a la barra y no cubre la página.
  const enCliente = useSyncExternalStore(noSuscribir, () => true, () => false);
  const items = useCartStore((s) => s.items);
  const cupones = useCartStore((s) => s.cupones);
  const clienteId = useCartStore((s) => s.clienteId);
  const clienteNombre = useCartStore((s) => s.clienteNombre);
  const setCliente = useCartStore((s) => s.setCliente);
  const removeItem = useCartStore((s) => s.removeItem);
  const setItemObservaciones = useCartStore((s) => s.setItemObservaciones);
  const updateCantidad = useCartStore((s) => s.updateCantidad);
  const addCupon = useCartStore((s) => s.addCupon);
  const removeCupon = useCartStore((s) => s.removeCupon);
  const clearCart = useCartStore((s) => s.clear);
  const subtotal = useCartStore((s) => s.subtotal());
  const descuentoTotal = useCartStore((s) => s.descuentoTotal());
  const promoDescuento = useCartStore((s) => s.promoDescuento());
  const total = useCartStore((s) => s.total());
  usePromosCarrito(open);
  const addItem = useCartStore((s) => s.addItem);

  // "prueba": prueba interna — sin cliente, entrega, cupones, descuentos,
  // envío ni inventario; lleva fecha de realización y no cuenta en finanzas.
  const modo = useCartDrawerAdmin((s) => s.modo);
  const setModo = useCartDrawerAdmin((s) => s.setModo);
  const esPrueba = modo === "prueba";
  const [fechaRealizacion, setFechaRealizacion] = useState(hoyLocal);
  const opcionesAgregar = esPrueba ? [...OPCIONES_AGREGAR, OPCION_LIBRE] : OPCIONES_AGREGAR;

  function agregarLineaLibre(p: AddItemPayload) {
    addItem({
      nombre: p.nombre,
      configuracion: { tipo: "linea-libre" },
      cantidad: p.cantidad,
      costoUnitario: p.costoUnitario,
      precioUnitario: p.precioUnitario,
      desgloseCostos: null,
      observaciones: p.observaciones ?? null,
      cuponesItem: [],
      origen: "linea-libre",
    });
    setAgregando(null);
  }

  // ── Editar item del carrito: reabre el modal correcto con la config precargada ──
  const [editItem, setEditItem] = useState<CartItem | null>(null);
  const [editProducto, setEditProducto] = useState<Producto | null>(null);
  const [loadingEditProducto, setLoadingEditProducto] = useState(false);

  async function handleEdit(item: CartItem) {
    // Items del carrito guardados antes de que existiera `origen` no lo traen
    // — se infiere de la forma de `configuracion` para que sigan siendo editables.
    const origen = resolveOrigen(item);
    if (origen === "producto-configurador") {
      // any: configuracion es PastelConfiguracion | Record<string, any> — productoId
      // solo existe en la rama de "producto de catálogo" del union, no en todas.
      const productoId = (item.configuracion as Record<string, any>).productoId;
      if (!productoId) return;
      setLoadingEditProducto(true);
      try {
        const res = await fetch(`/api/admin/productos/${productoId}`);
        if (!res.ok) throw new Error();
        setEditProducto(await res.json());
        setEditItem({ ...item, origen });
        onClose();
      } catch {
        // Producto ya no existe o falló la carga — no hay nada que editar.
      } finally {
        setLoadingEditProducto(false);
      }
      return;
    }
    if (
      origen === "pastel-configurador" ||
      origen === "gelatina-configurador" ||
      origen === "personalizado-configurador" ||
      origen === "kit-galletas-configurador"
    ) {
      setEditItem({ ...item, origen });
      onClose();
    }
    // Items cuyo origen no se pudo inferir (de un flujo público como
    // CustomPipeline) no tienen un modal admin que reabrir.
  }

  // ── Agregar productos desde el carrito (los modales se abren encima) ──
  const [agregando, setAgregando] = useState<Agregando | null>(null);
  const [productoElegido, setProductoElegido] = useState<Producto | null>(null);

  function closeEdit() {
    setEditItem(null);
    setEditProducto(null);
  }

  const { createOrden, createPrueba, creating } = useOrdenes();
  const { validar, validating, error: cuponError } = useValidarCupon();
  const router = useRouter();

  const COSTO_ENVIO = 30;

  const [cuponInput, setCuponInput] = useState("");
  const [localCuponError, setLocalCuponError] = useState<string | null>(null);
  // Cupón de descuento personalizado validado, esperando a que se elija % o $ y el valor.
  const [personalizado, setPersonalizado] = useState<{
    cupon: Cupon;
    tipoDescuento: TipoDescuento;
    valor: string;
  } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fechaEntrega, setFechaEntrega] = useState<string>("");
  const [horaEntrega, setHoraEntrega] = useState<string>("");
  const [notas, setNotas] = useState<string>("");
  // Fotos ya subidas: se conservan al cerrar el drawer (p. ej. al editar un
  // producto) y se limpian solo al generar la orden/cotización.
  const [fotos, setFotos] = useState<string[]>([]);
  const [subiendoFotos, setSubiendoFotos] = useState(false);
  const [incluirEnvio, setIncluirEnvio] = useState(false);
  const [descontarInv, setDescontarInv] = useState(true);
  const tieneProductosInventariables = items.some(
    (i) => (i.configuracion as Record<string, any> | null)?.productoId,
  );

  // Buscador de cliente
  const [clienteSearch, setClienteSearch] = useState("");
  const [clienteResults, setClienteResults] = useState<ClienteResumen[]>([]);
  const [clienteSearchOpen, setClienteSearchOpen] = useState(false);
  const [clienteLoading, setClienteLoading] = useState(false);

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setCuponInput("");
      setLocalCuponError(null);
      setSuccessMsg(null);
      setClienteSearchOpen(false);
      setClienteSearch("");
      setFechaEntrega("");
      setNotas("");
      setIncluirEnvio(false);
      setDescontarInv(true);
      setFechaRealizacion(hoyLocal());
    }
  }, [open]);

  // Buscar clientes con debounce simple
  useEffect(() => {
    if (!clienteSearchOpen) return;
    const q = clienteSearch.trim();
    let active = true;
    setClienteLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/admin/clientes/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((data) => {
          if (active) setClienteResults(Array.isArray(data) ? data : []);
        })
        .catch(() => {
          if (active) setClienteResults([]);
        })
        .finally(() => {
          if (active) setClienteLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [clienteSearch, clienteSearchOpen]);

  async function handleAplicarCupon(e: React.FormEvent) {
    e.preventDefault();
    if (!cuponInput.trim()) return;
    setLocalCuponError(null);
    try {
      const { cupon, montoDescontado } = await validar(
        cuponInput.trim(),
        subtotal,
        clienteId,
      );
      if (cupon.personalizable) {
        setPersonalizado({
          cupon,
          tipoDescuento: cupon.tipoDescuento,
          valor: cupon.valor > 0 ? String(cupon.valor) : "",
        });
        setCuponInput("");
        return;
      }
      addCupon({
        cuponId: cupon.id,
        codigo: cupon.codigo,
        tipoDescuento: cupon.tipoDescuento,
        valor: cupon.valor,
        montoDescontado,
      });
      setCuponInput("");
    } catch (e: any) {
      setLocalCuponError(e.message);
    }
  }

  /** Aplica el cupón personalizado con el tipo y valor que eligió el admin. */
  function aplicarPersonalizado(e: React.FormEvent) {
    e.preventDefault();
    if (!personalizado) return;
    const valor = Number(personalizado.valor);
    if (!(valor > 0)) {
      setLocalCuponError("Escribe un descuento mayor a 0");
      return;
    }
    if (personalizado.tipoDescuento === "porcentaje" && valor > 100) {
      setLocalCuponError("El porcentaje no puede ser mayor a 100");
      return;
    }
    const tipoDescuento = personalizado.tipoDescuento;
    addCupon({
      cuponId: personalizado.cupon.id,
      codigo: personalizado.cupon.codigo,
      tipoDescuento,
      valor,
      montoDescontado: calcularDescuentoCupon(
        { ...personalizado.cupon, tipoDescuento, valor },
        subtotal,
      ),
    });
    setPersonalizado(null);
    setLocalCuponError(null);
  }

  function buildOrdenItems(): OrdenItem[] {
    return items.map((i) => ({
      tipo: "pastel_personalizado" as const,
      nombre: i.nombre,
      configuracion: i.configuracion,
      cantidad: i.cantidad,
      costoUnitario: i.costoUnitario,
      precioUnitario: i.precioUnitario,
      subtotal: i.precioUnitario * i.cantidad,
      desgloseCostos: i.desgloseCostos ?? null,
      observaciones: i.observaciones?.trim() || null,
    }));
  }

  async function handleGenerar(status: "cotizacion" | "en_proceso") {
    if (items.length === 0) return;
    setLocalCuponError(null);
    try {
      const dto: CreateOrdenDTO = {
        clienteId,
        status,
        fechaEntrega: fechaEntrega || null,
        horaEntrega: fechaEntrega ? horaEntrega || null : null,
        notas: notas.trim() || null,
        fotosReferencia: fotos,
        descontarInventario: status === "en_proceso" ? descontarInv : undefined,
        items: buildOrdenItems(),
        cupones: cupones.map((c) => ({
          cuponId: c.cuponId,
          codigo: c.codigo,
          tipoDescuento: c.tipoDescuento,
          valor: c.valor,
          montoDescontado: c.montoDescontado,
        })),
      };
      const orden = await createOrden(dto);
      window.dispatchEvent(new Event(EVENTO_ORDEN_CREADA));
      // Genera PDF automáticamente al crear
      try {
        const { generarCotizacionPdf } =
          await import("@/core/helpers/generarPDF");
        await generarCotizacionPdf(orden, incluirEnvio ? COSTO_ENVIO : undefined);
      } catch (_) {
        /* PDF es best-effort, no bloquea el flujo */
      }
      setSuccessMsg(
        status === "cotizacion"
          ? `Cotización #${orden.numero} generada — descargando PDF…`
          : `Orden #${orden.numero} generada — descargando PDF…`,
      );
      clearCart();
      setFotos([]);
      setTimeout(() => {
        setSuccessMsg(null);
        onClose();
      }, 2000);
    } catch (e: any) {
      setLocalCuponError(e.message);
    }
  }

  async function handleGenerarPrueba() {
    if (items.length === 0) return;
    setLocalCuponError(null);
    if (!fechaRealizacion) {
      setLocalCuponError("Elige la fecha de realización de la prueba");
      return;
    }
    try {
      const prueba = await createPrueba({
        fechaRealizacion,
        notas: notas.trim() || null,
        items: buildOrdenItems(),
      });
      window.dispatchEvent(new Event(EVENTO_ORDEN_CREADA));
      setSuccessMsg(`Prueba #${prueba.numero} generada`);
      clearCart();
      setTimeout(() => {
        setSuccessMsg(null);
        setModo("orden");
        onClose();
        router.push(`/admin/dashboard/store/ordenes/${prueba.id}`);
      }, 1200);
    } catch (e: unknown) {
      setLocalCuponError(e instanceof Error ? e.message : "Error al generar la prueba");
    }
  }

  const editIcon = (
    <svg
      viewBox="0 0 24 24"
      className="w-3.5 h-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );

  if (!enCliente) return null;

  return createPortal(
    <>
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="bd"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-hc-cacao/25 backdrop-blur-sm z-40"
          />

          <motion.div
            key="drawer"
            ref={ref}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="fixed right-0 top-0 h-full w-full sm:w-[420px] z-50 flex flex-col bg-white"
            style={{
              borderLeft: "1px solid #EFE6E2",
              boxShadow: "-4px 0 32px rgba(123,45,66,0.10)",
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-hc-line bg-hc-hover shrink-0">
              <div className="flex items-center gap-2.5">
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 text-hc-rose"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                <h2 className="font-bold text-hc-soft text-base">
                  {esPrueba ? "Nueva prueba" : "Nueva orden"}
                </h2>
                {esPrueba && (
                  <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                    No cuenta en finanzas
                  </span>
                )}
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-hc-sunken transition text-hc-muted"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Un solo scroll: cliente, entrega, productos y totales */}
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
            {/* Prueba: solo fecha de realización y observaciones */}
            {esPrueba && (
              <div className="px-6 py-4 border-b border-hc-line shrink-0 flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="prueba-fecha"
                    className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider"
                  >
                    Fecha de realización
                  </label>
                  <input
                    id="prueba-fecha"
                    type="date"
                    required
                    value={fechaRealizacion}
                    onChange={(e) => setFechaRealizacion(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="prueba-notas"
                    className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider"
                  >
                    Observaciones{" "}
                    <span className="text-hc-soft normal-case font-normal">(opcional)</span>
                  </label>
                  <textarea
                    id="prueba-notas"
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    rows={2}
                    placeholder="Qué se quiere probar, ajustes a la receta…"
                    className="w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink resize-none focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition"
                  />
                </div>
              </div>
            )}

            {/* Selector de cliente */}
            <div className={`px-6 py-4 border-b border-hc-line shrink-0 relative ${esPrueba ? "hidden" : ""}`}>
              <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                Cliente
              </label>
              {clienteId ? (
                <div className="mt-1.5 flex items-center justify-between rounded-lg bg-hc-hover border border-hc-line px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-hc-rose text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                      {(clienteNombre ?? "?").slice(0, 2).toUpperCase()}
                    </div>
                    <p className="text-[13px] font-semibold text-hc-ink truncate">
                      {clienteNombre}
                    </p>
                  </div>
                  <button
                    onClick={() => setCliente(null)}
                    className="p-1 rounded-lg hover:bg-hc-sunken text-hc-muted hover:text-red-500 transition shrink-0"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    >
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ) : (
                <div className="mt-1.5">
                  <input
                    value={clienteSearch}
                    onChange={(e) => {
                      setClienteSearch(e.target.value);
                      setClienteSearchOpen(true);
                    }}
                    onFocus={() => setClienteSearchOpen(true)}
                    placeholder="Buscar cliente por nombre, teléfono o email…"
                    className="w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition placeholder:text-hc-soft"
                  />
                  {clienteSearchOpen && (
                    <div className="absolute left-6 right-6 mt-1 rounded-xl border border-hc-line bg-white shadow-lg z-10 overflow-hidden max-h-52 overflow-y-auto">
                      {clienteLoading && (
                        <p className="px-3 py-2.5 text-[12px] text-hc-soft">
                          Buscando…
                        </p>
                      )}
                      {!clienteLoading && clienteResults.length === 0 && (
                        <p className="px-3 py-2.5 text-[12px] text-hc-soft">
                          {clienteSearch.trim()
                            ? "Sin resultados"
                            : "Escribe para buscar un cliente"}
                        </p>
                      )}
                      {!clienteLoading &&
                        clienteResults.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setCliente({ id: c.id, nombre: c.nombre });
                              setClienteSearchOpen(false);
                              setClienteSearch("");
                            }}
                            className="w-full text-left px-3 py-2.5 hover:bg-hc-hover transition border-b border-hc-line last:border-b-0"
                          >
                            <p className="text-[13px] font-semibold text-hc-ink">
                              {c.nombre}
                            </p>
                            {(c.telefono || c.email) && (
                              <p className="text-[11px] text-hc-muted">
                                {[c.telefono, c.email]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                          </button>
                        ))}
                      <button
                        type="button"
                        onClick={() => setClienteSearchOpen(false)}
                        className="w-full text-center px-3 py-2 text-[12px] text-hc-muted hover:bg-hc-hover transition border-t border-hc-line"
                      >
                        Cerrar
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] text-hc-soft mt-1">
                    Opcional. Permite usar cupones individuales del cliente.
                  </p>
                </div>
              )}

              {/* Fecha y hora de entrega — siempre visible */}
              <div className="flex gap-3">
                <div className="flex flex-col gap-1.5 flex-1">
                  <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                    Fecha de entrega{" "}
                    <span className="text-hc-soft normal-case font-normal">
                      (opcional)
                    </span>
                  </label>
                  <input
                    type="date"
                    value={fechaEntrega}
                    onChange={(e) => setFechaEntrega(e.target.value)}
                    min={new Date().toISOString().slice(0, 10)}
                    className="w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition"
                  />
                </div>
                <div className="flex flex-col gap-1.5 w-32">
                  <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                    Hora{" "}
                    <span className="text-hc-soft normal-case font-normal">
                      (opcional)
                    </span>
                  </label>
                  <input
                    type="time"
                    value={horaEntrega}
                    onChange={(e) => setHoraEntrega(e.target.value)}
                    disabled={!fechaEntrega}
                    className="w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition disabled:bg-hc-hover disabled:text-hc-soft/50"
                  />
                </div>
              </div>

              {/* Observaciones / alergias — siempre visible */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                  Observaciones{" "}
                  <span className="text-hc-soft normal-case font-normal">
                    (opcional)
                  </span>
                </label>
                <textarea
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  rows={2}
                  placeholder="Alergias, preferencias, indicaciones especiales…"
                  className="w-full px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink resize-none focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition"
                />
              </div>

              {/* Fotos de ejemplo / referencia — se ven en la comanda */}
              <FotosReferenciaInput
                fotos={fotos}
                onChange={setFotos}
                onSubiendoChange={setSubiendoFotos}
              />

              {/* Descontar inventario — solo importa si se genera como orden (en_proceso) */}
              {tieneProductosInventariables && (
                <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-hc-hover border border-hc-line-strong cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={descontarInv}
                    onChange={(e) => setDescontarInv(e.target.checked)}
                    className="w-4 h-4 accent-hc-rose cursor-pointer"
                  />
                  <span className="text-[11px] text-hc-muted">
                    <span className="font-semibold text-hc-ink">
                      Descontar de inventario
                    </span>{" "}
                    si se genera como orden. En cotización nunca se descuenta.
                  </span>
                </label>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 px-6 py-5 flex flex-col gap-5">
              {/* Agregar producto */}
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                  Agregar producto
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {opcionesAgregar.map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      onClick={() => setAgregando(o.key)}
                      className="flex items-center gap-2 rounded-xl border border-hc-line-strong bg-white px-3 py-2.5 text-left text-[13px] font-semibold text-hc-ink transition hover:border-hc-rose hover:bg-hc-rose-tint hover:text-hc-rose"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-hc-rose" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d={o.d} />
                      </svg>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-12 h-12 text-hc-line-strong"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                    <path d="M3 6h18" />
                    <path d="M16 10a4 4 0 0 1-8 0" />
                  </svg>
                  <p className="text-hc-soft text-sm">
                    {esPrueba
                      ? "Agrega productos para armar la prueba"
                      : "Agrega productos para armar la orden"}
                  </p>
                </div>
              ) : (
                <>
                  {/* Items */}
                  <div className="flex flex-col gap-3">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-hc-line p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-hc-ink text-sm">
                              {item.nombre}
                            </p>
                            <p className="text-[11px] text-hc-muted">
                              ${item.precioUnitario.toFixed(2)} c/u
                            </p>
                            {!esPrueba && promoVigenteDeItem(item) && (
                              <span className="mt-1 inline-block rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                                {promoVigenteDeItem(item)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {resolveOrigen(item) && resolveOrigen(item) !== "linea-libre" && (
                              <button
                                onClick={() => handleEdit(item)}
                                disabled={loadingEditProducto}
                                className="p-1 rounded-lg hover:bg-hc-sunken text-hc-soft transition disabled:opacity-50"
                                aria-label="Editar"
                                title="Editar"
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                >
                                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                </svg>
                              </button>
                            )}
                            <button
                              onClick={() => removeItem(item.id)}
                              className="p-1 rounded-lg hover:bg-red-50 text-hc-soft hover:text-red-500 transition"
                            >
                              <svg
                                viewBox="0 0 24 24"
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                              >
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                <path d="M10 11v6M14 11v6" />
                                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                              </svg>
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-hc-line-strong overflow-hidden">
                            <button
                              onClick={() =>
                                updateCantidad(item.id, item.cantidad - 1)
                              }
                              disabled={item.cantidad <= 1}
                              className="w-7 h-7 flex items-center justify-center text-hc-rose hover:bg-hc-hover disabled:opacity-30 transition text-sm font-bold"
                            >
                              −
                            </button>
                            <span className="w-8 text-center text-sm font-semibold text-hc-ink">
                              {item.cantidad}
                            </span>
                            <button
                              onClick={() =>
                                updateCantidad(item.id, item.cantidad + 1)
                              }
                              className="w-7 h-7 flex items-center justify-center text-hc-rose hover:bg-hc-hover transition text-sm font-bold"
                            >
                              +
                            </button>
                          </div>
                          <p className="font-bold text-hc-rose text-sm">
                            ${(item.precioUnitario * item.cantidad).toFixed(2)}
                          </p>
                        </div>
                        <textarea
                          value={item.observaciones ?? ""}
                          onChange={(e) =>
                            setItemObservaciones(item.id, e.target.value)
                          }
                          rows={2}
                          maxLength={1000}
                          aria-label={`Observaciones de ${item.nombre}`}
                          placeholder="Observaciones del producto (opcional)"
                          className="w-full resize-none rounded-lg border border-hc-line-strong bg-white px-2.5 py-1.5 text-[12px] text-hc-ink placeholder:text-hc-soft/60 focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="h-px bg-hc-sunken" />

                  {/* Cupones, cupón personalizado y envío: no aplican en una prueba */}
                  {!esPrueba && (
                  <>
                  {/* Cupones aplicados */}
                  {cupones.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <p className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                        Cupones aplicados
                      </p>
                      {cupones.map((c) => (
                        <div
                          key={c.cuponId}
                          className="flex items-center justify-between rounded-lg bg-green-50 border border-green-200 px-3 py-2"
                        >
                          <div>
                            <p className="text-[13px] font-semibold text-green-700">
                              {c.codigo}
                            </p>
                            <p className="text-[11px] text-green-600">
                              {c.tipoDescuento === "porcentaje"
                                ? `${c.valor}% de descuento`
                                : `$${c.valor} de descuento`}
                              {" · "}−${c.montoDescontado.toFixed(2)}
                            </p>
                          </div>
                          <button
                            onClick={() => removeCupon(c.cuponId)}
                            className="p-1 rounded-lg hover:bg-green-100 text-green-600 transition"
                          >
                            {editIcon}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Cupón personalizado: el admin elige % o $ y el valor */}
                  {personalizado && (
                    <form
                      onSubmit={aplicarPersonalizado}
                      className="flex flex-col gap-2 rounded-xl border border-hc-rose/30 bg-hc-rose/5 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-hc-ink">
                          {personalizado.cupon.codigo}
                          <span className="ml-1.5 font-normal text-hc-muted">· descuento personalizado</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setPersonalizado(null);
                            setLocalCuponError(null);
                          }}
                          className="text-xs font-semibold text-hc-muted hover:text-hc-ink transition"
                        >
                          Cancelar
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <div className="flex shrink-0 rounded-lg border border-hc-line-strong bg-white p-0.5" role="radiogroup" aria-label="Tipo de descuento">
                          {(["porcentaje", "monto_fijo"] as const).map((tipo) => (
                            <button
                              key={tipo}
                              type="button"
                              role="radio"
                              aria-checked={personalizado.tipoDescuento === tipo}
                              onClick={() =>
                                setPersonalizado((p) => (p ? { ...p, tipoDescuento: tipo } : p))
                              }
                              className={`min-w-10 rounded-md px-3 py-1.5 text-sm font-bold transition ${
                                personalizado.tipoDescuento === tipo
                                  ? "bg-hc-rose text-white"
                                  : "text-hc-soft hover:bg-hc-hover"
                              }`}
                            >
                              {tipo === "porcentaje" ? "%" : "$"}
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          max={personalizado.tipoDescuento === "porcentaje" ? 100 : undefined}
                          autoFocus
                          value={personalizado.valor}
                          onChange={(e) =>
                            setPersonalizado((p) => (p ? { ...p, valor: e.target.value } : p))
                          }
                          placeholder={personalizado.tipoDescuento === "porcentaje" ? "Ej: 15" : "Ej: 100"}
                          aria-label="Valor del descuento"
                          className="min-w-0 flex-1 px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition placeholder:text-hc-soft"
                        />
                        <button
                          type="submit"
                          className="shrink-0 px-4 py-2 rounded-lg bg-hc-rose text-white text-sm font-semibold hover:bg-hc-rose-hover transition"
                        >
                          Aplicar
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Aplicar cupón */}
                  <form
                    onSubmit={handleAplicarCupon}
                    className="flex flex-col gap-2"
                  >
                    <label className="text-[11px] font-semibold text-hc-soft uppercase tracking-wider">
                      Código de cupón
                    </label>
                    <div className="flex gap-2">
                      <input
                        value={cuponInput}
                        onChange={(e) =>
                          setCuponInput(e.target.value.toUpperCase())
                        }
                        placeholder="Ej: VERANO2026"
                        className="flex-1 px-3 py-2 rounded-lg border border-hc-line-strong bg-white text-sm text-hc-ink focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 transition uppercase placeholder:normal-case placeholder:text-hc-soft"
                      />
                      <button
                        type="submit"
                        disabled={validating || !cuponInput.trim()}
                        className="px-4 py-2 rounded-lg bg-hc-hover border border-hc-line-strong text-hc-soft text-sm font-semibold hover:bg-hc-sunken disabled:opacity-50 transition"
                      >
                        {validating ? "..." : "Aplicar"}
                      </button>
                    </div>
                    {localCuponError && (
                      <p className="text-[12px] text-red-600">
                        {localCuponError}
                      </p>
                    )}
                  </form>

                  <div className="h-px bg-hc-sunken" />

                  {/* Toggle envío */}
                  <div className="flex items-center justify-between rounded-xl border border-hc-line-strong bg-hc-hover px-4 py-3">
                    <div>
                      <p className="text-[13px] font-semibold text-hc-ink">
                        Envío a domicilio
                      </p>
                      <p className="text-[11px] text-hc-muted">
                        +$30.00 si aplica
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIncluirEnvio((v) => !v)}
                      className={`relative w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none ${
                        incluirEnvio ? "bg-hc-rose" : "bg-hc-line-strong"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                          incluirEnvio ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  </>
                  )}

                  {/* Totales */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-hc-muted">Subtotal</span>
                      <span className="text-hc-ink font-medium">
                        ${subtotal.toFixed(2)}
                      </span>
                    </div>
                    {!esPrueba && promoDescuento > 0 && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-green-600">{promoConcepto(items)}</span>
                        <span className="text-green-600 font-medium">
                          −${promoDescuento.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {!esPrueba && descuentoTotal - promoDescuento > 0.005 && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-green-600">Descuento</span>
                        <span className="text-green-600 font-medium">
                          −${(descuentoTotal - promoDescuento).toFixed(2)}
                        </span>
                      </div>
                    )}
                    {!esPrueba && incluirEnvio && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-hc-muted">Envío</span>
                        <span className="text-hc-ink font-medium">
                          +${COSTO_ENVIO.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1.5 border-t border-hc-line">
                      <span className="text-hc-soft font-bold">Total</span>
                      <span className="text-hc-rose font-bold text-xl">
                        $
                        {(esPrueba
                          ? subtotal
                          : total + (incluirEnvio ? COSTO_ENVIO : 0)
                        ).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="flex flex-col gap-2 px-6 py-4 border-t border-hc-line bg-white shrink-0">
                {successMsg && (
                  <div className="rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-center text-[13px] font-semibold text-green-700">
                    {successMsg}
                  </div>
                )}
                {esPrueba ? (
                  <>
                    {localCuponError && (
                      <p className="text-[12px] text-red-600">{localCuponError}</p>
                    )}
                    <button
                      onClick={handleGenerarPrueba}
                      disabled={creating || !!successMsg}
                      className="w-full py-2.5 rounded-xl bg-hc-rose text-white text-sm font-bold hover:bg-hc-rose-hover disabled:opacity-50 transition"
                    >
                      {creating ? "Generando…" : "Generar prueba"}
                    </button>
                  </>
                ) : (
                <div className="flex gap-3">
                  <button
                    onClick={() => handleGenerar("cotizacion")}
                    disabled={creating || subiendoFotos}
                    className="flex-1 py-2.5 rounded-xl border border-hc-rose text-hc-rose text-sm font-bold hover:bg-hc-hover disabled:opacity-50 transition"
                  >
                    {creating ? "Generando…" : "Generar cotización"}
                  </button>
                  <button
                    onClick={() => handleGenerar("en_proceso")}
                    disabled={creating || subiendoFotos}
                    className="flex-1 py-2.5 rounded-xl bg-hc-rose text-white text-sm font-bold hover:bg-hc-rose-hover disabled:opacity-50 transition"
                  >
                    {creating ? "Generando…" : "Generar orden"}
                  </button>
                </div>
                )}
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>

    {/* Modales de edición — reabren el flujo correcto con la config del item precargada */}
    <PastelConfiguradorModal
      open={editItem?.origen === "pastel-configurador"}
      onClose={closeEdit}
      editItem={editItem?.origen === "pastel-configurador" ? editItem : null}
    />
    <GelatinaCotizadorModal
      open={editItem?.origen === "gelatina-configurador"}
      onClose={closeEdit}
      editItem={editItem?.origen === "gelatina-configurador" ? editItem : null}
    />
    <PersonalizadoConfiguradorModal
      open={editItem?.origen === "personalizado-configurador"}
      onClose={closeEdit}
      editItem={editItem?.origen === "personalizado-configurador" ? editItem : null}
    />
    <KitGalletasConfiguradorModal
      open={editItem?.origen === "kit-galletas-configurador"}
      onClose={closeEdit}
      editItem={editItem?.origen === "kit-galletas-configurador" ? editItem : null}
    />
    <ProductoConfiguradorModal
      producto={editItem?.origen === "producto-configurador" ? editProducto : null}
      onClose={closeEdit}
      editItem={editItem?.origen === "producto-configurador" ? editItem : null}
    />

    {/* Modales para agregar — encima del drawer, que sigue abierto debajo
        (cerrarlo borraría fecha, notas y demás datos capturados). */}
    {agregando && (
      <div className="relative z-[60]">
        {agregando === "catalogo" && (
          <>
            <ProductoPickerModal
              open={!productoElegido}
              onClose={() => setAgregando(null)}
              onSelect={(p) => setProductoElegido(p)}
            />
            <ProductoConfiguradorModal
              producto={productoElegido}
              onClose={() => {
                setProductoElegido(null);
                setAgregando(null);
              }}
            />
          </>
        )}
        <PastelConfiguradorModal open={agregando === "pastel"} onClose={() => setAgregando(null)} />
        <GelatinaCotizadorModal open={agregando === "gelatina"} onClose={() => setAgregando(null)} />
        <PersonalizadoConfiguradorModal open={agregando === "armado"} onClose={() => setAgregando(null)} />
        <KitGalletasConfiguradorModal open={agregando === "kit"} onClose={() => setAgregando(null)} />
        <AgregarItemCustomModal
          open={agregando === "libre"}
          onClose={() => setAgregando(null)}
          onSave={agregarLineaLibre}
        />
      </div>
    )}
    </>,
    document.body,
  );
}
