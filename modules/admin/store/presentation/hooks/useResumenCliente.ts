"use client";
// src/modules/admin/store/presentation/hooks/useResumenCliente.ts

import { useCallback, useEffect, useState } from "react";
import type { ResumenBeneficiosCliente } from "../../domain/entities/BeneficiosCliente.entity";

/** Puntos, compras, gasto y cupones de un cliente (encabezado de su ficha). */
export function useResumenCliente(clienteId: string) {
  const [resumen, setResumen] = useState<ResumenBeneficiosCliente | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/clientes/${clienteId}/resumen`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al cargar el resumen");
      setResumen(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [clienteId]);

  useEffect(() => {
    load();
  }, [load]);

  return { resumen, isLoading, error, reload: load };
}
