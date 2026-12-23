import { BeneficioSupabaseDatasource } from "@/modules/admin/store/data/datasources/Beneficio.datasource";
import type { BeneficioCumpleanosConfig } from "@/modules/admin/store/domain/entities/Beneficio.entity";

const RESPALDO = 20;

/** Porcentaje de cumpleaños para clientes, el mismo que genera el cupón automático. */
export async function descuentoCumpleClientes(): Promise<number> {
  try {
    const b = await new BeneficioSupabaseDatasource().findByTipo("cumpleanos");
    return (b?.config as BeneficioCumpleanosConfig | undefined)?.descuentoPorcentaje || RESPALDO;
  } catch {
    return RESPALDO;
  }
}
