// src/modules/admin/store/domain/entities/Orden.entity.ts

export type OrdenStatus =
  | "cotizacion"
  | "en_proceso"
  | "listo_entregar"
  | "pagado"
  | "entregado"
  | "cancelado"
  /** Prueba interna: estado único y final, sin cliente ni finanzas. */
  | "test";

export const ORDEN_STATUS_LABELS: Record<OrdenStatus, string> = {
  cotizacion: "Cotización",
  en_proceso: "En proceso",
  listo_entregar: "Listo para entregar",
  pagado: "Pagado",
  entregado: "Entregado",
  cancelado: "Cancelado",
  test: "Prueba",
};

export interface OrdenItem {
  id?: string;
  tipo: "pastel_personalizado";
  nombre: string;
  configuracion: Record<string, any>;
  cantidad: number;
  costoUnitario: number;
  precioUnitario: number;
  subtotal: number;
  /** Snapshot del PastelCostoDesglose para generar registro financiero */
  desgloseCostos?: Record<string, any> | null;
  /** Observaciones / descripción detallada de este producto (opcional). */
  observaciones?: string | null;
}

export interface OrdenCuponAplicado {
  id?: string;
  cuponId: string;
  codigo: string;
  tipoDescuento: "porcentaje" | "monto_fijo";
  valor: number;
  montoDescontado: number;
}

/** Máximo de fotos de referencia por orden/cotización. */
export const ORDEN_MAX_FOTOS = 2;

export interface Orden {
  id: string;
  numero: number;
  clienteId: string | null;
  clienteNombre: string | null;
  status: OrdenStatus;
  subtotal: number;
  descuentoTotal: number;
  /** Cashback del cliente usado como descuento (ya incluido en descuentoTotal). */
  cashbackAplicado: number;
  total: number;
  notas: string | null;
  fechaEntrega: string | null;
  /** Hora de entrega opcional, formato "HH:MM". */
  horaEntrega: string | null;
  /** Solo pruebas (status "test"): día en que se realiza, "YYYY-MM-DD". */
  fechaRealizacion: string | null;
  direccionEntrega: string | null;
  /** Fotos de ejemplo/referencia del postre (URLs públicas, máx. ORDEN_MAX_FOTOS). */
  fotosReferencia: string[];
  items: OrdenItem[];
  cupones: OrdenCuponAplicado[];
  /** Intención: si al pasar a "en_proceso" debe restar del inventario los productos con stock. */
  descontarInventario: boolean;
  /** Hecho: true una vez que ya se descontó el inventario para esta orden (evita descontar dos veces). */
  inventarioDescontado: boolean;
  /** Marca manual: esta venta cuenta para los dashboards de finanzas. Solo editable en pagado/entregado. */
  finanzas: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrdenDTO {
  clienteId?: string | null;
  status: "cotizacion" | "en_proceso";
  items: OrdenItem[];
  cupones: OrdenCuponAplicado[];
  notas?: string | null;
  fechaEntrega?: string | null;
  horaEntrega?: string | null;
  direccionEntrega?: string | null;
  /** Fotos de ejemplo/referencia (URLs ya subidas), máx. ORDEN_MAX_FOTOS. */
  fotosReferencia?: string[];
  /** Solo aplica si status = "en_proceso" — en cotización nunca se descuenta. */
  descontarInventario?: boolean;
}

/**
 * Prueba interna: se guarda en `ordenes` con status "test". Sin cliente, sin
 * fecha de entrega, sin cupones ni descuentos (total = subtotal) y nunca
 * cuenta para finanzas, inventario ni cashback.
 */
export interface CreatePruebaDTO {
  items: OrdenItem[];
  notas?: string | null;
  /** "YYYY-MM-DD" */
  fechaRealizacion: string;
}

export interface UpdateOrdenStatusDTO {
  status: OrdenStatus;
}

/**
 * Editar una partida (orden_item) ya existente — nombre/configuración/cantidad/precio,
 * se recalcula subtotal. any: mismo shape sin tipo dedicado que OrdenItem arriba.
 */
export interface UpdateOrdenItemDTO {
  nombre: string;
  configuracion: Record<string, any>;
  cantidad: number;
  costoUnitario: number;
  precioUnitario: number;
  desgloseCostos?: Record<string, any> | null;
  /** Si no viene (undefined) no se modifica la observación existente. */
  observaciones?: string | null;
}

/** Solo se puede editar/quitar partidas mientras la orden está en estos estados. */
export const ORDEN_STATUS_EDITABLES: OrdenStatus[] = ["cotizacion", "en_proceso"];

/** Solo se puede marcar una venta para finanzas en estos estados. */
export const ORDEN_STATUS_FINANZAS: OrdenStatus[] = ["pagado", "entregado"];

/** El camino de una orden, en orden. "cancelado" queda fuera: es una salida, no un paso. */
export const ORDEN_PIPELINE: OrdenStatus[] = [
  "cotizacion",
  "en_proceso",
  "listo_entregar",
  "pagado",
  "entregado",
];

/** Ya es una orden (dejó de ser cotización) y sigue viva. */
export const ORDEN_STATUS_EN_CURSO: OrdenStatus[] = [
  "en_proceso",
  "listo_entregar",
  "pagado",
  "entregado",
];

/**
 * ¿Se puede pasar de `desde` a `hacia`? Se puede saltar pasos hacia adelante,
 * pero no todo se puede deshacer:
 * - una vez fuera de cotización, ya no se regresa a cotización;
 * - pagada, solo puede entregarse (o cancelarse);
 * - entregada o cancelada, ya no cambia.
 */
export function puedeCambiarEstado(desde: OrdenStatus, hacia: OrdenStatus): boolean {
  if (desde === hacia) return false;
  // Una prueba nace y se queda como prueba; nada entra ni sale de "test".
  if (desde === "test" || hacia === "test") return false;
  if (desde === "entregado" || desde === "cancelado") return false;
  if (hacia === "cancelado") return true;
  if (hacia === "cotizacion") return false;
  if (desde === "pagado") return hacia === "entregado";
  return true;
}

/** El cambio ya no se puede deshacer hacia atrás (para pedir confirmación). */
export function esCambioSinRetorno(desde: OrdenStatus, hacia: OrdenStatus): boolean {
  return desde === "cotizacion" || hacia === "pagado" || hacia === "entregado" || hacia === "cancelado";
}

/** Agregar una partida nueva a una orden ya existente — mismo shape que UpdateOrdenItemDTO sin id. */
export interface AddOrdenItemDTO {
  nombre: string;
  configuracion: Record<string, any>;
  cantidad: number;
  costoUnitario: number;
  precioUnitario: number;
  desgloseCostos?: Record<string, any> | null;
  observaciones?: string | null;
}

/** Máximo de caracteres de la observación de un producto. */
export const OBSERVACIONES_MAX = 1000;
