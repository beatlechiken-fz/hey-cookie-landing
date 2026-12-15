// src/app/api/admin/kit-galletas/route.ts
// GET — recetario del kit de galletas (masa, royal y ajustes) con costos actuales.
// PUT — guarda recetario y ajustes.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAdminSession } from "@/core/helpers/auth";
import { KitGalletasRecetarioRepositoryImpl } from "@/modules/admin/raws/data/repositories/KitGalletasRecetario.repository.impl";
import {
  GetKitGalletasRecetarioUseCase,
  UpdateKitGalletasRecetarioUseCase,
} from "@/modules/admin/raws/domain/usecases/KitGalletasRecetario.usecase";

const mensaje = (e: unknown) => (e instanceof Error ? e.message : "Error inesperado");

export async function GET() {
  if (!(await getAdminSession()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const recetario = await new GetKitGalletasRecetarioUseCase(
      new KitGalletasRecetarioRepositoryImpl(),
    ).execute();
    return NextResponse.json(recetario);
  } catch (e) {
    return NextResponse.json({ error: mensaje(e) }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!(await getAdminSession()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const recetario = await new UpdateKitGalletasRecetarioUseCase(
      new KitGalletasRecetarioRepositoryImpl(),
    ).execute(await req.json());
    return NextResponse.json(recetario);
  } catch (e) {
    return NextResponse.json({ error: mensaje(e) }, { status: 400 });
  }
}
