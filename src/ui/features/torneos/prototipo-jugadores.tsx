"use client";

/**
 * Tres variantes de jugadores del partido, en `?variant=`, sobre una ruta
 * de prototipo. Los cambios no se guardan.
 *
 * A: la lista de jugadores vive en la ficha del partido.
 * B: el DT arma el equipo en dos columnas, disponibles y elegidos.
 * C: el día del torneo muestra los partidos del club y el choque de jugadores.
 */

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  cumpleCondicion,
  describirCondicion,
  type Condicion,
} from "@/dominio/condicion";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";

const VARIANTES = ["A", "B", "C"] as const;
type Variante = (typeof VARIANTES)[number];

const NOMBRE_VARIANTE: Record<Variante, string> = {
  A: "Lista en la ficha",
  B: "Armar el equipo",
  C: "Día del torneo",
};

export type EquipoPrototipo = {
  id: string;
  nombre: string;
  divisionAnioId: string;
  divisionNombre: string;
  dePrueba: boolean;
};

export type PartidoPrototipo = {
  id: string;
  fecha: string;
  hora: string;
  localId: string;
  visitanteId: string;
  localNombre: string;
  visitanteNombre: string;
  dePrueba: boolean;
};

export type JugadorPrototipo = {
  personaId: string;
  nombre: string;
  apellido: string;
  nacimiento: string;
  sexo: "M" | "F";
  divisionAnioIds: string[];
  divisionNombres: string[];
  conflictoPorDivision: Record<string, boolean>;
  cumpleTorneo: boolean;
};

export type DatosPrototipoJugadores = {
  torneoNombre: string;
  anio: number;
  condicion: Condicion;
  equipos: EquipoPrototipo[];
  partidos: PartidoPrototipo[];
  jugadores: JugadorPrototipo[];
  idsDelClub: string[];
};

type Rol = "dt" | "otro";

type Planteles = Record<string, string[]>;

function clave(partidoId: string, equipoId: string) {
  return `${partidoId}:${equipoId}`;
}

function nombreDe(jugador: JugadorPrototipo) {
  return `${jugador.apellido}, ${jugador.nombre}`;
}

function edadEnElAnio(nacimiento: string, anio: number) {
  return anio - Number(nacimiento.slice(0, 4));
}

