"use client";
// src/modules/admin/store/presentation/hooks/useBeneficiosClientes.ts

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ResumenBeneficiosCliente } from "../../domain/entities/BeneficiosCliente.entity";

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function useBeneficiosClientes() {
  const [clientes, setClientes] = useState<ResumenBeneficiosCliente[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/beneficios/clientes");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al cargar los beneficios de los clientes");
      setClientes(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtrados = useMemo(() => {
    const q = normalizar(search.trim());
    if (!q) return clientes;
    return clientes.filter((c) =>
      [c.nombre, c.telefono ?? "", c.email ?? ""].some((v) => normalizar(v).includes(q)),
    );
  }, [clientes, search]);

  return { clientes: filtrados, total: clientes.length, isLoading, error, search, setSearch, reload: load };
}
