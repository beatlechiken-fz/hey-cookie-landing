"use client";
// src/modules/admin/store/presentation/hooks/useKitGalletasConfig.ts
//
// Junta el recetario del kit (masa, royal y ajustes, de la BD) con el catálogo
// de "Armado personalizado" (toppings y empaques).

import { useState, useEffect, useMemo, useCallback } from "react";
import type { PersonalizadoCatalogo } from "../../domain/entities/Personalizado.entity";
import type { KitGalletasRecetario } from "@/modules/admin/raws/domain/entities/KitGalletasRecetario.entity";
import {
  KIT_GALLETAS_CONFIG_VACIA,
  clampGalletas,
  type KitGalletasConfiguracion,
} from "../../domain/entities/KitGalletas.entity";
import { calcularCostoKitGalletas } from "../../domain/usecases/CalcularCostoKitGalletas.usecase";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? "Error al cargar catálogo");
  }
  return res.json();
}

export function useKitGalletasConfigurador() {
  const [catalogo, setCatalogo] = useState<PersonalizadoCatalogo | null>(null);
  const [recetario, setRecetario] = useState<KitGalletasRecetario | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfigState] = useState<KitGalletasConfiguracion>({
    ...KIT_GALLETAS_CONFIG_VACIA,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [cat, rec] = await Promise.all([
          getJson<PersonalizadoCatalogo>("/api/admin/personalizado-config"),
          getJson<KitGalletasRecetario>("/api/admin/kit-galletas"),
        ]);
        if (active) {
          setCatalogo(cat);
          setRecetario(rec);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Error al cargar catálogo");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  /** Carga una config guardada (editar); se ajusta al mínimo al calcular. */
  const setConfig = useCallback(
    (c: KitGalletasConfiguracion) => setConfigState({ ...KIT_GALLETAS_CONFIG_VACIA, ...c }),
    [],
  );

  const update = <K extends keyof KitGalletasConfiguracion>(
    key: K,
    value: KitGalletasConfiguracion[K],
  ) => setConfigState((c) => ({ ...c, [key]: value }));

  const setGalletas = (n: number) =>
    setConfigState((c) => ({ ...c, galletas: recetario ? clampGalletas(n, recetario.ajustes) : n }));

  const reset = () => setConfigState({ ...KIT_GALLETAS_CONFIG_VACIA });

  const costo = useMemo(
    () => (catalogo && recetario ? calcularCostoKitGalletas(config, recetario, catalogo) : null),
    [config, catalogo, recetario],
  );

  return { catalogo, recetario, loading, error, config, setConfig, update, setGalletas, reset, costo };
}
