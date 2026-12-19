"use client";

import { useRouter } from "next/navigation";
import type { JugadorDelDeporteEnAnio } from "@/dominio/jugadores";
import { textoCantidadJugadores, type ClaveIconoDeporte } from "@/dominio/deportes";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { Label } from "@/ui/nativos/label";
import { IconoDeporte } from "./icono-deporte";

function textoSexo(sexo: "M" | "F"): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

/**
 * Jugadores de un deporte en el año elegido: la unión de los planteles de sus
 * división-año. No se anota ni se saca desde acá (#125).
 */
export function JugadoresDelDeporte({
  nombreDeporte,
  icono,
  anio,
  anios,
  baseRuta,
  jugadores,
}: {
  nombreDeporte: string;
  icono: ClaveIconoDeporte;
  anio: number;
  anios: number[];
  /** Ruta de jugadores; el selector agrega `?anio=`. */
  baseRuta: string;
  jugadores: JugadorDelDeporteEnAnio[];
}) {
  const router = useRouter();

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            <IconoDeporte clave={icono} className="size-5" />
          </span>
          <div className="min-w-0">
            <EncabezadoPanel etiqueta="Jugadores" titulo={nombreDeporte} />
            <p className="mt-2 text-sm text-muted-foreground">
              {textoCantidadJugadores(jugadores.length)} en {anio}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="anio-jugadores">Año</Label>
          <select
            id="anio-jugadores"
            value={String(anio)}
            onChange={(evento) => {
              const elegido = Number(evento.target.value);
              if (elegido !== anio) router.push(`${baseRuta}?anio=${elegido}`);
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {anios.map((opcion) => (
              <option key={opcion} value={String(opcion)}>
                {opcion}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Quienes están en algún plantel de este deporte en el año elegido. Entran y salen
        desde la división-año.
      </p>

      {jugadores.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          Nadie está en un plantel de este deporte en {anio}.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {jugadores.map((jugador) => (
            <li key={jugador.personaId} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{jugador.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  {textoSexo(jugador.sexo)} · {jugador.edad} años en {anio}
                </p>
                <p className="text-xs text-muted-foreground">{jugador.divisiones.join(" · ")}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
