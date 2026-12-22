"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { JugadorDelDeporteEnAnio } from "@/dominio/jugadores";
import { textoCantidadJugadores, type ClaveIconoDeporte } from "@/dominio/deportes";
import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";
import type { ResultadoSimple } from "@/dominio/resultado";
import { coincideBusqueda } from "@/dominio/busqueda";
import {
  BarraDeLista,
  FiltroDeLista,
  GrillaDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { IconoDeporte } from "./icono-deporte";
import { PosicionesDeLaPersona } from "./posiciones-de-la-persona";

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
  posicionesPorPersona = {},
  catalogoPosiciones = [],
  puedeEditarPosiciones = {},
  sumarPosicion,
  quitarPosicion,
}: {
  nombreDeporte: string;
  icono: ClaveIconoDeporte;
  anio: number;
  anios: number[];
  /** Ruta de jugadores; el selector agrega `?anio=`. */
  baseRuta: string;
  jugadores: JugadorDelDeporteEnAnio[];
  posicionesPorPersona?: Record<string, PosicionDeJuego[]>;
  catalogoPosiciones?: PosicionDeJuego[];
  puedeEditarPosiciones?: Record<string, boolean>;
  sumarPosicion?: (personaId: string, posicionId: string) => Promise<ResultadoSimple>;
  quitarPosicion?: (personaId: string, posicionId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const visibles = jugadores.filter((jugador) =>
    coincideBusqueda(busqueda, [jugador.nombre, ...jugador.divisiones]),
  );

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
          <IconoDeporte clave={icono} className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{nombreDeporte}</p>
          <p className="text-sm text-muted-foreground">
            {textoCantidadJugadores(jugadores.length)} en {anio}
          </p>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Quienes están en algún plantel de este deporte en el año elegido. Entran y salen
        desde la división-año.
      </p>

      <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre o división">
        <FiltroDeLista
          etiqueta="Año"
          valor={String(anio)}
          onCambiar={(valor) => {
            const elegido = Number(valor);
            if (elegido !== anio) router.push(`${baseRuta}?anio=${elegido}`);
          }}
        >
          {anios.map((opcion) => (
            <option key={opcion} value={String(opcion)}>
              {opcion}
            </option>
          ))}
        </FiltroDeLista>
      </BarraDeLista>

      {visibles.length === 0 ? (
        <VacioDeLista>
          {jugadores.length === 0
            ? `Nadie está en un plantel de este deporte en ${anio}.`
            : "Ningún jugador coincide con la búsqueda."}
        </VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((jugador) => (
            <TarjetaDeLista key={jugador.personaId} titulo={jugador.nombre}>
              <p className="text-xs text-muted-foreground">
                {textoSexo(jugador.sexo)} · {jugador.edad} años en {anio}
              </p>
              <p className="text-xs text-muted-foreground">{jugador.divisiones.join(" · ")}</p>
              <PosicionesDeLaPersona
                posiciones={posicionesPorPersona[jugador.personaId] ?? []}
                catalogo={catalogoPosiciones}
                puedeEditar={puedeEditarPosiciones[jugador.personaId] === true}
                sumar={(posicionId) =>
                  sumarPosicion
                    ? sumarPosicion(jugador.personaId, posicionId)
                    : Promise.resolve({ ok: false, error: "No se puede editar." })
                }
                quitar={(posicionId) =>
                  quitarPosicion
                    ? quitarPosicion(jugador.personaId, posicionId)
                    : Promise.resolve({ ok: false, error: "No se puede editar." })
                }
              />
            </TarjetaDeLista>
          ))}
        </GrillaDeLista>
      )}
    </div>
  );
}
