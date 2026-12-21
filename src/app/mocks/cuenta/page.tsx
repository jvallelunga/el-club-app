import { Suspense } from "react";
import { notFound } from "next/navigation";
import { puedeVerCatalogoDesignSystem } from "@/dominio/design-system";
import { hayConfiguracionSupabase } from "@/datos/env-supabase";
import { sesionDelPedido } from "@/datos/consultas/sesion";
import { MocksCuenta } from "@/ui/features/mocks-cuenta/mocks-cuenta";

export const dynamic = "force-dynamic";

function esProduccion(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.NODE_ENV === "production";
}

export default async function PaginaMocksCuenta() {
  const sesion = hayConfiguracionSupabase() ? await sesionDelPedido() : null;
  if (
    !puedeVerCatalogoDesignSystem({
      esProduccion: esProduccion(),
      esSuperAdmin: Boolean(sesion?.esSuperAdmin),
    })
  ) {
    notFound();
  }

  return (
    <Suspense>
      <MocksCuenta />
    </Suspense>
  );
}
