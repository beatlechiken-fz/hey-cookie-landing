// src/modules/admin/store/data/datasources/Orden.datasource.ts

import { getSupabaseAdmin } from "@/core/helpers/supabase";
import { descuentoPromosDeItems } from "../../domain/entities/Promocion.entity";
import type {
  Orden,
  OrdenItem,
  OrdenCuponAplicado,
  CreateOrdenDTO,
  CreatePruebaDTO,
  OrdenStatus,
  UpdateOrdenItemDTO,
  AddOrdenItemDTO,
} from "../../domain/entities/Orden.entity";
import { ORDEN_STATUS_EN_CURSO, ORDEN_MAX_FOTOS } from "../../domain/entities/Orden.entity";

const TABLE = "ordenes";
const TABLE_ITEMS = "orden_items";
const TABLE_CUPONS = "orden_cupones";

function toItemEntity(row: any): OrdenItem {
  return {
    id: row.id,
    tipo: row.tipo,
    nombre: row.nombre,
    configuracion: row.configuracion,
    cantidad: Number(row.cantidad),
    costoUnitario: Number(row.costo_unitario),
    precioUnitario: Number(row.precio_unitario),
    subtotal: Number(row.subtotal),
    desgloseCostos: row.desglose_costos ?? null,
    observaciones: row.observaciones ?? null,
  };
}

/** Texto de observaciones listo para guardar: recortado, null si queda vacío. */
function cleanObs(v: string | null | undefined): string | null {
  const t = v?.trim();
  return t ? t : null;
}

/** Solo URLs http(s) no vacías, sin duplicados, máximo ORDEN_MAX_FOTOS. */
function limpiarFotos(fotos: unknown): string[] {
  if (!Array.isArray(fotos)) return [];
  const urls = fotos.filter(
    (f): f is string => typeof f === "string" && /^https?:\/\//.test(f.trim()),
  );
  return [...new Set(urls.map((u) => u.trim()))].slice(0, ORDEN_MAX_FOTOS);
}

function toCuponEntity(row: any): OrdenCuponAplicado {
  return {
    id: row.id,
    cuponId: row.cupon_id,
    codigo: row.codigo,
    tipoDescuento: row.tipo_descuento,
    valor: Number(row.valor),
    montoDescontado: Number(row.monto_descontado),
  };
}

