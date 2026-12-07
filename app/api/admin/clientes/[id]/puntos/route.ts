// GET /api/admin/clientes/[id]/puntos — saldo de puntos (cashback) del cliente y sus movimientos.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAdminSession } from "@/core/helpers/auth";
import { CashbackRepositoryImpl } from "@/modules/admin/store/data/repositories/Cashback.repository.impl";
import { GetCashbackClienteUseCase } from "@/modules/admin/store/domain/usecases/Cashback.usecase";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  if (!(await getAdminSession()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const { id } = await params;
    const estado = await new GetCashbackClienteUseCase(new CashbackRepositoryImpl()).execute(id);
    return NextResponse.json(estado);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
