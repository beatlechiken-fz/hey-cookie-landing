// src/app/api/admin/ordenes/[id]/comanda/route.ts
// GET — Devuelve la orden enriquecida con ingredientes reales para la comanda PDF.
//
// NOTAS sobre esquema:
//   cobertura_ingredientes, bizcocho_ingredientes, jarabe_ingredientes:
//     columnas: (id, cobertura_id/bizcocho_id/jarabe_id, ingrediente_id, cantidad, costo_calculado)
//     SIN columna "unidad" — la unidad viene de ingredientes.unidad_base
//
//   Pastel personalizado: todo se escala con (diametroCm / 24)² × piezas.
//   Producto del catálogo: la receta base y las opciones (coberturas, rellenos,
//   jarabe, toppings, licor) llevan factores distintos según la medida o el
//   tamaño fijo. Salen de resolverFactoresProducto, igual que en el costo.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAdminSession } from "@/core/helpers/auth";
import { getSupabaseAdmin } from "@/core/helpers/supabase";
import {
  DIAMETRO_BASE_CM,
  normalizeOpciones,
} from "@/modules/admin/store/domain/entities/PastelPersonalizado.entity";
import { toEntity as toProducto } from "@/modules/admin/store/data/datasources/Producto.datasource";
import { resolverFactoresProducto } from "@/modules/admin/store/domain/usecases/CalcularCostoProducto.usecase";
import {
  cantidadPara,
  esKitGalletas,
  resumenKit,
} from "@/modules/admin/store/domain/entities/KitGalletas.entity";
import type {
  KitGalletasRecetario,
  KitReceta,
} from "@/modules/admin/raws/domain/entities/KitGalletasRecetario.entity";
import { KitGalletasRecetarioRepositoryImpl } from "@/modules/admin/raws/data/repositories/KitGalletasRecetario.repository.impl";
import { GetKitGalletasRecetarioUseCase } from "@/modules/admin/raws/domain/usecases/KitGalletasRecetario.usecase";

type Ctx = { params: Promise<{ id: string }> };

export interface IngredienteComanda {
  nombre: string;
  cantidad: number;
  unidad: string;
  /** Bloque de la receta base (ej. "Gelatina de leche"). Vacío = sin bloques. */
  bloque?: string | null;
}
export interface SeccionComanda {
  titulo: string;
  ingredientes: IngredienteComanda[];
  procedimiento?: string | null;
  nota?: string | null;
}
export interface ItemComanda {
  nombre: string;
  cantidad: number;
  diametroCm: number | null;
  /** Tamaño fijo del producto (ej. "3 L"). null si no maneja tamaños. */
  tamano: string | null;
  /** Factor de la receta base (o de todo, en un pastel personalizado), sin contar piezas. */
  factorVolumen: number;
  /** Factor de coberturas, rellenos, jarabe, toppings y licor, sin contar piezas. */
  factorOpciones: number;
  secciones: SeccionComanda[];
}
export interface ComandaData {
  ordenId: string;
  numero: number;
  clienteNombre: string | null;
  fechaEntrega: string | null;
  horaEntrega: string | null;
  createdAt: string;
  notas: string | null;
  /** Fotos de ejemplo/referencia de la orden (vacío si no se agregaron). */
  fotosReferencia: string[];
  items: ItemComanda[];
  /** Prueba interna (status "test"): la comanda se titula distinto y lleva fecha de realización. */
  esPrueba?: boolean;
  fechaRealizacion?: string | null;
}

/** Redondea a 2 decimales */
function r2(n: number) {
  return Math.round(n * 100) / 100;
}

/** Redondea a 4 decimales (los factores pueden ser muy chicos, ej. 0.0434) */
function r4(n: number) {
  return Math.round(n * 10000) / 10000;
}

/** Factor de volumen: (diámetroSolicitado / base)² */
function factorVol(diametroCm: number, baseCm: number): number {
  if (!diametroCm || !baseCm || baseCm === 0) return 1;
  return Math.pow(diametroCm / baseCm, 2);
}

/**
 * Convierte filas de *_ingredientes (join aliasado "ingrediente:ingredientes(...)").
 * Aplica scale = factor de las opciones × qty (piezas pedidas).
 */
