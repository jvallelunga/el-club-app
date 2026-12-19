import type { CuerpoPlanValidado } from "@/dominio/plan-del-dia";
import { VistaPlanDelDia } from "@/ui/features/planes/vista-plan-del-dia";

export function VistaRutina({
  jugadores,
  cuerpo,
  contenidos,
}: {
  jugadores: readonly { nombre: string; divisionNombre: string }[];
  cuerpo: CuerpoPlanValidado;
  contenidos?: Readonly<Record<string, string>>;
}) {
  return (
    <div className="flex w-full flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg uppercase">Jugadores</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {jugadores.map((jugador) => (
            <li key={`${jugador.nombre}-${jugador.divisionNombre}`}>
              {jugador.nombre}
              <span className="text-muted-foreground"> · {jugador.divisionNombre}</span>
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
