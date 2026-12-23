"use client";

import { useEffect } from "react";
import type { Producto } from "../../domain/entities/Producto.entity";
import { promoDePartida } from "../../domain/usecases/PrecioPublico.usecase";
import { useCartStore } from "./useCartStore";

/**
 * Al abrir el carrito pone al día la promo de cada producto del catálogo. El
 * carrito se guarda en el navegador, así que puede traer productos agregados
 * antes de que existiera la promo (o con una que ya cambió).
 */
export function usePromosCarrito(open: boolean) {
  const ids = useCartStore((s) =>
    [...new Set(s.items.map((i) => i.productoId).filter(Boolean))].sort().join(","),
  );
  const setPromos = useCartStore((s) => s.setPromos);

  useEffect(() => {
    if (!open || !ids) return;
    let vigente = true;
    Promise.all(
      ids.split(",").map(async (id): Promise<Producto | null> => {
        try {
          const res = await fetch(`/api/public/productos/${id}`);
          return res.ok ? await res.json() : null;
        } catch {
          return null; // sin conexión: se queda la promo que ya traía
        }
      }),
    ).then((productos) => {
      if (!vigente) return;
      const porId = new Map(productos.flatMap((p) => (p ? [[p.id, p] as const] : [])));
      setPromos((item) => {
        const producto = porId.get(item.productoId ?? "");
        return producto ? promoDePartida(producto, item) : undefined;
      });
    });
    return () => {
      vigente = false;
    };
  }, [open, ids, setPromos]);
}
