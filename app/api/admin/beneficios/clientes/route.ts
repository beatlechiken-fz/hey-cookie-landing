// GET /api/admin/beneficios/clientes — puntos (cashback), compras y cupones de cada cliente.

import { NextResponse } from "next/server";
import { getAdminSession } from "@/core/helpers/auth";
import { BeneficiosClienteRepositoryImpl } from "@/modules/admin/store/data/repositories/BeneficiosCliente.repository.impl";
import { GetBeneficiosClientesUseCase } from "@/modules/admin/store/domain/usecases/BeneficiosCliente.usecase";

export async function GET() {
  if (!(await getAdminSession()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const clientes = await new GetBeneficiosClientesUseCase(new BeneficiosClienteRepositoryImpl()).execute();
    return NextResponse.json(clientes);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
