import type { CuerpoPlanValidado, FilaPlanValidada } from "@/dominio/plan-del-dia";

function FilaPlanEnCelular({
  fila,
  contenidos,
}: {
  fila: FilaPlanValidada;
  contenidos?: Readonly<Record<string, string>>;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-lg uppercase">{fila.bloque}</p>
        <p className="text-sm text-muted-foreground">
          {fila.minutos} min · {fila.intensidad}
        </p>
      </div>
      <p className="text-sm">
        <span className="text-muted-foreground">Objetivo · </span>
        {fila.objetivo}
      </p>
      <p className="text-sm">
        <span className="text-muted-foreground">Actividad · </span>
        {fila.actividad}
        {fila.contenidoId && contenidos?.[fila.contenidoId] ? (
          <span className="mt-1 block text-muted-foreground">
            Contenido: {contenidos[fila.contenidoId]}
          </span>
        ) : null}
      </p>
      {fila.puntos ? (
        <p className="text-sm">
          <span className="text-muted-foreground">Puntos a tener en cuenta · </span>
          {fila.puntos}
        </p>
      ) : null}
    </li>
  );
}

export function VistaPlanDelDia({
  fecha,
  divisiones,
  cuerpo,
  contenidos,
  detalle,
  etiquetaObjetivos = "Objetivos del día",
}: {
  fecha?: string;
  divisiones?: readonly string[];
  cuerpo: CuerpoPlanValidado;
  contenidos?: Readonly<Record<string, string>>;
  detalle?: string;
  etiquetaObjetivos?: string;
}) {
  const encabezado =
    detalle ??
    [fecha, ...(divisiones ?? [])].filter(Boolean).join(" · ");
  return (
    <article className="flex w-full flex-col gap-6">
      {encabezado ? (
        <p className="text-sm text-muted-foreground">{encabezado}</p>
      ) : null}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg uppercase">{etiquetaObjetivos}</h2>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
          {cuerpo.objetivos.map((objetivo) => (
            <li key={objetivo}>{objetivo}</li>
          ))}
        </ol>
      </section>
      <ul className="flex flex-col gap-3 md:hidden">
        {cuerpo.filas.map((fila, i) => (
          <FilaPlanEnCelular
            key={`${fila.bloque}-${i}`}
            fila={fila}
            contenidos={contenidos}
          />
        ))}
      </ul>
      <div className="hidden w-full overflow-x-auto rounded-md border border-border md:block">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Bloque</th>
              <th className="px-3 py-2 font-medium">Minutos</th>
              <th className="px-3 py-2 font-medium">Intensidad</th>
              <th className="px-3 py-2 font-medium">Objetivo</th>
              <th className="px-3 py-2 font-medium">Actividad</th>
              <th className="px-3 py-2 font-medium">Puntos a tener en cuenta</th>
            </tr>
          </thead>
          <tbody>
            {cuerpo.filas.map((fila, i) => (
              <tr key={`${fila.bloque}-${i}`} className="border-t border-border align-top">
                <td className="px-3 py-2">{fila.bloque}</td>
                <td className="px-3 py-2">{fila.minutos}</td>
                <td className="px-3 py-2">{fila.intensidad}</td>
                <td className="px-3 py-2">{fila.objetivo}</td>
                <td className="px-3 py-2">
                  {fila.actividad}
                  {fila.contenidoId && contenidos?.[fila.contenidoId] ? (
                    <span className="mt-1 block text-muted-foreground">
                      Contenido: {contenidos[fila.contenidoId]}
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-2">{fila.puntos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}
