import type { CuerpoPlanValidado } from "@/dominio/plan-del-dia";
import { VistaPlanDelDia } from "@/ui/features/planes/vista-plan-del-dia";

export function VistaRutinaPorPosicion({
  posiciones,
  divisiones,
  jugadores,
  cuerpo,
  contenidos,
}: {
  posiciones: readonly string[];
  divisiones: readonly string[];
  jugadores: readonly {
    nombre: string;
    divisionNombre: string;
    posicionesQueCorresponden: readonly string[];
  }[];
  cuerpo: CuerpoPlanValidado;
  contenidos?: Readonly<Record<string, string>>;
}) {
  return (
    <div className="flex w-full flex-col gap-6">
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg uppercase">Posiciones de juego</h2>
        <div className="flex flex-col gap-1">
          <p className="text-sm">{posiciones.join(" · ")}</p>
          <p className="text-sm text-muted-foreground">{divisiones.join(" · ")}</p>
        </div>
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg uppercase">Jugadores</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {jugadores.map((jugador) => (
            <li key={`${jugador.nombre}-${jugador.divisionNombre}`}>
              {jugador.nombre}
              <span className="text-muted-foreground"> · {jugador.divisionNombre}</span>
              {jugador.posicionesQueCorresponden.length > 0 ? (
                <span className="text-muted-foreground">
                  {" "}
                  · {jugador.posicionesQueCorresponden.join(", ")}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <VistaPlanDelDia
        cuerpo={cuerpo}
        contenidos={contenidos}
        etiquetaObjetivos="Objetivos"
      />
    </div>
  );
}