function ingRowsFromJoin(arr: unknown[], scale: number): IngredienteComanda[] {
  return (arr as any[])
    .map((r: any) => ({
      nombre: r.ingrediente?.nombre ?? "?",
      cantidad: r2(Number(r.cantidad) * scale),
      unidad: r.ingrediente?.unidad_base ?? "gr",
    }))
    .filter((r) => r.nombre !== "?");
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  if (!(await getAdminSession()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  try {
    const { id } = await params;
    const db = getSupabaseAdmin();

    const { data: orden, error: oe } = await db
      .from("ordenes")
      .select("*, clientes(nombre), orden_items(*)")
      .eq("id", id)
      .single();
    if (oe) throw new Error(oe.message);
    if (!orden)
      return NextResponse.json(
        { error: "Orden no encontrada" },
        { status: 404 },
      );

    const [
      { data: bizcochos },
      { data: coberturas },
      { data: sabores },
      { data: jarabes },
      { data: saboresJarabe },
      { data: empaques },
      { data: ornamentos },
      { data: productos },
      { data: toppingCants },
      { data: licorCants },
    ] = await Promise.all([
      db.from("bizcochos").select(`id, nombre, elaboracion,
        ingredientes:bizcocho_ingredientes (cantidad, ingrediente:ingredientes (id, nombre, unidad_base))`),
      db.from("coberturas").select(`id, nombre, elaboracion,
        ingredientes:cobertura_ingredientes (cantidad, ingrediente:ingredientes (id, nombre, unidad_base))`),
      db.from("sabores").select("id, nombre"),
      db.from("jarabes").select(`id, nombre, elaboracion,
        ingredientes:jarabe_ingredientes (cantidad, ingrediente:ingredientes (id, nombre, unidad_base))`),
      db.from("sabores_jarabe").select("id, nombre"),
      db.from("empaques").select("id, nombre"),
      db.from("ornamentos").select("id, nombre"),
      db
        .from("productos")
        .select(
          "id, nombre, ingredientes_base, elaboracion, medida_base_cm, permite_medida_personalizada, tamanos_fijos, factor_opciones",
        ),
      db.from("topping_cantidades").select(`ingrediente_id, cantidad, unidad,
        ingrediente:ingredientes (id, nombre, unidad_base)`),
      db.from("licor_cantidades").select(`ingrediente_id, cantidad,
        ingrediente:ingredientes (id, nombre)`),
    ]);

    const byId = (
      arr: unknown[] | null,
      sid: string | null | undefined,
    ): any =>
      !sid ? undefined : ((arr as any[]) ?? []).find((x: any) => x.id === sid);

    const comandaItems: ItemComanda[] = [];

    // Recetario del kit de galletas: solo se carga si la orden trae algún kit.
    const traeKit = ((orden.orden_items as { configuracion?: unknown }[]) ?? []).some((i) =>
      esKitGalletas(i.configuracion),
    );
    const recetarioKit: KitGalletasRecetario | null = traeKit
      ? await new GetKitGalletasRecetarioUseCase(new KitGalletasRecetarioRepositoryImpl()).execute()
      : null;

    for (const item of (orden.orden_items as any[]) ?? []) {
      const conf = (item.configuracion ?? {}) as Record<string, any>;
      const qty = Number(item.cantidad ?? 1);
      const opciones = normalizeOpciones(conf.opciones ?? conf); // productos usan conf.opciones; pastel usa conf

      const diametroCm = conf.diametroCm ? Number(conf.diametroCm) : null;
      const prodRow = byId(productos, conf.productoId);
      const producto = prodRow ? toProducto(prodRow) : null;

      // ── Factores de escala (ver nota al inicio) ────────────────────────────
      const factores = producto
        ? resolverFactoresProducto(producto, {
            diametroCm,
            tamanoFijoId: conf.tamanoFijoId ?? null,
          })
        : null;
      const factorPastel = diametroCm
        ? factorVol(diametroCm, DIAMETRO_BASE_CM)
        : 1;
      const factorBase = factores?.factorBase ?? factorPastel;
      const factorOpciones = factores?.factorOpciones ?? factorPastel;

      // Factor total = factor × número de piezas pedidas
      const scaleBase = factorBase * qty;
      const scale = factorOpciones * qty;

      const secciones: SeccionComanda[] = [];

      // ── Receta base — producto del catálogo ──────────────────────────────
      if (producto && factores) {
        secciones.push({
          titulo: "Receta Base",
          ingredientes: factores.receta.map((ing) => ({
            nombre: ing.nombre,
            cantidad: r2(Number(ing.cantidad) * scaleBase),
            unidad: ing.unidad,
            bloque: ing.bloque ?? null,
          })),
          procedimiento: producto.elaboracion,
        });
      }

      // ── Kit de galletas: masa y royal salen del número de galletas × kits ──
      if (esKitGalletas(conf) && recetarioKit) {
        const kit = resumenKit(conf.galletas, recetarioKit);
        const totalGalletas = kit.galletas * qty;
        const lineas = (receta: KitReceta) =>
          receta.ingredientes.map((l) => ({
            nombre: l.nombre,
            cantidad: cantidadPara(l, receta, totalGalletas),
            unidad: l.unidad,
          }));
        const manga = recetarioKit.ajustes.manga;
        secciones.push({
          titulo: recetarioKit.masa.nombre,
          ingredientes: lineas(recetarioKit.masa),
          procedimiento: recetarioKit.masa.elaboracion,
          nota: `${totalGalletas} galletas de ${recetarioKit.ajustes.diametroCm} cm`,
        });
        secciones.push({
          titulo: recetarioKit.royal.nombre,
          ingredientes: [
            ...lineas(recetarioKit.royal),
            ...(manga ? [{ nombre: manga.nombre, cantidad: kit.mangas * qty, unidad: "pieza" }] : []),
          ],
          procedimiento: recetarioKit.royal.elaboracion,
          nota: `${kit.mangas} mangas de ${kit.gramosPorManga} g por kit`,
        });
      }

      // ── Bizcocho — pastel personalizado ──────────────────────────────────
      if (opciones.bizcochoId) {
        const biz = byId(bizcochos, opciones.bizcochoId);
        if (biz)
          secciones.push({
            titulo: `Bizcocho: ${biz.nombre}`,
            ingredientes: ingRowsFromJoin(biz.ingredientes ?? [], scale),
            procedimiento: biz.elaboracion ?? null,
          });
      }

      // ── Coberturas (varias) — cada una puede llevar su propio factor extra
      //    encima del factor de volumen/piezas ya aplicado en `scale` ────────
      for (const sel of opciones.coberturas ?? []) {
        const cob = byId(coberturas, sel.coberturaId);
        const sab = byId(sabores, sel.saborCoberturaId);
        const factorCob = sel.factor ?? 1;
        if (cob)
          secciones.push({
            titulo: `Cobertura: ${cob.nombre}`,
            ingredientes: ingRowsFromJoin(cob.ingredientes ?? [], scale * factorCob),
            procedimiento: cob.elaboracion ?? null,
            nota: [sab ? `Sabor: ${sab.nombre}` : null, factorCob !== 1 ? `Factor ×${factorCob}` : null]
              .filter(Boolean)
              .join(" · ") || null,
          });
      }

      // ── Rellenos (varios) — mismo factor extra por ítem ──────────────────
      for (const sel of opciones.rellenos ?? []) {
        const rel = byId(coberturas, sel.rellenoId);
        const sab = byId(sabores, sel.saborRellenoId);
        const factorRel = sel.factor ?? 1;
        if (rel)
          secciones.push({
            titulo: `Relleno: ${rel.nombre}`,
            ingredientes: ingRowsFromJoin(rel.ingredientes ?? [], scale * factorRel),
            procedimiento: rel.elaboracion ?? null,
            nota: [sab ? `Sabor: ${sab.nombre}` : null, factorRel !== 1 ? `Factor ×${factorRel}` : null]
              .filter(Boolean)
              .join(" · ") || null,
          });
      }

      // ── Jarabe ────────────────────────────────────────────────────────────
      if (opciones.jarabeId) {
        const jar = byId(jarabes, opciones.jarabeId);
        const sab = byId(saboresJarabe, opciones.saborJarabeId);
        const esHumedo = opciones.humedadJarabe === "humedo";
        // Húmedo: todas las cantidades del jarabe ×2.2 sobre el scale ya aplicado
        const scaleJarabe = esHumedo ? scale * 2.2 : scale;
        const etiquetaHumedad = esHumedo ? "Húmedo (×2.2)" : "Semi húmedo";
        if (jar)
          secciones.push({
            titulo: `Jarabe: ${jar.nombre}`,
            ingredientes: ingRowsFromJoin(jar.ingredientes ?? [], scaleJarabe),
            procedimiento: jar.elaboracion ?? null,
            nota: [sab ? `Sabor: ${sab.nombre}` : null, etiquetaHumedad]
              .filter(Boolean)
              .join(" · "),
          });
      }

      // ── Toppings (escalan igual que las demás opciones — la cantidad base es
      //    la del catálogo, o la ajustada manualmente si la trae la orden,
      //    pero en ambos casos escala por `scale` igual que siempre) ───────
      const toppingSels: { ingredienteId: string; cantidad?: number | null }[] =
        opciones.toppings ?? [];
      const toppingIns: IngredienteComanda[] = toppingSels
        .filter((t) => t.ingredienteId && t.ingredienteId !== "ninguno")
        .flatMap((sel) => {
          const tc = ((toppingCants as any[]) ?? []).find(
            (t: any) => t.ingrediente_id === sel.ingredienteId,
          );
          if (!tc) return [];
          const cantidadBase = sel.cantidad ?? Number(tc.cantidad);
          return [
            {
              nombre: tc.ingrediente?.nombre ?? sel.ingredienteId,
              cantidad: r2(cantidadBase * scale),
              unidad: tc.unidad ?? tc.ingrediente?.unidad_base ?? "gr",
            },
          ];
        });
      if (toppingIns.length > 0)
        secciones.push({ titulo: "Toppings", ingredientes: toppingIns });

      // ── Licor (escala igual) ──────────────────────────────────────────────
      if (opciones.licorId && opciones.licorId !== "ninguno") {
        const lc = ((licorCants as any[]) ?? []).find(
          (l: any) => l.ingrediente_id === opciones.licorId,
        );
        if (lc)
          secciones.push({
            titulo: "Licor",
            ingredientes: [
              {
                nombre: lc.ingrediente?.nombre ?? opciones.licorId,
                cantidad: r2(Number(lc.cantidad) * scale),
                unidad: "ml",
              },
            ],
          });
      }

      // ── Empaques (NO escalan — son unidades físicas × qty de piezas) ─────
      const empaqueIds: string[] = opciones.empaqueIds ?? [];
      const empIns: IngredienteComanda[] = empaqueIds
        .filter((e) => e && e !== "ninguno")
        .flatMap((eid) => {
          const emp = byId(empaques, eid);
          return emp
            ? [{ nombre: emp.nombre, cantidad: qty, unidad: "pieza" }]
            : [];
        });
      if (empIns.length > 0)
        secciones.push({ titulo: "Empaques", ingredientes: empIns });

      // ── Ornamentos (no escalan por volumen — piezas fijas × qty) ──────────
      const ornIns: IngredienteComanda[] = (opciones.ornamentos ?? []).flatMap(
        (sel: { ornamentoId: string; cantidad: number }) => {
          const orn = byId(ornamentos, sel.ornamentoId);
          return orn
            ? [{ nombre: orn.nombre, cantidad: sel.cantidad * qty, unidad: "pieza" }]
            : [];
        },
      );
      if (ornIns.length > 0)
        secciones.push({ titulo: "Ornamentos", ingredientes: ornIns });

      comandaItems.push({
        nombre: item.nombre,
        cantidad: qty,
        diametroCm,
        tamano:
          producto && !producto.permiteMedidaPersonalizada
            ? (factores?.tamanoFijo?.nombre ?? null)
            : null,
        factorVolumen: r4(factorBase),
        factorOpciones: r4(factorOpciones),
        secciones: secciones.filter((s) => s.ingredientes.length > 0),
      });
    }

    return NextResponse.json({
      ordenId: orden.id,
      numero: Number(orden.numero),
      clienteNombre: (orden.clientes as any)?.nombre ?? null,
      fechaEntrega: orden.fecha_entrega ?? null,
      horaEntrega: orden.hora_entrega ? String(orden.hora_entrega).slice(0, 5) : null,
      createdAt: orden.created_at,
      notas: orden.notas ?? null,
      fotosReferencia: Array.isArray(orden.fotos_referencia) ? orden.fotos_referencia : [],
      items: comandaItems,
      esPrueba: orden.status === "test",
      fechaRealizacion: orden.fecha_realizacion ?? null,
    } satisfies ComandaData);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
