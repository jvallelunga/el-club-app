import Link from "next/link";
import type { RutinaRatosLibresEnLista } from "@/dominio/rutina-ratos-libres";
import type { RutinaPorPosicionEnLista } from "@/dominio/rutina-por-posicion-de-juego";

export function ListaRutinas({
  slug,
  rutinasGrupo,
  rutinasPosicion,
  puedeGestionar,
}: {
  slug: string;
  rutinasGrupo: readonly RutinaRatosLibresEnLista[];
  rutinasPosicion: readonly RutinaPorPosicionEnLista[];
  puedeGestionar: boolean;
}) {
  const vacia = rutinasGrupo.length === 0 && rutinasPosicion.length === 0;
  return (
    <div className="flex w-full flex-col gap-4">
      {puedeGestionar ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/c/${slug}/rutinas/nueva`}
            className="inline-flex h-9 w-fit items-center rounded-md bg-primary px-3 text-sm text-primary-foreground"
          >
            Armar rutina de un grupo
          </Link>
          <Link
            href={`/c/${slug}/rutinas/nueva-por-posicion`}
            className="inline-flex h-9 w-fit items-center rounded-md border border-border px-3 text-sm"
          >
            Armar rutina por posición de juego
          </Link>
        </div>
      ) : null}
      {vacia ? (
        <p className="text-sm text-muted-foreground">Todavía no hay rutinas para ratos libres.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rutinasPosicion.map((rutina) => (
            <li key={rutina.id} className="rounded-md border border-border bg-card px-4 py-3">
              <Link href={`/c/${slug}/rutinas/${rutina.id}`} className="font-medium hover:underline">
                {rutina.posiciones.join(" · ")}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {rutina.divisiones.join(" · ")}
                {" · "}
                {rutina.objetivos.join(" · ")}
              </p>
            </li>
          ))}
          {rutinasGrupo.map((rutina) => (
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