export function PrototipoJugadores({ datos }: { datos: DatosPrototipoJugadores }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const crudo = searchParams.get("variant");
  const variante: Variante = VARIANTES.includes(crudo as Variante)
    ? (crudo as Variante)
    : "A";
  const [rol, setRol] = useState<Rol>("dt");
  const [condicionCambiada, setCondicionCambiada] = useState(false);
  const [elegido, setElegido] = useState(datos.partidos[0]?.id ?? "");
  const [planteles, setPlanteles] = useState<Planteles>({});

  const condicionActiva: Condicion = condicionCambiada
    ? condicionMasEstricta(datos)
    : datos.condicion;

  const actual = datos.partidos.find((item) => item.id === elegido) ?? datos.partidos[0] ?? null;

  function irA(siguiente: Variante) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", siguiente);
    router.replace(`${pathname}?${params.toString()}`);
  }

  useEffect(() => {
    function onKey(evento: KeyboardEvent) {
      const destino = evento.target;
      if (
        destino instanceof HTMLElement &&
        (destino.tagName === "INPUT" ||
          destino.tagName === "TEXTAREA" ||
          destino.tagName === "SELECT" ||
          destino.isContentEditable)
      ) {
        return;
      }
      if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
      const i = VARIANTES.indexOf(variante);
      const delta = evento.key === "ArrowRight" ? 1 : -1;
      irA(VARIANTES[(i + delta + VARIANTES.length) % VARIANTES.length]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function alternar(partido: PartidoPrototipo, equipoId: string, personaId: string) {
    if (rol !== "dt") return;
    const id = clave(partido.id, equipoId);
    setPlanteles((actuales) => {
      const lista = actuales[id] ?? [];
      if (lista.includes(personaId)) {
        return { ...actuales, [id]: lista.filter((item) => item !== personaId) };
      }
      return { ...actuales, [id]: [...lista, personaId] };
    });
  }

  const acciones = {
    datos,
    rol,
    condicionActiva,
    condicionCambiada,
    planteles,
    partidoElegido: elegido,
    actual,
    setElegido,
    alternar,
  };

  return (
    <div className="flex w-full flex-col gap-6 pb-24">
      <p className="text-sm text-muted-foreground">
        Prototipo de los jugadores del partido de {datos.torneoNombre}. Los cambios
        no se guardan. Condición del torneo: {describirCondicion(datos.condicion)}.
        {datos.equipos.some((equipo) => equipo.dePrueba)
          ? " Hay un segundo equipo y un partido el mismo día, de prueba, para ver que un jugador no puede estar en dos equipos."
          : null}
      </p>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["dt", "Ver como DT"],
            ["otro", "Ver como otra persona"],
          ] as const
        ).map(([valor, texto]) => (
          <Button
            key={valor}
            type="button"
            variant={rol === valor ? "default" : "outline"}
            onClick={() => setRol(valor)}
          >
            {texto}
          </Button>
        ))}
        <Button
          type="button"
          variant={condicionCambiada ? "default" : "outline"}
          onClick={() => setCondicionCambiada((valor) => !valor)}
        >
          {condicionCambiada
            ? "Volver a la condición del torneo"
            : "Simular condición más estricta"}
        </Button>
      </div>

      {condicionCambiada ? (
        <p className="text-sm">
          Condición simulada: {describirCondicion(condicionActiva)}. Quien ya
          estaba elegido y deja de cumplirla queda marcado y no se saca solo.
        </p>
      ) : null}

      {variante === "A" ? (
        <VarianteA {...acciones} />
      ) : variante === "B" ? (
        <VarianteB {...acciones} />
      ) : (
        <VarianteC {...acciones} />
      )}

      <EstadoPlanteles datos={datos} planteles={planteles} condicion={condicionActiva} />

      <nav className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-background px-2 py-1 shadow-md">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            const i = VARIANTES.indexOf(variante);
            irA(VARIANTES[(i + VARIANTES.length - 1) % VARIANTES.length]);
          }}
        >
          ←
        </Button>
        <span className="min-w-44 text-center text-sm">
          {variante} · {NOMBRE_VARIANTE[variante]}
        </span>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            const i = VARIANTES.indexOf(variante);
            irA(VARIANTES[(i + 1) % VARIANTES.length]);
          }}
        >
          →
        </Button>
      </nav>
    </div>
  );
}

function condicionMasEstricta(datos: DatosPrototipoJugadores): Condicion {
  const edades = datos.jugadores
    .filter((jugador) => jugador.cumpleTorneo)
    .map((jugador) => edadEnElAnio(jugador.nacimiento, datos.anio));
  const tope = edades.length > 0 ? Math.max(...edades) - 1 : datos.anio;
  return {
    conector: "Y",
    items: [
      ...datos.condicion.items,
      { campo: "edad", hasta: Math.max(tope, 0) },
    ],
  };
}

type Acciones = {
  datos: DatosPrototipoJugadores;
  rol: Rol;
  condicionActiva: Condicion;
  condicionCambiada: boolean;
  planteles: Planteles;
  partidoElegido: string;
  actual: PartidoPrototipo | null;
  setElegido: (id: string) => void;
  alternar: (partido: PartidoPrototipo, equipoId: string, personaId: string) => void;
};

function equipoDelClub(datos: DatosPrototipoJugadores, partido: PartidoPrototipo) {
  return datos.equipos.find(
    (equipo) => equipo.id === partido.localId || equipo.id === partido.visitanteId,
  );
}

function cumpleAhora(
  jugador: JugadorPrototipo,
  condicion: Condicion,
  anio: number,
) {
  return cumpleCondicion(
    condicion,
    { sexo: jugador.sexo, fechaNacimiento: jugador.nacimiento },
    anio,
  );
}

function ocupadoEseDia(
  datos: DatosPrototipoJugadores,
  planteles: Planteles,
  partido: PartidoPrototipo,
  equipoId: string,
  personaId: string,
) {
  for (const otro of datos.partidos) {
    if (otro.fecha !== partido.fecha || otro.id === partido.id) continue;
    const equipo = equipoDelClub(datos, otro);
    if (!equipo) continue;
    const lista = planteles[clave(otro.id, equipo.id)] ?? [];
    if (lista.includes(personaId)) return equipo.nombre;
  }
  const mismoPartidoOtro = datos.equipos.find(
    (equipo) =>
      equipo.id !== equipoId &&
      (planteles[clave(partido.id, equipo.id)] ?? []).includes(personaId),
  );
  return mismoPartidoOtro?.nombre ?? null;
}

