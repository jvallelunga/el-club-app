import type { FichaHistorial } from "@/dominio/historial-socio";

function Lista({
  titulo,
  lineas,
  vacio,
}: {
  titulo: string;
  lineas: { id: string; texto: string }[];
  vacio: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-medium text-muted-foreground">{titulo}</h3>
      {lineas.length === 0 ? (
        <p className="text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {lineas.map((linea) => (
            <li key={linea.id} className="text-sm">
              {linea.texto}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Historial del socio en la ficha: jugador y staff, con fecha. */
export function HistorialDelSocio({ ficha }: { ficha?: FichaHistorial }) {
  return (
    <section
      aria-label="Historial del socio"
      className="flex flex-col gap-3 border-t border-border pt-4"
    >
      <h2 className="text-sm font-medium">Historial</h2>
      <Lista
        titulo="Como jugador"
        lineas={ficha?.jugador ?? []}
        vacio="Todavía no jugó en una división."
      />
      <Lista
        titulo="Como staff"
        lineas={ficha?.staff ?? []}
        vacio="Todavía no tuvo un puesto."
      />
    </section>
  );
}
