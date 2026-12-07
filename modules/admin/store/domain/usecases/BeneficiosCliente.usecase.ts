// src/modules/admin/store/domain/usecases/BeneficiosCliente.usecase.ts

import type { BeneficiosClienteRepository } from "../repositories/BeneficiosCliente.repository";

/** Lista los beneficios de cada cliente: primero los que tienen más puntos. */
export class GetBeneficiosClientesUseCase {
  constructor(private repo: BeneficiosClienteRepository) {}
  async execute() {
    const lista = await this.repo.resumen();
    return lista.sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre, "es"));
  }
}
