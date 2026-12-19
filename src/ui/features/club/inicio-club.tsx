import Link from "next/link";
import {
  ahoraDelClub,
  textoCuandoSesion,
  type ResumenInicioClub,
  type SesionParaInicio,
} from "@/dominio/inicio-club";
import { EncabezadoPanel, Etiqueta, NumeroAcento } from "@/ui/compartidos/estetica";

export function InicioClub({
  slug,
  etiqueta,
  resumen,
  accesos,
}: {
  slug: string;
  etiqueta: string;
  resumen: ResumenInicioClub;
  accesos?: { href: string; etiqueta: string }[];
}) {
  const hoy = ahoraDelClub().fecha;
  const metricas = [
    resumen.jugadores === null
      ? null
      : { valor: resumen.jugadores, etiqueta: "Jugadores" },
    resumen.lesionados === null
      ? null
      : { valor: resumen.lesionados, etiqueta: "Lesionados" },
    resumen.sesionesDeLaSemana === null
      ? null
      : { valor: resumen.sesionesDeLaSemana, etiqueta: "Sesiones" },
  ].filter((item) => item !== null);

  return (
    <div className="flex w-full flex-col gap-6">
      <EncabezadoPanel etiqueta={etiqueta} titulo="Inicio" />

      {metricas.length > 0 ? (
        <div
          className={
            metricas.length === 1
              ? "grid grid-cols-1 gap-3"
              : metricas.length === 2
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
                : "grid grid-cols-1 gap-3 sm:grid-cols-3"
          }
        >
          {metricas.map((metrica) => (
            <NumeroAcento
              key={metrica.etiqueta}
              valor={metrica.valor}
              etiqueta={metrica.etiqueta}
            />
          ))}
        </div>
      ) : null}

      {resumen.sesionesDeLaSemana !== null ? (
        <ProximasSesiones slug={slug} hoy={hoy} sesiones={resumen.proximas} />
      ) : null}

      {accesos && accesos.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {accesos.map((acceso) => (
            <Link
              key={acceso.href}
              href={acceso.href}
              className="rounded-md border border-border bg-card px-4 py-4 text-sm font-medium tracking-wide uppercase hover:bg-muted"
            >
              {acceso.etiqueta}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProximasSesiones({
  slug,
  hoy,
  sesiones,
}: {
  slug: string;
  hoy: string;
  sesiones: SesionParaInicio[];
}) {
  return (
    <section className="rounded-md border border-border">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <Etiqueta>Próximas sesiones</Etiqueta>
        <span className="rounded-md bg-secundario px-2 py-0.5 text-xs font-medium tracking-wide text-foreground uppercase">
          Semana
        </span>
      </div>
      {sesiones.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">
          No hay sesiones esta semana.
        </p>
      ) : (
        <ul>
          {sesiones.map((sesion) => (
            <li key={sesion.id} className="border-b border-border last:border-b-0">
              <Link
                href={`/c/${slug}/deportes/${sesion.deporteId}/divisiones/${sesion.divisionId}/sesiones/${sesion.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted"
              >
                <div>
                  <p className="text-sm font-medium">{sesion.divisionNombre} · Entrenamiento</p>
                  <p className="text-xs text-muted-foreground">{sesion.lugar}</p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {textoCuandoSesion(sesion.fecha, sesion.horaInicio, hoy)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