function toEntity(
  row: any,
  items: OrdenItem[],
  cupones: OrdenCuponAplicado[],
): Orden {
  return {
    id: row.id,
    numero: Number(row.numero),
    clienteId: row.cliente_id ?? null,
    clienteNombre: row.clientes?.nombre ?? null,
    status: row.status,
    subtotal: Number(row.subtotal),
    descuentoTotal: Number(row.descuento_total),
    cashbackAplicado: Number(row.cashback_aplicado ?? 0),
    total: Number(row.total),
    notas: row.notas ?? null,
    fechaEntrega: row.fecha_entrega ?? null,
    horaEntrega: row.hora_entrega ? String(row.hora_entrega).slice(0, 5) : null,
    fechaRealizacion: row.fecha_realizacion ?? null,
    direccionEntrega: row.direccion_entrega ?? null,
    fotosReferencia: Array.isArray(row.fotos_referencia) ? row.fotos_referencia : [],
    items,
    cupones,
    descontarInventario: row.descontar_inventario ?? false,
    inventarioDescontado: row.inventario_descontado ?? false,
    finanzas: row.finanzas ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface OrdenFilters {
  status?: OrdenStatus;
  /** Varios estatus a la vez (tiene prioridad sobre `status` si ambos vienen). */
  statuses?: OrdenStatus[];
  clienteId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export class OrdenSupabaseDatasource {
  private get db() {
    return getSupabaseAdmin();
  }

  async findAll(filters: OrdenFilters): Promise<PaginatedResult<Orden>> {
    const { status, statuses, clienteId, search, page = 1, pageSize = 20 } = filters;
    const from = (page - 1) * pageSize;

    let q = this.db
      .from(TABLE)
      .select("*, clientes(nombre)", { count: "exact" });
    if (statuses?.length) q = q.in("status", statuses);
    else if (status) q = q.eq("status", status);
    // Las pruebas internas solo salen cuando se piden explícitamente.
    else q = q.neq("status", "test");
    if (clienteId) q = q.eq("cliente_id", clienteId);
    if (search) {
      const s = search.trim();
      if (/^\d+$/.test(s)) {
        q = q.eq("numero", parseInt(s));
      } else {
        q = q.ilike("cliente_nombre", `%${s}%`);
      }
    }
    q = q
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    const { data: rows, error, count } = await q;
    if (error) throw new Error(`findAll ordenes: ${error.message}`);

    const ids = (rows ?? []).map((r: any) => r.id);
    const itemsMap: Record<string, OrdenItem[]> = {};
    const cuponesMap: Record<string, OrdenCuponAplicado[]> = {};

    if (ids.length > 0) {
      const [{ data: itemRows, error: ie }, { data: cupRows, error: ce }] =
        await Promise.all([
          this.db.from(TABLE_ITEMS).select("*").in("orden_id", ids),
          this.db.from(TABLE_CUPONS).select("*").in("orden_id", ids),
        ]);
      if (ie) throw new Error(`findAll items: ${ie.message}`);
      if (ce) throw new Error(`findAll cupones: ${ce.message}`);
      for (const r of itemRows ?? [])
        (itemsMap[r.orden_id] ??= []).push(toItemEntity(r));
      for (const r of cupRows ?? [])
        (cuponesMap[r.orden_id] ??= []).push(toCuponEntity(r));
    }

    return {
      data: (rows ?? []).map((r: any) =>
        toEntity(r, itemsMap[r.id] ?? [], cuponesMap[r.id] ?? []),
      ),
      total: count ?? 0,
      page,
      pageSize,
      totalPages: Math.ceil((count ?? 0) / pageSize),
    };
  }

  async findById(id: string): Promise<Orden | null> {
    const { data: row, error } = await this.db
      .from(TABLE)
      .select("*, clientes(nombre)")
      .eq("id", id)
      .single();
    if (error?.code === "PGRST116") return null;
    if (error) throw new Error(`findById orden: ${error.message}`);

    const [{ data: itemRows, error: ie }, { data: cupRows, error: ce }] =
      await Promise.all([
        this.db.from(TABLE_ITEMS).select("*").eq("orden_id", id),
        this.db.from(TABLE_CUPONS).select("*").eq("orden_id", id),
      ]);
    if (ie) throw new Error(`findById items: ${ie.message}`);
    if (ce) throw new Error(`findById cupones: ${ce.message}`);

    return toEntity(
      row,
      (itemRows ?? []).map(toItemEntity),
      (cupRows ?? []).map(toCuponEntity),
    );
  }

  async create(dto: CreateOrdenDTO): Promise<Orden> {
    const db = this.db;

    const subtotal = dto.items.reduce((s, i) => s + i.subtotal, 0);
    const descuentoTotal =
      dto.cupones.reduce((s, c) => s + c.montoDescontado, 0) +
      descuentoPromosDeItems(dto.items);
    const total = Math.max(0, subtotal - descuentoTotal);

    const { data: orden, error } = await db
      .from(TABLE)
      .insert({
        cliente_id: dto.clienteId ?? null,
        status: dto.status,
        subtotal,
        descuento_total: descuentoTotal,
        total,
        notas: dto.notas ?? null,
        fecha_entrega: dto.fechaEntrega ?? null,
        hora_entrega: dto.horaEntrega ?? null,
        ...(dto.direccionEntrega ? { direccion_entrega: dto.direccionEntrega } : {}),
        fotos_referencia: limpiarFotos(dto.fotosReferencia),
        descontar_inventario:
          dto.status === "en_proceso" ? (dto.descontarInventario ?? false) : false,
      })
      .select()
      .single();
    if (error) throw new Error(`create orden: ${error.message}`);

    if (dto.items.length > 0) {
      const rows = dto.items.map((i) => ({
        orden_id: orden.id,
        tipo: i.tipo,
        nombre: i.nombre,
        configuracion: i.configuracion,
        cantidad: i.cantidad,
        costo_unitario: i.costoUnitario,
        precio_unitario: i.precioUnitario,
        subtotal: i.subtotal,
        desglose_costos: i.desgloseCostos ?? null,
        observaciones: cleanObs(i.observaciones),
      }));
      const { error: ie } = await db.from(TABLE_ITEMS).insert(rows);
      if (ie) throw new Error(`create orden_items: ${ie.message}`);
    }

    if (dto.cupones.length > 0) {
      const rows = dto.cupones.map((c) => ({
        orden_id: orden.id,
        cupon_id: c.cuponId,
        codigo: c.codigo,
        tipo_descuento: c.tipoDescuento,
        valor: c.valor,
        monto_descontado: c.montoDescontado,
      }));
      const { error: ce } = await db.from(TABLE_CUPONS).insert(rows);
      if (ce) throw new Error(`create orden_cupones: ${ce.message}`);

      // Incrementar usos_actuales de cada cupón aplicado
      for (const c of dto.cupones) {
        const { data: cur } = await db
          .from("cupones")
          .select("usos_actuales, tipo")
          .eq("id", c.cuponId)
          .single();
        await db
          .from("cupones")
          .update({ usos_actuales: (cur?.usos_actuales ?? 0) + 1 })
          .eq("id", c.cuponId);

        // Si es un cupón individual y la orden tiene cliente, marcar la asignación como usada
        if (cur?.tipo === "individual" && dto.clienteId) {
          await db
            .from("cupon_clientes")
            .update({ usado: true, usado_en: new Date().toISOString() })
            .eq("cupon_id", c.cuponId)
            .eq("cliente_id", dto.clienteId);
        }
      }
    }

    return this.findById(orden.id) as Promise<Orden>;
  }

  /**
   * Crea una prueba interna (status "test"): sin cliente, entrega, cupones,
   * descuentos ni inventario. total = subtotal y finanzas siempre en false.
   */
  async createPrueba(dto: CreatePruebaDTO): Promise<Orden> {
    const db = this.db;
    const subtotal = dto.items.reduce((s, i) => s + i.subtotal, 0);

    const { data: prueba, error } = await db
      .from(TABLE)
      .insert({
        cliente_id: null,
        status: "test",
        subtotal,
        descuento_total: 0,
        total: subtotal,
        notas: dto.notas ?? null,
        fecha_realizacion: dto.fechaRealizacion,
        descontar_inventario: false,
        finanzas: false,
      })
      .select()
      .single();
    if (error) throw new Error(`create prueba: ${error.message}`);

    const rows = dto.items.map((i) => ({
      orden_id: prueba.id,
      tipo: i.tipo,
      nombre: i.nombre,
      configuracion: i.configuracion,
      cantidad: i.cantidad,
      costo_unitario: i.costoUnitario,
      precio_unitario: i.precioUnitario,
      subtotal: i.subtotal,
      desglose_costos: i.desgloseCostos ?? null,
      observaciones: cleanObs(i.observaciones),
    }));
    const { error: ie } = await db.from(TABLE_ITEMS).insert(rows);
    if (ie) {
      await db.from(TABLE).delete().eq("id", prueba.id);
      throw new Error(`create prueba items: ${ie.message}`);
    }

    return this.findById(prueba.id) as Promise<Orden>;
  }

  async updateStatus(
    id: string,
    status: OrdenStatus,
    descontarInventario?: boolean,
  ): Promise<Orden> {
    const patch: Record<string, any> = { status };
    // Una venta cancelada nunca cuenta para finanzas.
    if (status === "cancelado") patch.finanzas = false;
    // Al salir de cotización (a en_proceso o saltando más adelante) se fija la
    // intención del toggle, si vino en el body.
    if (ORDEN_STATUS_EN_CURSO.includes(status) && descontarInventario !== undefined) {
      patch.descontar_inventario = descontarInventario;
    }
    const { error } = await this.db.from(TABLE).update(patch).eq("id", id);
    if (error) throw new Error(`updateStatus orden: ${error.message}`);
    return this.findById(id) as Promise<Orden>;
  }

  /** Marca si el inventario ya fue descontado/restaurado para esta orden — evita doble descuento/restauración. */
  async setInventarioDescontado(id: string, value: boolean): Promise<void> {
    const { error } = await this.db
      .from(TABLE)
      .update({ inventario_descontado: value })
      .eq("id", id);
    if (error) throw new Error(`setInventarioDescontado: ${error.message}`);
  }

  /**
   * Actualiza fecha y/o hora de entrega. `undefined` en cualquiera de los dos
   * significa "no tocar ese campo" (permite editar solo la hora sin mandar
   * de nuevo la fecha, y viceversa).
   */
  async updateFechaEntrega(
    id: string,
    fechaEntrega?: string | null,
    horaEntrega?: string | null,
  ): Promise<Orden> {
    const patch: Record<string, any> = {};
    if (fechaEntrega !== undefined) {
      patch.fecha_entrega = fechaEntrega;
      // Sin fecha no tiene sentido conservar una hora suelta.
      if (!fechaEntrega) patch.hora_entrega = null;
    }
    if (horaEntrega !== undefined) patch.hora_entrega = horaEntrega;
    if (Object.keys(patch).length > 0) {
      const { error } = await this.db.from(TABLE).update(patch).eq("id", id);
      if (error) throw new Error(`updateFechaEntrega orden: ${error.message}`);
    }
    return this.findById(id) as Promise<Orden>;
  }

  /**
   * Asigna un cliente a una orden/cotización que todavía no tiene uno.
   * También actualiza cliente_nombre (denormalizado) para las vistas que
   * leen esa columna directo sin join (dashboard, panel del club).
   */
  async asignarCliente(id: string, clienteId: string): Promise<Orden> {
    const { data: cliente, error: ce } = await this.db
      .from("clientes")
      .select("nombre")
      .eq("id", clienteId)
      .single();
    if (ce) throw new Error(`asignarCliente cliente: ${ce.message}`);

    const { error } = await this.db
      .from(TABLE)
      .update({ cliente_id: clienteId, cliente_nombre: cliente.nombre })
      .eq("id", id);
    if (error) throw new Error(`asignarCliente orden: ${error.message}`);
    return this.findById(id) as Promise<Orden>;
  }

  /**
   * Recalcula subtotal/descuento_total/total de la orden a partir de sus
   * orden_items y orden_cupones actuales — misma fórmula que create():
   * subtotal = Σ item.subtotal, descuentoTotal = Σ cupón.monto_descontado
   * + promociones (evaluadas con el día en que se creó la orden) + cashback usado.
   * Se llama después de editar/quitar una partida.
   */
  private async recalcularTotales(ordenId: string): Promise<void> {
    const db = this.db;
    const [
      { data: itemRows, error: ie },
      { data: cupRows, error: ce },
      { data: ordenRow, error: oe },
    ] = await Promise.all([
      db
        .from(TABLE_ITEMS)
        .select("subtotal, cantidad, precio_unitario, configuracion")
        .eq("orden_id", ordenId),
      db.from(TABLE_CUPONS).select("monto_descontado").eq("orden_id", ordenId),
      db.from(TABLE).select("created_at, cashback_aplicado").eq("id", ordenId).single(),
    ]);
    if (ie) throw new Error(`recalcularTotales items: ${ie.message}`);
    if (ce) throw new Error(`recalcularTotales cupones: ${ce.message}`);
    if (oe) throw new Error(`recalcularTotales orden: ${oe.message}`);

    // any: filas crudas de Supabase, mismo patrón que toItemEntity/toCuponEntity arriba.
    const subtotal = (itemRows ?? []).reduce(
      (s, r: any) => s + Number(r.subtotal),
      0,
    );
    const descuentoPromos = descuentoPromosDeItems(
      (itemRows ?? []).map((r: any) => ({
        cantidad: Number(r.cantidad),
        precioUnitario: Number(r.precio_unitario),
        configuracion: r.configuracion,
      })),
      new Date(ordenRow.created_at),
    );
    // El cashback ya usado se respeta tal cual (no se vuelve a calcular contra el saldo).
    const cashback = Number(ordenRow.cashback_aplicado ?? 0);
    const descuentoTotal =
      (cupRows ?? []).reduce(
        (s, r: any) => s + Number(r.monto_descontado),
        0,
      ) + descuentoPromos + cashback;
    const total = Math.max(0, subtotal - descuentoTotal);

    const { error } = await db
      .from(TABLE)
      .update({ subtotal, descuento_total: descuentoTotal, total })
      .eq("id", ordenId);
    if (error) throw new Error(`recalcularTotales orden: ${error.message}`);
  }

  /** Edita una partida existente (config/cantidad/precio) y recalcula los totales de la orden. */
  async updateItem(
    ordenId: string,
    itemId: string,
    dto: UpdateOrdenItemDTO,
  ): Promise<Orden> {
    const subtotalItem = dto.precioUnitario * dto.cantidad;
    const { error } = await this.db
      .from(TABLE_ITEMS)
      .update({
        nombre: dto.nombre,
        configuracion: dto.configuracion,
        cantidad: dto.cantidad,
        costo_unitario: dto.costoUnitario,
        precio_unitario: dto.precioUnitario,
        subtotal: subtotalItem,
        desglose_costos: dto.desgloseCostos ?? null,
        // Solo si viene: editar con un configurador no debe borrar la observación.
        ...(dto.observaciones !== undefined
          ? { observaciones: cleanObs(dto.observaciones) }
          : {}),
      })
      .eq("id", itemId)
      .eq("orden_id", ordenId);
    if (error) throw new Error(`updateItem orden_items: ${error.message}`);

    await this.recalcularTotales(ordenId);
    return this.findById(ordenId) as Promise<Orden>;
  }

  async updateFinanzas(id: string, value: boolean): Promise<Orden> {
    const { error } = await this.db
      .from(TABLE)
      .update({ finanzas: value })
      .eq("id", id);
    if (error) throw new Error(`updateFinanzas orden: ${error.message}`);
    return this.findById(id) as Promise<Orden>;
  }

  /** Actualiza solo las observaciones de una partida (no toca montos, no recalcula totales). */
  async updateItemObservaciones(
    ordenId: string,
    itemId: string,
    observaciones: string | null,
  ): Promise<Orden> {
    const { error } = await this.db
      .from(TABLE_ITEMS)
      .update({ observaciones: cleanObs(observaciones) })
      .eq("id", itemId)
      .eq("orden_id", ordenId);
    if (error) throw new Error(`updateItemObservaciones: ${error.message}`);
    return this.findById(ordenId) as Promise<Orden>;
  }

  /** Agrega una partida nueva a la orden y recalcula los totales. */
  async addItem(ordenId: string, dto: AddOrdenItemDTO): Promise<Orden> {
    const subtotalItem = dto.precioUnitario * dto.cantidad;
    const { error } = await this.db.from(TABLE_ITEMS).insert({
      orden_id: ordenId,
      tipo: "pastel_personalizado",
      nombre: dto.nombre,
      configuracion: dto.configuracion,
      cantidad: dto.cantidad,
      costo_unitario: dto.costoUnitario,
      precio_unitario: dto.precioUnitario,
      subtotal: subtotalItem,
      desglose_costos: dto.desgloseCostos ?? null,
      observaciones: cleanObs(dto.observaciones),
    });
    if (error) throw new Error(`addItem orden_items: ${error.message}`);

    await this.recalcularTotales(ordenId);
    return this.findById(ordenId) as Promise<Orden>;
  }

  /** Quita una partida de la orden y recalcula los totales. */
  async removeItem(ordenId: string, itemId: string): Promise<Orden> {
    const { error } = await this.db
      .from(TABLE_ITEMS)
      .delete()
      .eq("id", itemId)
      .eq("orden_id", ordenId);
    if (error) throw new Error(`removeItem orden_items: ${error.message}`);

    await this.recalcularTotales(ordenId);
    return this.findById(ordenId) as Promise<Orden>;
  }
}
