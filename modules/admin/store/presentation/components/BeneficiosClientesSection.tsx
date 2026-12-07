"use client";
// src/modules/admin/store/presentation/components/BeneficiosClientesSection.tsx
//
// Pestaña "Clientes" de Beneficios: cuántos puntos (saldo de cashback,
// 1 punto = $1) y qué cupones tiene cada cliente. Clic en un cliente abre su ficha.

import { useRouter } from "@/i18n/navigation";
import { useBeneficiosClientes } from "../hooks/useBeneficiosClientes";
import type {
  CuponDeCliente,
  EstadoCuponCliente,
  ResumenBeneficiosCliente,
} from "../../domain/entities/BeneficiosCliente.entity";

const ESTILO_ESTADO: Record<EstadoCuponCliente, string> = {
  disponible: "bg-green-50 text-green-700 border-green-200",
  usado: "bg-blue-50 text-blue-600 border-blue-200",
  programado: "bg-blue-50 text-blue-600 border-blue-200",
  agotado: "bg-amber-50 text-amber-700 border-amber-200",
  expirado: "bg-red-50 text-red-600 border-red-200",
  inactivo: "bg-gray-50 text-gray-500 border-gray-200",
};

const ETIQUETA_ESTADO: Record<EstadoCuponCliente, string> = {
  disponible: "Disponible",
  usado: "Usado",
  programado: "Programado",
  agotado: "Agotado",
  expirado: "Expirado",
  inactivo: "Inactivo",
};

const formatoPuntos = (n: number) =>
  n.toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

function descuento(c: CuponDeCliente) {
  return c.tipoDescuento === "porcentaje" ? `${c.valor}%` : `$${formatoPuntos(c.valor)}`;
}

function CuponChip({ cupon }: { cupon: CuponDeCliente }) {
  return (
    <span
      title={[cupon.descripcion, ETIQUETA_ESTADO[cupon.estado]].filter(Boolean).join(" · ")}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${ESTILO_ESTADO[cupon.estado]}`}
    >
      <span className="font-mono">{cupon.codigo}</span>
      <span className="opacity-70">{descuento(cupon)}</span>
      {cupon.estado !== "disponible" && <span className="opacity-70">· {ETIQUETA_ESTADO[cupon.estado]}</span>}
    </span>
  );
}

function Cupones({ cupones }: { cupones: CuponDeCliente[] }) {
  if (cupones.length === 0) return <span className="text-hc-soft">—</span>;
  // Primero los que todavía puede usar.
  const ordenados = [...cupones].sort(
    (a, b) => Number(b.estado === "disponible") - Number(a.estado === "disponible"),
  );
  return (
    <div className="flex flex-wrap gap-1.5">
      {ordenados.map((c) => (
        <CuponChip key={c.id} cupon={c} />
      ))}
    </div>
  );
}

function Puntos({ valor }: { valor: number }) {
  return (
    <span
      className={`inline-flex min-w-[36px] justify-center rounded-full px-2.5 py-0.5 text-[13px] font-bold tabular-nums ${
        valor > 0 ? "bg-green-50 text-green-700" : "bg-hc-sunken text-hc-soft"
      }`}
    >
      {formatoPuntos(valor)}
    </span>
  );
}

export function BeneficiosClientesSection() {
  const router = useRouter();
  const { clientes, total, isLoading, error, search, setSearch, reload } = useBeneficiosClientes();

  const abrir = (c: ResumenBeneficiosCliente) => router.push(`/admin/dashboard/store/clientes/${c.clienteId}?tab=beneficios&desde=beneficios`);
  const totalPuntos = clientes.reduce((s, c) => s + c.puntos, 0);
  const disponibles = clientes.reduce(
    (s, c) => s + c.cupones.filter((x) => x.estado === "disponible").length,
    0,
  );

  return (
    <div className="flex flex-col gap-4">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar cliente por nombre, teléfono o email…"
        className="w-full px-4 py-2.5 rounded-xl border border-hc-line-strong bg-white text-sm text-hc-ink focus:outline-none focus:border-hc-rose focus:ring-4 focus:ring-hc-rose/10 placeholder:text-hc-soft"
      />

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-hc-muted">
          {isLoading
            ? "Cargando…"
            : `${clientes.length} de ${total} clientes · ${formatoPuntos(totalPuntos)} puntos · ${disponibles} cupones disponibles`}
        </p>
        <button
          onClick={reload}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-lg border border-hc-line-strong text-hc-muted text-[13px] font-semibold hover:bg-hc-hover disabled:opacity-50 transition"
        >
          Actualizar
        </button>
      </div>

      <p className="text-[12px] text-hc-soft -mt-2">
        Los puntos son el saldo de cashback del club (3% de cada compra pagada): 1 punto = $1 de descuento.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {/* Escritorio: tabla */}
      <div className="hidden md:block rounded-2xl border border-hc-line overflow-hidden bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-hc-hover border-b border-hc-line">
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-hc-muted uppercase tracking-wider">Cliente</th>
              <th className="px-4 py-3 text-center text-[11px] font-semibold text-hc-muted uppercase tracking-wider">Puntos</th>
              <th className="px-4 py-3 text-center text-[11px] font-semibold text-hc-muted uppercase tracking-wider">Compras</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-hc-muted uppercase tracking-wider">Cupones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hc-line">
            {!isLoading && clientes.length === 0 && (
              <tr>
                <td colSpan={4} className="py-12 text-center text-hc-soft text-sm">
                  {search ? "Ningún cliente coincide con la búsqueda." : "Aún no hay clientes."}
                </td>
              </tr>
            )}
            {clientes.map((c) => (
              <tr key={c.clienteId} onClick={() => abrir(c)} className="hover:bg-hc-hover/60 transition cursor-pointer">
                <td className="px-4 py-3">
                  <p className="font-medium text-hc-ink">{c.nombre}</p>
                  <p className="text-[12px] text-hc-soft">{c.telefono ?? c.email ?? "Sin contacto"}</p>
                </td>
                <td className="px-4 py-3 text-center"><Puntos valor={c.puntos} /></td>
                <td className="px-4 py-3 text-center tabular-nums text-hc-muted">{c.compras}</td>
                <td className="px-4 py-3"><Cupones cupones={c.cupones} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil: tarjetas */}
      <div className="md:hidden flex flex-col gap-3">
        {!isLoading && clientes.length === 0 && (
          <p className="py-8 text-center text-hc-soft text-sm">
            {search ? "Ningún cliente coincide con la búsqueda." : "Aún no hay clientes."}
          </p>
        )}
        {clientes.map((c) => (
          <button
            key={c.clienteId}
            onClick={() => abrir(c)}
            className="text-left rounded-2xl border border-hc-line bg-white shadow-sm p-4 flex flex-col gap-2"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-hc-ink">{c.nombre}</p>
                <p className="text-[12px] text-hc-soft">
                  {c.telefono ?? c.email ?? "Sin contacto"} · {c.compras} compra{c.compras !== 1 ? "s" : ""}
                </p>
              </div>
              <div className="flex flex-col items-end">
                <Puntos valor={c.puntos} />
                <span className="text-[11px] text-hc-soft mt-0.5">puntos</span>
              </div>
            </div>
            <Cupones cupones={c.cupones} />
          </button>
        ))}
      </div>
    </div>
  );
}
