"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  KitGalletasRecetario,
  UpdateKitGalletasDTO,
} from "../../domain/entities/KitGalletasRecetario.entity";

export function useKitGalletasRecetario() {
  const [recetario, setRecetario] = useState<KitGalletasRecetario | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/kit-galletas");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo cargar el recetario");
      setRecetario(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar el recetario");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const guardar = async (dto: UpdateKitGalletasDTO) => {
    const res = await fetch("/api/admin/kit-galletas", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dto),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "No se pudo guardar");
    setRecetario(data);
    return data as KitGalletasRecetario;
  };

  return { recetario, loading, error, guardar, recargar: cargar };
}
