// src/app/[locale]/admin/dashboard/store/beneficios/page.tsx

import {
  BeneficiosView,
  type Tab,
} from "@/modules/admin/store/presentation/components/BeneficiosView";

export const metadata = { title: "Beneficios — Panel Admin" };

const TABS: Tab[] = ["automaticos", "cupones", "clientes"];

interface Props {
  searchParams: Promise<{ tab?: string }>;
}

export default async function BeneficiosPage({ searchParams }: Props) {
  const { tab } = await searchParams;
  return <BeneficiosView tabInicial={TABS.find((t) => t === tab)} />;
}
