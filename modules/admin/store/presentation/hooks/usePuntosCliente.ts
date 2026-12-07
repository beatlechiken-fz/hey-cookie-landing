"use client";
// src/modules/admin/store/presentation/hooks/usePuntosCliente.ts

import { useCallback, useEffect, useState } from "react";
import type { EstadoCashback } from "../../domain/entities/Cashback.entity";

/** Puntos (saldo de cashback) y movimientos de un cliente, para su ficha en el admin. */
export function usePuntosCliente(clienteId: string) {
  const [estado, setEstado] = useState<EstadoCashback | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/clientes/${clienteId}/puntos`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al cargar los puntos");
      setEstado(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [clienteId]);

  useEffect(() => {
    load();
  }, [load]);

  return { estado, isLoading, error };
}
