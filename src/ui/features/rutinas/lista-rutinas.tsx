import Link from "next/link";
import type { RutinaRatosLibresEnLista } from "@/dominio/rutina-ratos-libres";

export function ListaRutinas({
  slug,
  rutinas,
  puedeGestionar,
}: {
  slug: string;
  rutinas: readonly RutinaRatosLibresEnLista[];
  puedeGestionar: boolean;
}) {
  return (
    <div className="flex w-full flex-col gap-4">
      {puedeGestionar ? (
        <Link
          href={`/c/${slug}/rutinas/nueva`}
          className="inline-flex h-9 w-fit items-center rounded-md bg-primary px-3 text-sm text-primary-foreground"
        >
          Armar rutina
        </Link>
      ) : null}
      {rutinas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay rutinas para ratos libres.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rutinas.map((rutina) => (
            <li key={rutina.id} className="rounded-md border border-border bg-card px-4 py-3">
              <Link href={`/c/${slug}/rutinas/${rutina.id}`} className="font-medium hover:underline">
                {rutina.jugadores.map((j) => j.nombre).join(" · ")}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {rutina.jugadores.map((j) => j.divisionNombre).filter((n, i, a) => a.indexOf(n) === i).join(" · ")}
                {" · "}
                {rutina.objetivos.join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
