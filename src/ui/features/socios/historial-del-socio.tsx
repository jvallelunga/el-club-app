import type { FichaHistorial, GrupoJugadorEnFicha } from "@/dominio/historial-socio";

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

function Grupos({ grupos }: { grupos: readonly GrupoJugadorEnFicha[] }) {
  if (grupos.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no jugó en una división.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {grupos.map((grupo) => (
        <li key={grupo.divisionAnioId} className="flex flex-col gap-1">
          <p className="text-sm font-medium">{grupo.titulo}</p>
          <ul className="flex flex-col gap-1">
            {grupo.eventos.map((linea) => (
              <li key={linea.id} className="text-sm">
                {linea.texto}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Asistencia:{" "}
            <span className="inline-block max-w-full break-words">{grupo.asistencia}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Historial del socio en la ficha: jugador, su asistencia por división-año, y staff. */
export function HistorialDelSocio({
  ficha,
  gruposJugador,
}: {
  ficha?: FichaHistorial;
  /** Si viene, reemplaza la lista plana de jugador por división-año, con su asistencia. */
  gruposJugador?: readonly GrupoJugadorEnFicha[];
}) {
  return (
    <section
      aria-label="Historial del socio"
      className="flex flex-col gap-3 border-t border-border pt-4"
    >
      <h2 className="text-sm font-medium">Historial</h2>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-xs font-medium text-muted-foreground">Como jugador</h3>
        {gruposJugador ? (
          <Grupos grupos={gruposJugador} />
        ) : (ficha?.jugador.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no jugó en una división.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {ficha?.jugador.map((linea) => (
              <li key={linea.id} className="text-sm">
                {linea.texto}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Lista
        titulo="Como staff"
        lineas={ficha?.staff ?? []}
        vacio="Todavía no tuvo un puesto."
      />
    </section>
  );
}
