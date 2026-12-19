import { notFound } from "next/navigation";
import { puedeVerCatalogoDesignSystem } from "@/dominio/design-system";
import { parametrosMockDesdeQuery } from "@/dominio/mocks-redeseno";
import { hayConfiguracionSupabase } from "@/datos/env-supabase";
import { sesionDelPedido } from "@/datos/consultas/sesion";
import { MocksRedeseno } from "@/ui/features/mocks-redeseno/mocks-redeseno";

export const dynamic = "force-dynamic";

function esProduccion(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.NODE_ENV === "production";
}

export default async function PaginaMocksRedeseno({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sesion = hayConfiguracionSupabase() ? await sesionDelPedido() : null;
  if (
    !puedeVerCatalogoDesignSystem({
      esProduccion: esProduccion(),
      esSuperAdmin: Boolean(sesion?.esSuperAdmin),
    })
  ) {
    notFound();
  }

  const query = await searchParams;
  return <MocksRedeseno inicial={parametrosMockDesdeQuery(query)} />;
}
