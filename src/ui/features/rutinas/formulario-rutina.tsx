"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ContenidoParaPlan, FilaPlanInput } from "@/dominio/plan-del-dia";
import type { ResultadoConId } from "@/dominio/resultado";
import type { JugadorParaArmarRutina } from "@/dominio/rutina-ratos-libres";
import { Casilla } from "@/ui/compartidos/casilla";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import { Input } from "@/ui/nativos/input";
import { CuerpoPlanCampos, filaVacia } from "@/ui/features/planes/cuerpo-plan-campos";

function claveJugador(jugador: JugadorParaArmarRutina): string {
  return `${jugador.personaId}:${jugador.divisionAnioId}`;
}

export function FormularioRutina({
  slug,
  jugadores,
  contenidos,
  guardar,
}: {
  slug: string;
  jugadores: readonly JugadorParaArmarRutina[];
  contenidos: readonly ContenidoParaPlan[];
  guardar: (formData: FormData) => Promise<ResultadoConId>;
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [objetivos, setObjetivos] = useState<string[]>([""]);
  const [filas, setFilas] = useState<FilaPlanInput[]>([filaVacia()]);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const personasElegidas = useMemo(() => {
    const ids = new Set<string>();
    for (const clave of elegidos) ids.add(clave.split(":")[0] ?? "");
    return ids;
  }, [elegidos]);

  const elegidosDetalle = useMemo(() => {
    const porClave = new Map(jugadores.map((jugador) => [claveJugador(jugador), jugador]));
    return elegidos.flatMap((clave) => {
      const jugador = porClave.get(clave);
      return jugador ? [jugador] : [];
    });
  }, [elegidos, jugadores]);

  const grupos = useMemo(() => {
    const filtro = busqueda.trim().toLowerCase();
    const mapa = new Map<string, JugadorParaArmarRutina[]>();
    for (const jugador of jugadores) {
      if (filtro && !jugador.nombre.toLowerCase().includes(filtro)) continue;
      const lista = mapa.get(jugador.divisionNombre) ?? [];
      lista.push(jugador);
      mapa.set(jugador.divisionNombre, lista);
    }
    return [...mapa.entries()];
  }, [jugadores, busqueda]);

  function toggleJugador(jugador: JugadorParaArmarRutina) {
    const clave = claveJugador(jugador);
    setElegidos((actual) => {
      if (actual.includes(clave)) return actual.filter((item) => item !== clave);
      const sinMismaPersona = actual.filter(
        (item) => item.split(":")[0] !== jugador.personaId,
      );
      return [...sinMismaPersona, clave];
    });
  }

  function enviar(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const resultado = await guardar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      router.push(`/c/${slug}/entrenamiento/rutinas/${resultado.id}`);
      router.refresh();
    });
  }

  return (
    <form id="formulario-rutina" action={enviar} className="flex w-full flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Jugadores</legend>
        <p className="text-sm text-muted-foreground">
          Elegí el grupo en este momento, incluso un solo jugador. Pueden ser de
          varias divisiones. El grupo no se guarda para reutilizarlo.
        </p>
        {elegidos.map((clave) => (
          <input key={clave} type="hidden" name="jugador" value={clave} />
        ))}
        {elegidosDetalle.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
            <p className="text-sm font-medium">En el grupo</p>
            <ul className="flex flex-col gap-1">
              {elegidosDetalle.map((jugador) => {
                const clave = claveJugador(jugador);
                return (
                  <li key={clave}>
                    <label className="flex items-center gap-2 text-sm">
                      <Casilla
                        checked
                        onChange={() => toggleJugador(jugador)}
                      />
                      {jugador.nombre}
                      <span className="text-muted-foreground">{jugador.divisionNombre}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        <Input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre"
          aria-label="Buscar jugador"
        />
        {grupos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {busqueda.trim()
              ? "Ningún jugador coincide con la búsqueda."
              : "No hay jugadores en el plantel del año en curso de las divisiones que podés gestionar."}
          </p>
        ) : (
          grupos.map(([division, lista]) => (
            <div key={division} className="flex flex-col gap-2 rounded-md border border-border px-3 py-2">
              <p className="text-sm font-medium">{division}</p>
              <ul className="flex flex-col gap-1">
                {lista.map((jugador) => {
                  const clave = claveJugador(jugador);
                  const marcado = elegidos.includes(clave);
                  const otraDivision =
                    !marcado && personasElegidas.has(jugador.personaId);
                  return (
                    <li key={clave}>
                      <label className="flex items-center gap-2 text-sm">
                        <Casilla
                          checked={marcado}
                          disabled={otraDivision}
                          onChange={() => toggleJugador(jugador)}
                        />
                        {jugador.nombre}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </fieldset>

      <CuerpoPlanCampos
        objetivos={objetivos}
        filas={filas}
        contenidos={contenidos}
        onObjetivos={setObjetivos}
        onFilas={setFilas}
        etiquetaObjetivos="Objetivos"
      />

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <BotoneraDeFormulario
        formId="formulario-rutina"
        cancelarHref={`/c/${slug}/entrenamiento/rutinas`}
        etiqueta="Guardar rutina"
        pendiente={pendiente}
      />
    </form>
  );
}
