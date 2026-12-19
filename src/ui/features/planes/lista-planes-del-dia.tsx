import Link from "next/link";
import type { PlanDelDiaEnLista } from "@/dominio/plan-del-dia";

export function ListaPlanesDelDia({
  slug,
  planes,
  puedeGestionar,
}: {
  slug: string;
  planes: readonly PlanDelDiaEnLista[];
  puedeGestionar: boolean;
}) {
  return (
    <div className="flex w-full flex-col gap-4">
      {puedeGestionar ? (
        <Link
          href={`/c/${slug}/planes/nuevo`}
          className="inline-flex h-9 w-fit items-center rounded-md bg-primary px-3 text-sm text-primary-foreground"
        >
          Armar plan
        </Link>
      ) : null}
      {planes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay planes del día.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {planes.map((plan) => (
            <li key={plan.id} className="rounded-md border border-border bg-card px-4 py-3">
              <Link href={`/c/${slug}/planes/${plan.id}`} className="font-medium hover:underline">
                {plan.fecha} · {plan.divisiones.map((d) => d.nombre).join(" · ")}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {plan.objetivos.join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
