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

  async resumen(): Promise<ResumenBeneficiosCliente[]> {
    const [clientes, movimientos, asignados, compras] = await Promise.all([
      this.todas<{ id: string; nombre: string; telefono: string | null; email: string | null }>((a, b) =>
        this.db.from("clientes").select("id, nombre, telefono, email").eq("activo", true).order("nombre").range(a, b),
      ),
      this.todas<{ cliente_id: string; monto: number | string }>((a, b) =>
        this.db.from("cashback_movimientos").select("cliente_id, monto").order("id").range(a, b),
      ),
      this.todas<{ cliente_id: string; usado: boolean; usado_en: string | null; cupones: Parameters<typeof cuponToEntity>[0] | null }>((a, b) =>
        this.db.from("cupon_clientes").select("cliente_id, usado, usado_en, cupones(*)").order("cliente_id").range(a, b),
      ),
      this.todas<{ cliente_id: string }>((a, b) =>
        this.db.from("ordenes").select("cliente_id").in("status", ["pagado", "entregado"]).not("cliente_id", "is", null).order("id").range(a, b),
      ),
    ]);

    const puntos = new Map<string, number>();
    for (const m of movimientos) puntos.set(m.cliente_id, (puntos.get(m.cliente_id) ?? 0) + Number(m.monto));

    const numCompras = new Map<string, number>();
    for (const o of compras) numCompras.set(o.cliente_id, (numCompras.get(o.cliente_id) ?? 0) + 1);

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
      compras: numCompras.get(c.id) ?? 0,
      cupones: cupones.get(c.id) ?? [],
    }));
  }
}
