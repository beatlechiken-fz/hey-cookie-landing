// src/app/[locale]/admin/dashboard/store/clientes/[id]/page.tsx

import {
  ClienteDetailView,
  type Pestana,
} from "@/modules/admin/store/presentation/components/ClienteDetailView";

export const metadata = { title: "Detalle de cliente — Panel Admin" };

const PESTANAS: Pestana[] = ["ordenes", "beneficios", "datos"];

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; desde?: string }>;
}

export default async function ClienteDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { tab, desde } = await searchParams;
  const pestanaInicial = PESTANAS.find((p) => p === tab);
  return (
    <ClienteDetailView
      clienteId={id}
      pestanaInicial={pestanaInicial}
      desde={desde === "beneficios" ? "beneficios" : undefined}
    />
  );
}
