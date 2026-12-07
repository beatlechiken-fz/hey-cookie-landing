// src/modules/admin/store/domain/entities/BeneficiosCliente.entity.ts
//
// Resumen de beneficios por cliente para el admin: puntos (saldo de
// cashback, 1 punto = $1) y los cupones que tiene asignados.

import type { Cupon, TipoDescuento } from "./Cupon.entity";

export type EstadoCuponCliente = "disponible" | "usado" | "expirado" | "programado" | "agotado" | "inactivo";

export interface CuponDeCliente {
  id: string;
  codigo: string;
  descripcion: string | null;
  tipoDescuento: TipoDescuento;
  valor: number;
  fechaFin: string | null;
  estado: EstadoCuponCliente;
}

export interface ResumenBeneficiosCliente {
  clienteId: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  /** Saldo de cashback (suma de `cashback_movimientos`). */
  puntos: number;
  /** Órdenes pagadas o entregadas. */
  compras: number;
  /** Suma del total de esas compras. */
  totalGastado: number;
  /** Fecha (created_at) de la compra pagada más reciente. */
  ultimaCompra: string | null;
  cupones: CuponDeCliente[];
}

/** Estado de un cupón asignado a un cliente, en el mismo orden de prioridad que la ficha del cliente. */
export function estadoCuponCliente(c: Cupon, ahora: Date = new Date()): EstadoCuponCliente {
  if (!c.activo) return "inactivo";
  if (c.fechaFin && new Date(c.fechaFin) < ahora) return "expirado";
  if (c.fechaInicio && new Date(c.fechaInicio) > ahora) return "programado";
  if (c.usosMaximos != null && c.usosActuales >= c.usosMaximos) return "agotado";
  if (c.asignadoCliente?.usado) return "usado";
  return "disponible";
}
