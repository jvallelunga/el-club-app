import Link from "next/link";
import type { PestanaDeSeccion } from "@/dominio/secciones-del-club";

/**
 * Pestañas de una sección del menú (Entrenamiento, Club) o del detalle de una
 * cosa (un club, un deporte, un torneo). Cada una tiene su URL, así que son
 * links: se puede compartir y «atrás» vuelve a la anterior.
 */
export function PestanasDeSeccion<Clave extends string>({
  etiqueta,
  pestanas,
  activa,
}: {
  /** Nombre de la sección, para el lector de pantalla. */
  etiqueta: string;
  pestanas: readonly PestanaDeSeccion<Clave>[];
  activa: Clave;
}) {
  return (
    <nav aria-label={`Pestañas de ${etiqueta}`} className="flex flex-wrap gap-2">
      {pestanas.map((pestana) => {
        const actual = pestana.clave === activa;
        return (
          <Link
            key={pestana.clave}
            href={pestana.href}
            aria-current={actual ? "page" : undefined}
            className={
              actual
                ? "rounded-md border border-foreground bg-foreground px-3 py-1.5 text-sm font-medium text-background"
                : "rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:border-foreground/40 hover:text-foreground"
            }
          >
            {pestana.etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}