function candidatos(
  datos: DatosPrototipoJugadores,
  equipo: EquipoPrototipo,
  condicion: Condicion,
  elegidos: readonly string[],
) {
  const deLaDivision = datos.jugadores.filter((jugador) =>
    jugador.divisionAnioIds.includes(equipo.divisionAnioId),
  );
  const idsDivision = new Set(deLaDivision.map((jugador) => jugador.personaId));
  const delDeporte = datos.jugadores.filter(
    (jugador) =>
      !idsDivision.has(jugador.personaId) &&
      (cumpleAhora(jugador, condicion, datos.anio) || elegidos.includes(jugador.personaId)),
  );
  return { deLaDivision, delDeporte };
}

function motivoBloqueo(params: {
  datos: DatosPrototipoJugadores;
  planteles: Planteles;
  partido: PartidoPrototipo;
  equipo: EquipoPrototipo;
  jugador: JugadorPrototipo;
  condicion: Condicion;
  elegido: boolean;
  rol: Rol;
}) {
  if (params.rol !== "dt") return "Solo el DT elige";
  const cumple = cumpleAhora(params.jugador, params.condicion, params.datos.anio);
  if (!cumple && !params.elegido) return "No cumple la condición";
  if (!cumple && params.elegido) return null;
  const ocupado = ocupadoEseDia(
    params.datos,
    params.planteles,
    params.partido,
    params.equipo.id,
    params.jugador.personaId,
  );
  if (ocupado && !params.elegido) return `Ya está en ${ocupado}`;
  return null;
}

function Marcas({
  jugador,
  equipo,
  cumple,
  elegido,
}: {
  jugador: JugadorPrototipo;
  equipo: EquipoPrototipo;
  cumple: boolean;
  elegido: boolean;
}) {
  const enConflicto = jugador.divisionAnioIds.some(
    (id) => jugador.conflictoPorDivision[id],
  );
  return (
    <span className="flex flex-wrap gap-1">
      {enConflicto ? <Badge variant="outline">En conflicto</Badge> : null}
      {!cumple && elegido ? <Badge variant="destructive">Ya no cumple</Badge> : null}
      {!jugador.divisionAnioIds.includes(equipo.divisionAnioId) ? (
        <Badge variant="secondary">{jugador.divisionNombres.join(", ")}</Badge>
      ) : null}
    </span>
  );
}

function VarianteA(acciones: Acciones) {
  const { datos, actual, setElegido } = acciones;
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,18rem)_1fr]">
      <ListaPartidos
        partidos={datos.partidos}
        elegido={acciones.actual?.id ?? ""}
        onElegir={setElegido}
      />
      {actual ? <FichaConLista partido={actual} {...acciones} /> : null}
    </div>
  );
}

function FichaConLista({
  partido,
  ...acciones
}: Acciones & { partido: PartidoPrototipo }) {
  const equipo = equipoDelClub(acciones.datos, partido);
  return (
    <div className="flex flex-col gap-4 rounded-md border border-border p-4">
      <EncabezadoPartido partido={partido} />
      {!equipo ? (
        <p className="text-sm text-muted-foreground">
          Este partido no lleva plantel: el club no juega.
        </p>
      ) : (
        <ListaParaElegir partido={partido} equipo={equipo} {...acciones} />
      )}
    </div>
  );
}

function VarianteB(acciones: Acciones) {
  const { datos, actual, setElegido } = acciones;
  const equipo = actual ? equipoDelClub(datos, actual) : undefined;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {datos.partidos.map((partido) => (
          <Button
            key={partido.id}
            type="button"
            variant={actual?.id === partido.id ? "default" : "outline"}
            onClick={() => setElegido(partido.id)}
          >
            {partido.localNombre} – {partido.visitanteNombre}
          </Button>
        ))}
      </div>
      {actual && equipo ? (
        <DosColumnas partido={actual} equipo={equipo} {...acciones} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Este partido no lleva plantel: el club no juega.
        </p>
      )}
    </div>
  );
}

