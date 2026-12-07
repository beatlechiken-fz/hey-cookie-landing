"use client";
// src/modules/admin/store/presentation/components/BeneficiosView.tsx
//
// Sección "Beneficios": cupones manuales (como antes), beneficios
// automáticos (cumpleaños y los que se agreguen) y los puntos/cupones de
// cada cliente. Todo beneficio se entrega siempre como un cupón.

import { PanelTabs } from "@/core/components/panel-shell/PanelTabs";
import { useState } from "react";
import { CuponesView } from "./CuponesView";
import { BeneficiosAutomaticosSection } from "./BeneficiosAutomaticosSection";
import { BeneficiosClientesSection } from "./BeneficiosClientesSection";

export type Tab = "cupones" | "automaticos" | "clientes";

const TABS: { key: Tab; label: string }[] = [
  { key: "automaticos", label: "Beneficios automáticos" },
  { key: "cupones", label: "Cupones" },
  { key: "clientes", label: "Puntos por cliente" },
];

export function BeneficiosView({ tabInicial = "automaticos" }: { tabInicial?: Tab }) {
  const [tab, setTab] = useState<Tab>(tabInicial);

  return (
    <div className="flex flex-col gap-5">
      <PanelTabs
        label="Secciones de beneficios"
        tabs={TABS.map((t) => ({ value: t.key, label: t.label }))}
        value={tab}
        onChange={setTab}
      />

      {tab === "automaticos" && <BeneficiosAutomaticosSection />}
      {tab === "cupones" && <CuponesView />}
      {tab === "clientes" && <BeneficiosClientesSection />}
    </div>
  );
}
