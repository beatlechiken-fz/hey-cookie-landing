"use client";
// src/modules/admin/store/presentation/components/ClientePuntosSection.tsx
//
// Puntos del cliente en su ficha (pestaña Beneficios): saldo de cashback
// (1 punto = $1) y el historial de movimientos que lo forman.

import { useState } from "react";
import { usePuntosCliente } from "../hooks/usePuntosCliente";
import { CASHBACK_PORCENTAJE, ETIQUETA_MOVIMIENTO } from "../../domain/entities/Cashback.entity";

const MOSTRAR = 5;

const formatoPuntos = (n: number) =>
  n.toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

export function ClientePuntosSection({ clienteId }: { clienteId: string }) {
  const { estado, isLoading, error } = usePuntosCliente(clienteId);
  const [verTodos, setVerTodos] = useState(false);

  const movimientos = estado?.movimientos ?? [];
  const visibles = verTodos ? movimientos : movimientos.slice(0, MOSTRAR);

  return (
    <div className="rounded-2xl border border-hc-line bg-white shadow-sm p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-hc-soft">Puntos</h2>
          <p className="text-[12px] text-hc-muted">
            Cashback del club: {Math.round(CASHBACK_PORCENTAJE * 100)}% de cada compra pagada. 1 punto = $1 de descuento.
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-3xl font-bold tabular-nums text-green-700">
            {isLoading ? "…" : formatoPuntos(Math.max(0, estado?.saldo ?? 0))}
          </p>
          <p className="text-[11px] text-hc-soft">puntos disponibles</p>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {!isLoading && !error && movimientos.length === 0 && (
        <p className="text-sm text-hc-soft">Aún no tiene movimientos de puntos.</p>
      )}

      {movimientos.length > 0 && (
        <ul className="flex flex-col divide-y divide-hc-line border-t border-hc-line">
          {visibles.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block text-sm text-hc-ink truncate">
                  {m.tipo === "ajuste" && m.descripcion ? m.descripcion : ETIQUETA_MOVIMIENTO[m.tipo]}
                  {m.ordenNumero != null && ` · Orden #${m.ordenNumero}`}
                </span>
                <span className="block text-[11px] text-hc-soft">{fecha(m.createdAt)}</span>
              </span>
              <span
                className={`text-sm font-semibold tabular-nums ${m.monto >= 0 ? "text-green-700" : "text-red-600"}`}
              >
                {m.monto >= 0 ? "+" : "−"}
                {formatoPuntos(Math.abs(m.monto))}
              </span>
            </li>
          ))}
        </ul>
      )}

      {movimientos.length > MOSTRAR && (
        <button
          type="button"
          onClick={() => setVerTodos((v) => !v)}
          className="self-start text-[12px] font-semibold text-hc-rose hover:underline"
        >
          {verTodos ? "Ver menos" : `Ver los ${movimientos.length} movimientos`}
        </button>
      )}
    </div>
  );
}