function DosColumnas({
  partido,
  equipo,
  ...acciones
}: Acciones & { partido: PartidoPrototipo; equipo: EquipoPrototipo }) {
  const elegidos = acciones.planteles[clave(partido.id, equipo.id)] ?? [];
  const { deLaDivision, delDeporte } = candidatos(
    acciones.datos,
    equipo,
    acciones.condicionActiva,
    elegidos,
  );
  const disponibles = [...deLaDivision, ...delDeporte].filter(
    (jugador) => !elegidos.includes(jugador.personaId),
  );
  const elegidosJugadores = elegidos
    .map((id) => acciones.datos.jugadores.find((jugador) => jugador.personaId === id))
    .filter((jugador): jugador is JugadorPrototipo => Boolean(jugador));

  return (
    <div className="flex flex-col gap-3">
      <EncabezadoPartido partido={partido} />
      <p className="text-sm text-muted-foreground">
        {equipo.nombre} · {equipo.divisionNombre}
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <ColumnaJugadores
          titulo="Disponibles"
          jugadores={disponibles}
          partido={partido}
          equipo={equipo}
          accion="Sumar"
          {...acciones}
        />
        <ColumnaJugadores
          titulo={`Elegidos (${elegidosJugadores.length})`}
          jugadores={elegidosJugadores}
          partido={partido}
          equipo={equipo}
          accion="Sacar"
          {...acciones}
        />
      </div>
    </div>
  );
}

