import type { CuerpoPlanValidado } from "@/dominio/plan-del-dia";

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
    <article className="flex w-full flex-col gap-4">
      {encabezado ? (
        <p className="text-sm text-muted-foreground">{encabezado}</p>
      ) : null}
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg uppercase">{etiquetaObjetivos}</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {cuerpo.objetivos.map((objetivo) => (
            <li key={objetivo}>{objetivo}</li>
          ))}
        </ol>
      </section>
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[48rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="px-2 py-2 font-medium">Bloque</th>
              <th className="px-2 py-2 font-medium">Minutos</th>
              <th className="px-2 py-2 font-medium">Intensidad</th>
              <th className="px-2 py-2 font-medium">Objetivo</th>
              <th className="px-2 py-2 font-medium">Actividad</th>
              <th className="px-2 py-2 font-medium">Puntos a tener en cuenta</th>
            </tr>
          </thead>
          <tbody>
            {cuerpo.filas.map((fila, i) => (
              <tr key={`${fila.bloque}-${i}`} className="border-b border-border align-top">
                <td className="px-2 py-2">{fila.bloque}</td>
                <td className="px-2 py-2">{fila.minutos}</td>
                <td className="px-2 py-2">{fila.intensidad}</td>
                <td className="px-2 py-2">{fila.objetivo}</td>
                <td className="px-2 py-2">
                  {fila.actividad}
                  {fila.contenidoId && contenidos?.[fila.contenidoId] ? (
                    <span className="mt-1 block text-muted-foreground">
                      Contenido: {contenidos[fila.contenidoId]}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2">{fila.puntos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}
