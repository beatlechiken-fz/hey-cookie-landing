// src/modules/admin/store/data/repositories/BeneficiosCliente.repository.impl.ts

import type { BeneficiosClienteRepository } from "../../domain/repositories/BeneficiosCliente.repository";
import { BeneficiosClienteSupabaseDatasource } from "../datasources/BeneficiosClienteSupabase.datasource";

export class BeneficiosClienteRepositoryImpl implements BeneficiosClienteRepository {
  private ds = new BeneficiosClienteSupabaseDatasource();

  resumen() {
    return this.ds.resumen();
  }

  async resumenDeCliente(clienteId: string) {
    const [r] = await this.ds.resumen(clienteId);
    return r ?? null;
  }
}
