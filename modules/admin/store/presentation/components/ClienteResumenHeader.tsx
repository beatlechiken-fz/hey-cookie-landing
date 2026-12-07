"use client";
// src/modules/admin/store/presentation/components/ClienteResumenHeader.tsx
//
// Encabezado de la ficha del cliente: quién es, cómo contactarlo y un resumen
// de su relación con Hey Cookie (puntos, compras, gasto, cupones).

import type { Cliente } from "../../domain/entities/Cliente.entity";
import { useResumenCliente } from "../hooks/useResumenCliente";

const dinero = (n: number) =>
  n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 });

const numero = (n: number) =>
  n.toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const fecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

/** "YYYY-MM-DD" sin desfase de zona horaria. */
const cumpleanos = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
};

function Dato({ etiqueta, valor, nota, destacado }: { etiqueta: string; valor: string; nota?: string; destacado?: boolean }) {
  return (
    <div className="rounded-xl border border-hc-line bg-white px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-hc-muted">{etiqueta}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${destacado ? "text-green-700" : "text-hc-ink"}`}>{valor}</p>
      {nota && <p className="text-[11px] text-hc-soft mt-0.5">{nota}</p>}
    </div>
  );
}

export function ClienteResumenHeader({ cliente }: { cliente: Cliente }) {
  const { resumen, isLoading, error } = useResumenCliente(cliente.id);
  const cargando = isLoading && !resumen;
  const disponibles = resumen?.cupones.filter((c) => c.estado === "disponible").length ?? 0;

  const contacto = [cliente.telefono, cliente.email].filter(Boolean) as string[];

  return (
    <section className="rounded-2xl border border-hc-line bg-hc-hover/40 p-5 flex flex-col gap-4">
      <div className="flex items-start gap-4">
        <div
          aria-hidden
          className="w-12 h-12 rounded-full bg-hc-rose/10 text-hc-rose flex items-center justify-center text-lg font-bold shrink-0"
        >
          {cliente.nombre.trim().charAt(0).toUpperCase() || "?"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-hc-ink truncate">{cliente.nombre}</h1>
            {!cliente.activo && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-gray-50 text-gray-500 border-gray-200">
                Inactivo
              </span>
            )}
          </div>
          <p className="text-sm text-hc-muted break-words">
            {contacto.length > 0 ? contacto.join(" · ") : "Sin teléfono ni email"}
          </p>
          <p className="text-[12px] text-hc-soft mt-0.5">
            Cliente desde {fecha(cliente.createdAt)}
            {cliente.fechaNacimiento && ` · Cumpleaños: ${cumpleanos(cliente.fechaNacimiento)}`}
            {cliente.direccion && ` · ${cliente.direccion}`}
          </p>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Dato
            etiqueta="Puntos"
            valor={cargando ? "…" : numero(Math.max(0, resumen?.puntos ?? 0))}
            nota="1 punto = $1"
            destacado
          />
          <Dato etiqueta="Compras" valor={cargando ? "…" : String(resumen?.compras ?? 0)} nota="pagadas o entregadas" />
          <Dato etiqueta="Total gastado" valor={cargando ? "…" : dinero(resumen?.totalGastado ?? 0)} />
          <Dato
            etiqueta="Cupones"
            valor={cargando ? "…" : String(disponibles)}
            nota={resumen && resumen.cupones.length > disponibles ? `disponibles de ${resumen.cupones.length}` : "disponibles"}
          />
          <Dato
            etiqueta="Última compra"
            valor={cargando ? "…" : resumen?.ultimaCompra ? fecha(resumen.ultimaCompra) : "—"}
          />
        </div>
      )}
    </section>
  );
}
