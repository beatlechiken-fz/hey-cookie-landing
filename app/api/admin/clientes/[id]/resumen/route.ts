// GET /api/admin/clientes/[id]/resumen — puntos, compras, gasto y cupones del cliente (encabezado de su ficha).

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAdminSession } from "@/core/helpers/auth";
import { BeneficiosClienteRepositoryImpl } from "@/modules/admin/store/data/repositories/BeneficiosCliente.repository.impl";
import { GetResumenClienteUseCase } from "@/modules/admin/store/domain/usecases/BeneficiosCliente.usecase";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  if (!(await getAdminSession()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const { id } = await params;
    const resumen = await new GetResumenClienteUseCase(new BeneficiosClienteRepositoryImpl()).execute(id);
    return NextResponse.json(resumen);
  } catch (e) {
    const msg = (e as Error).message;
    return NextResponse.json({ error: msg }, { status: msg.includes("no encontrado") ? 404 : 500 });
  }
}