function VarianteC(acciones: Acciones) {
  const fechas = [...new Set(acciones.datos.partidos.map((partido) => partido.fecha))];
  return (
    <div className="flex flex-col gap-6">
      {fechas.map((fecha) => {
        const delDia = acciones.datos.partidos.filter((partido) => partido.fecha === fecha);
        return (
          <section key={fecha} className="flex flex-col gap-3">
            <h2 className="font-display text-lg uppercase">{fecha}</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {delDia.map((partido) => {
                const equipo = equipoDelClub(acciones.datos, partido);
                return (
                  <div key={partido.id} className="flex flex-col gap-3 rounded-md border border-border p-4">
                    <EncabezadoPartido partido={partido} />
                    {!equipo ? (
                      <p className="text-sm text-muted-foreground">
                        Este partido no lleva plantel: el club no juega.
                      </p>
                    ) : (
                      <ListaParaElegir partido={partido} equipo={equipo} {...acciones} />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function ListaPartidos({
  partidos,
  elegido,
  onElegir,
}: {
  partidos: readonly PartidoPrototipo[];
  elegido: string;
  onElegir: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">Partidos</h2>
      <ul className="flex flex-col gap-1">
        {partidos.map((partido) => (
          <li key={partido.id}>
            <button
              type="button"
              className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                elegido === partido.id ? "border-primary bg-muted" : "border-border"
              }`}
              onClick={() => onElegir(partido.id)}
            >
              <span className="block">
                {partido.localNombre} – {partido.visitanteNombre}
              </span>
              <span className="text-muted-foreground">
                {partido.fecha} · {partido.hora}
                {partido.dePrueba ? " · de prueba" : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EncabezadoPartido({ partido }: { partido: PartidoPrototipo }) {
  return (
    <div>
      <p className="font-medium">
        {partido.localNombre} – {partido.visitanteNombre}
      </p>
      <p className="text-sm text-muted-foreground">
        {partido.fecha} · {partido.hora}
        {partido.dePrueba ? " · partido de prueba" : ""}
      </p>
    </div>
  );
}

function ListaParaElegir({
  partido,
  equipo,
  ...acciones
}: Acciones & { partido: PartidoPrototipo; equipo: EquipoPrototipo }) {
  const elegidos = acciones.planteles[clave(partido.id, equipo.id)] ?? [];
  const { deLaDivision, delDeporte } = candidatos(
    acciones.datos,
    equipo,
    acciones.condicionActiva,
    elegidos,
  );
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {equipo.nombre} · plantel de {equipo.divisionNombre}
        {equipo.dePrueba ? " · equipo de prueba" : ""}
      </p>
      <GrupoJugadores
        titulo={`De ${equipo.divisionNombre}`}
        jugadores={deLaDivision}
        partido={partido}
        equipo={equipo}
        {...acciones}
      />
      <GrupoJugadores
        titulo="También del deporte este año"
        jugadores={delDeporte}
        partido={partido}
        equipo={equipo}
        {...acciones}
      />
    </div>
  );
}

function GrupoJugadores({
  titulo,
  jugadores,
  partido,
  equipo,
  ...acciones
}: Acciones & {
  titulo: string;
  jugadores: readonly JugadorPrototipo[];
  partido: PartidoPrototipo;
  equipo: EquipoPrototipo;
}) {
  const elegidos = acciones.planteles[clave(partido.id, equipo.id)] ?? [];
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{titulo}</h3>
      {jugadores.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nadie en este grupo.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {jugadores.map((jugador) => (
            <FilaJugador
              key={jugador.personaId}
              jugador={jugador}
              partido={partido}
              equipo={equipo}
              elegido={elegidos.includes(jugador.personaId)}
              {...acciones}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ColumnaJugadores({
  titulo,
  jugadores,
  partido,
  equipo,
  accion,
  ...acciones
}: Acciones & {
  titulo: string;
  jugadores: readonly JugadorPrototipo[];
  partido: PartidoPrototipo;
  equipo: EquipoPrototipo;
  accion: string;
}) {
  const elegidos = acciones.planteles[clave(partido.id, equipo.id)] ?? [];
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-3">
      <h3 className="text-sm font-medium">{titulo}</h3>
      {jugadores.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nadie.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {jugadores.map((jugador) => (
            <FilaJugador
              key={jugador.personaId}
              jugador={jugador}
              partido={partido}
              equipo={equipo}
              elegido={elegidos.includes(jugador.personaId)}
              accion={accion}
              {...acciones}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function FilaJugador({
  jugador,
  partido,
  equipo,
  elegido,
  accion,
  ...acciones
}: Acciones & {
  jugador: JugadorPrototipo;
  partido: PartidoPrototipo;
  equipo: EquipoPrototipo;
  elegido: boolean;
  accion?: string;
}) {
  const cumple = cumpleAhora(jugador, acciones.condicionActiva, acciones.datos.anio);
  const bloqueo = motivoBloqueo({
    datos: acciones.datos,
    planteles: acciones.planteles,
    partido,
    equipo,
    jugador,
    condicion: acciones.condicionActiva,
    elegido,
    rol: acciones.rol,
  });
  const puede = acciones.rol === "dt" && (elegido || bloqueo === null);
  return (
    <li className="flex items-center justify-between gap-2 rounded-md px-2 py-1">
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm">{nombreDe(jugador)}</span>
        <Marcas jugador={jugador} equipo={equipo} cumple={cumple} elegido={elegido} />
        {bloqueo && !elegido ? (
          <span className="text-xs text-muted-foreground">{bloqueo}</span>
        ) : null}
      </span>
      <Button
        type="button"
        variant={elegido ? "outline" : "default"}
        disabled={!puede}
        onClick={() => acciones.alternar(partido, equipo.id, jugador.personaId)}
      >
        {accion ?? (elegido ? "Sacar" : "Elegir")}
      </Button>
    </li>
  );
}

function EstadoPlanteles({
  datos,
  planteles,
  condicion,
}: {
  datos: DatosPrototipoJugadores;
  planteles: Planteles;
  condicion: Condicion;
}) {
  const lineas = useMemo(() => {
    return datos.partidos.flatMap((partido) => {
      const equipo = equipoDelClub(datos, partido);
      if (!equipo) return [];
      const ids = planteles[clave(partido.id, equipo.id)] ?? [];
      const nombres = ids.map((id) => {
        const jugador = datos.jugadores.find((item) => item.personaId === id);
        if (!jugador) return id;
        const cumple = cumpleAhora(jugador, condicion, datos.anio);
        return cumple ? nombreDe(jugador) : `${nombreDe(jugador)} (ya no cumple)`;
      });
      return [
        `${partido.fecha} ${equipo.nombre}: ${nombres.length === 0 ? "sin jugadores" : nombres.join("; ")}`,
      ];
    });
  }, [datos, planteles, condicion]);

  return (
    <div className="rounded-md border border-dashed border-border p-3">
      <p className="text-sm font-medium">Estado del prototipo</p>
      <ul className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
        {lineas.map((linea) => (
          <li key={linea}>{linea}</li>
        ))}
      </ul>
    </div>
  );
}
