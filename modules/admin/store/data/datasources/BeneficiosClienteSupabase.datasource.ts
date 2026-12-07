// src/modules/admin/store/data/datasources/BeneficiosClienteSupabase.datasource.ts

import { getSupabaseAdmin } from "@/core/helpers/supabase";
import {
  estadoCuponCliente,
  type ResumenBeneficiosCliente,
} from "../../domain/entities/BeneficiosCliente.entity";
import { toEntity as cuponToEntity } from "./Cupon.datasource";

const PAGINA = 1000;
const redondear = (n: number) => Math.round(n * 100) / 100;

export class BeneficiosClienteSupabaseDatasource {
  private get db() {
    return getSupabaseAdmin();
  }

  /** Lee todas las filas de una consulta, paginando de 1000 en 1000 (límite de PostgREST). */
  private async todas<T>(consulta: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
    const filas: T[] = [];
    for (let desde = 0; ; desde += PAGINA) {
      const { data, error } = await consulta(desde, desde + PAGINA - 1);
      if (error) throw new Error(error.message);
      filas.push(...(data ?? []));
      if (!data || data.length < PAGINA) return filas;
    }
  }

  /** Resumen de todos los clientes activos, o solo de `clienteId` (aunque esté inactivo). */
  async resumen(clienteId?: string): Promise<ResumenBeneficiosCliente[]> {
    type FilaCupon = { cliente_id: string; usado: boolean; usado_en: string | null; cupones: Parameters<typeof cuponToEntity>[0] | null };
    const [clientes, movimientos, asignados, compras] = await Promise.all([
      this.todas<{ id: string; nombre: string; telefono: string | null; email: string | null }>((a, b) => {
        const q = this.db.from("clientes").select("id, nombre, telefono, email");
        return (clienteId ? q.eq("id", clienteId) : q.eq("activo", true)).order("nombre").range(a, b);
      }),
      this.todas<{ cliente_id: string; monto: number | string }>((a, b) => {
        const q = this.db.from("cashback_movimientos").select("cliente_id, monto");
        return (clienteId ? q.eq("cliente_id", clienteId) : q).order("id").range(a, b);
      }),
      this.todas<FilaCupon>((a, b) => {
        const q = this.db.from("cupon_clientes").select("cliente_id, usado, usado_en, cupones(*)");
        return (clienteId ? q.eq("cliente_id", clienteId) : q).order("cupon_id").range(a, b);
      }),
      this.todas<{ cliente_id: string; total: number | string; created_at: string }>((a, b) => {
        const q = this.db.from("ordenes").select("cliente_id, total, created_at").in("status", ["pagado", "entregado"]);
        return (clienteId ? q.eq("cliente_id", clienteId) : q.not("cliente_id", "is", null)).order("id").range(a, b);
      }),
    ]);

    const puntos = new Map<string, number>();
    for (const m of movimientos) puntos.set(m.cliente_id, (puntos.get(m.cliente_id) ?? 0) + Number(m.monto));

    const numCompras = new Map<string, { n: number; total: number; ultima: string | null }>();
    for (const o of compras) {
      const acc = numCompras.get(o.cliente_id) ?? { n: 0, total: 0, ultima: null };
      acc.n += 1;
      acc.total += Number(o.total);
      if (!acc.ultima || o.created_at > acc.ultima) acc.ultima = o.created_at;
      numCompras.set(o.cliente_id, acc);
    }

    const ahora = new Date();
    const cupones = new Map<string, ResumenBeneficiosCliente["cupones"]>();
    for (const row of asignados) {
      if (!row.cupones) continue;
      const c = { ...cuponToEntity(row.cupones), asignadoCliente: { usado: row.usado, usadoEn: row.usado_en } };
      const lista = cupones.get(row.cliente_id) ?? [];
      lista.push({
        id: c.id,
        codigo: c.codigo,
        descripcion: c.descripcion,
        tipoDescuento: c.tipoDescuento,
        valor: c.valor,
        fechaFin: c.fechaFin,
        estado: estadoCuponCliente(c, ahora),
      });
      cupones.set(row.cliente_id, lista);
    }

    return clientes.map((c) => ({
      clienteId: c.id,
      nombre: c.nombre,
      telefono: c.telefono || null,
      email: c.email || null,
      puntos: redondear(puntos.get(c.id) ?? 0),
      compras: numCompras.get(c.id)?.n ?? 0,
      totalGastado: redondear(numCompras.get(c.id)?.total ?? 0),
      ultimaCompra: numCompras.get(c.id)?.ultima ?? null,
      cupones: cupones.get(c.id) ?? [],
    }));
  }
}
