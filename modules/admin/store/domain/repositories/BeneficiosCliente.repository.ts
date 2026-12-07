// src/modules/admin/store/domain/repositories/BeneficiosCliente.repository.ts

import type { ResumenBeneficiosCliente } from "../entities/BeneficiosCliente.entity";

export interface BeneficiosClienteRepository {
  /** Puntos, compras y cupones de cada cliente activo. */
  resumen(): Promise<ResumenBeneficiosCliente[]>;
  /** El mismo resumen para un solo cliente; null si no existe. */
  resumenDeCliente(clienteId: string): Promise<ResumenBeneficiosCliente | null>;
}
