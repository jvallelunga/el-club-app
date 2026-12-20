"use client";

/**
 * Prototipo descartable de #204.
 * Tres variantes de partidos, resultado corto y tabla, en `?variant=`:
 * A lista y ficha, B tablas, C pestañas.
 * Los cambios no se guardan.
 */

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

const VARIANTES = ["A", "B", "C"] as const;
type Variante = (typeof VARIANTES)[number];

const NOMBRE_VARIANTE: Record<Variante, string> = {
  A: "Lista y ficha",
  B: "Tablas",
  C: "Pestañas",
};

type Rol = "creador" | "club" | "ajeno";
type EstadoPartido = "programado" | "propuesta" | "confirmado" | "no_presentacion";
type TipoLugar = "sede_club" | "sede_rival" | "escrito";

type Participante = {
  id: string;
  nombre: string;
  club: string | null;
};

type Marcador = {
  puntosLocal: number;
  puntosVisitante: number;
  triesLocal: number;
  triesVisitante: number;
};

type Propuesta = Marcador & { club: string };

type Partido = {
  id: string;
  fecha: string;
  hora: string;
  localId: string;
  visitanteId: string;
  tipoLugar: TipoLugar;
  lugar: string;
  estado: EstadoPartido;
  propuestas: Propuesta[];
  resultado: Marcador | null;
  noPresentadoId: string | null;
};

const PARTICIPANTES: Participante[] = [
  { id: "cardos-a", nombre: "Los Cardos A", club: "Los Cardos Rugby Club" },
  { id: "cardos-b", nombre: "Los Cardos B", club: "Los Cardos Rugby Club" },
  { id: "puey", nombre: "Pueyrredón", club: "Pueyrredón" },
  { id: "once", nombre: "Once Unidos", club: null },
];

const SEDES_CLUB = ["Sede Los Cardos", "Sede Pueyrredón"];
const SEDES_RIVAL = ["Predio Once Unidos"];

const INICIALES: Partido[] = [
  {
    id: "p1",
    fecha: "2026-09-12",
    hora: "15:00",
    localId: "cardos-a",
    visitanteId: "puey",
    tipoLugar: "sede_club",
    lugar: "Sede Los Cardos",
    estado: "confirmado",
    propuestas: [],
    resultado: {
      puntosLocal: 27,
      puntosVisitante: 20,
      triesLocal: 4,
      triesVisitante: 2,
    },
    noPresentadoId: null,
  },
  {
    id: "p2",
    fecha: "2026-09-19",
    hora: "15:00",
    localId: "cardos-b",
    visitanteId: "once",
    tipoLugar: "escrito",
    lugar: "Cancha de Once Unidos",
    estado: "propuesta",
    propuestas: [
      {
        club: "Los Cardos Rugby Club",
        puntosLocal: 18,
        puntosVisitante: 18,
        triesLocal: 2,
        triesVisitante: 2,
      },
    ],
    resultado: null,
    noPresentadoId: null,
  },
  {
    id: "p3",
    fecha: "2026-09-26",
    hora: "16:00",
    localId: "puey",
    visitanteId: "cardos-a",
    tipoLugar: "sede_club",
    lugar: "Sede Pueyrredón",
    estado: "propuesta",
    propuestas: [
      {
        club: "Pueyrredón",
        puntosLocal: 14,
        puntosVisitante: 21,
        triesLocal: 2,
        triesVisitante: 3,
      },
      {
        club: "Los Cardos Rugby Club",
        puntosLocal: 17,
        puntosVisitante: 21,
        triesLocal: 2,
        triesVisitante: 3,
      },
    ],
    resultado: null,
    noPresentadoId: null,
  },
  {
    id: "p4",
    fecha: "2026-10-03",
    hora: "15:00",
    localId: "cardos-a",
    visitanteId: "once",
    tipoLugar: "sede_rival",
    lugar: "Predio Once Unidos",
    estado: "programado",
    propuestas: [],
    resultado: null,
    noPresentadoId: null,
  },
];

function nombreDe(id: string): string {
  return PARTICIPANTES.find((item) => item.id === id)?.nombre ?? id;
}

function clubDe(id: string): string | null {
  return PARTICIPANTES.find((item) => item.id === id)?.club ?? null;
}

function etiquetaEstado(estado: EstadoPartido): string {
  if (estado === "programado") return "Programado";
  if (estado === "propuesta") return "Propuesta";
  if (estado === "confirmado") return "Confirmado";
  return "No presentación";
}

function textoMarcador(marcador: Marcador | null): string {
  if (!marcador) return "—";
  return `${marcador.puntosLocal}–${marcador.puntosVisitante} · tries ${marcador.triesLocal}–${marcador.triesVisitante}`;
}

function juegaElClub(partido: Partido, club: string): boolean {
  return clubDe(partido.localId) === club || clubDe(partido.visitanteId) === club;
}

function marcadorVisible(partido: Partido, rol: Rol): string {
  if (partido.estado === "confirmado" || partido.estado === "no_presentacion") {
    return textoMarcador(partido.resultado);
  }
  if (rol === "creador" && partido.propuestas.length > 0) {
    return `${partido.propuestas.length} propuesta${partido.propuestas.length === 1 ? "" : "s"}`;
  }
  return "Sin confirmar";
}

type FilaTabla = {
  id: string;
  nombre: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  tf: number;
  tc: number;
  tries: number;
  bonus: number;
  pts: number;
};

function tablaDe(partidos: Partido[]): FilaTabla[] {
  const filas = new Map<string, FilaTabla>(
    PARTICIPANTES.map((item) => [
      item.id,
      {
        id: item.id,
        nombre: item.nombre,
        pj: 0,
        pg: 0,
        pe: 0,
        pp: 0,
        tf: 0,
        tc: 0,
        tries: 0,
        bonus: 0,
        pts: 0,
      },
    ]),
  );

  for (const partido of partidos) {
    if (!partido.resultado) continue;
    if (partido.estado !== "confirmado" && partido.estado !== "no_presentacion") {
      continue;
    }
    if (partido.estado === "no_presentacion" && !partido.noPresentadoId) continue;
    const local = filas.get(partido.localId);
    const visitante = filas.get(partido.visitanteId);
    if (!local || !visitante) continue;
    const r = partido.resultado;
    local.pj += 1;
    visitante.pj += 1;
    local.tf += r.puntosLocal;
    local.tc += r.puntosVisitante;
    visitante.tf += r.puntosVisitante;
    visitante.tc += r.puntosLocal;
    local.tries += r.triesLocal;
    visitante.tries += r.triesVisitante;

    const aplicar = (fila: FilaTabla, propios: number, ajenos: number, tries: number) => {
      if (propios > ajenos) {
        fila.pg += 1;
        fila.pts += 4;
      } else if (propios === ajenos) {
        fila.pe += 1;
        fila.pts += 2;
      } else {
        fila.pp += 1;
      }
      if (tries >= 4) {
        fila.bonus += 1;
        fila.pts += 1;
      }
      if (propios < ajenos && ajenos - propios <= 7) {
        fila.bonus += 1;
        fila.pts += 1;
      }
    };
    aplicar(local, r.puntosLocal, r.puntosVisitante, r.triesLocal);
    aplicar(visitante, r.puntosVisitante, r.puntosLocal, r.triesVisitante);
  }

  return [...filas.values()].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.tries !== a.tries) return b.tries - a.tries;
    return b.tf - b.tc - (a.tf - a.tc);
  });
}

export function PrototipoPartidos() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const crudo = searchParams.get("variant");
  const variante: Variante = VARIANTES.includes(crudo as Variante)
    ? (crudo as Variante)
    : "A";
  const [rol, setRol] = useState<Rol>("creador");
  const [partidos, setPartidos] = useState<Partido[]>(INICIALES);
  const [elegido, setElegido] = useState("p3");
  const [pestana, setPestana] = useState<"tabla" | "partidos">("partidos");

  const clubActual = rol === "club" ? "Pueyrredón" : "Los Cardos Rugby Club";
  const visibles = useMemo(() => {
    if (rol === "creador") return partidos;
    if (rol === "club") return partidos.filter((item) => juegaElClub(item, "Pueyrredón"));
    return [];
  }, [partidos, rol]);
  const actual = visibles.find((item) => item.id === elegido) ?? visibles[0] ?? null;
  const tabla = useMemo(() => tablaDe(partidos), [partidos]);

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

  function actualizar(id: string, cambio: Partial<Partido>) {
    setPartidos((lista) =>
      lista.map((item) => (item.id === id ? { ...item, ...cambio } : item)),
    );
  }

  function cargarPartido(datos: Omit<Partido, "id" | "estado" | "propuestas" | "resultado" | "noPresentadoId">) {
    const nuevo: Partido = {
      ...datos,
      id: `p-${Date.now()}`,
      estado: "programado",
      propuestas: [],
      resultado: null,
      noPresentadoId: null,
    };
    setPartidos((lista) => [...lista, nuevo]);
    setElegido(nuevo.id);
  }

  const acciones = {
    rol,
    clubActual,
    partidos: visibles,
    actual,
    elegido,
    setElegido,
    tabla,
    actualizar,
    cargarPartido,
    pestana,
    setPestana,
  };

  return (
    <div className="flex w-full flex-col gap-6 pb-24">
      <p className="text-sm text-muted-foreground">
        Prototipo de partidos, resultado corto, no presentación y tabla. Los cambios
        no se guardan. Los jugadores del partido quedan para el ticket siguiente.
      </p>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["creador", "Ver como creador"],
            ["club", "Ver como club que juega"],
            ["ajeno", "Ver como club sin partido"],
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
      </div>

      {rol === "ajeno" ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm">
            Este club ve la tabla. No carga partidos ni envía resultados.
          </p>
          <TablaPosiciones filas={tabla} />
        </div>
      ) : variante === "A" ? (
        <VarianteA {...acciones} />
      ) : variante === "B" ? (
        <VarianteB {...acciones} />
      ) : (
        <VarianteC {...acciones} />
      )}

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

type Acciones = {
  rol: Rol;
  clubActual: string;
  partidos: Partido[];
  actual: Partido | null;
  elegido: string;
  setElegido: (id: string) => void;
  tabla: FilaTabla[];
  actualizar: (id: string, cambio: Partial<Partido>) => void;
  cargarPartido: (
    datos: Omit<Partido, "id" | "estado" | "propuestas" | "resultado" | "noPresentadoId">,
  ) => void;
  pestana: "tabla" | "partidos";
  setPestana: (valor: "tabla" | "partidos") => void;
};

function VarianteA(props: Acciones) {
  return (
    <div className="flex flex-col gap-4">
      {props.rol === "creador" ? <FormularioPartido onCargar={props.cargarPartido} /> : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(16rem,22rem)_1fr]">
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Partidos</h2>
          {props.partidos.map((partido) => (
            <button
              key={partido.id}
              type="button"
              className={`rounded-md border px-3 py-2 text-left text-sm ${
                props.actual?.id === partido.id
                  ? "border-foreground bg-muted"
                  : "border-border"
              }`}
              onClick={() => props.setElegido(partido.id)}
            >
              <span className="block font-medium">
                {nombreDe(partido.localId)} vs {nombreDe(partido.visitanteId)}
              </span>
              <span className="text-muted-foreground">
                {partido.fecha} · {partido.hora} · {etiquetaEstado(partido.estado)}
              </span>
            </button>
          ))}
        </div>
        {props.actual ? (
          <FichaPartido
            partido={props.actual}
            rol={props.rol}
            clubActual={props.clubActual}
            actualizar={props.actualizar}
          />
        ) : (
          <p className="text-sm text-muted-foreground">No hay partidos para este club.</p>
        )}
      </div>
      <TablaPosiciones filas={props.tabla} />
    </div>
  );
}

function VarianteB(props: Acciones) {
  return (
    <div className="flex flex-col gap-6">
      <TablaPosiciones filas={props.tabla} />
      {props.rol === "creador" ? <FormularioPartido onCargar={props.cargarPartido} /> : null}
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Fecha</th>
              <th className="px-3 py-2 font-medium">Partido</th>
              <th className="px-3 py-2 font-medium">Lugar</th>
              <th className="px-3 py-2 font-medium">Estado</th>
              <th className="px-3 py-2 font-medium">Resultado</th>
              <th className="px-3 py-2 font-medium">Acción</th>
            </tr>
          </thead>
          <tbody>
            {props.partidos.map((partido) => (
              <tr key={partido.id} className="border-t border-border align-top">
                <td className="px-3 py-2">
                  {partido.fecha} {partido.hora}
                </td>
                <td className="px-3 py-2">
                  {nombreDe(partido.localId)} vs {nombreDe(partido.visitanteId)}
                </td>
                <td className="px-3 py-2">{partido.lugar}</td>
                <td className="px-3 py-2">
                  <Badge variant="outline">{etiquetaEstado(partido.estado)}</Badge>
                </td>
                <td className="px-3 py-2">{marcadorVisible(partido, props.rol)}</td>
                <td className="px-3 py-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => props.setElegido(partido.id)}
                  >
                    Abrir
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {props.actual ? (
        <FichaPartido
          partido={props.actual}
          rol={props.rol}
          clubActual={props.clubActual}
          actualizar={props.actualizar}
        />
      ) : null}
    </div>
  );
}

function VarianteC(props: Acciones) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={props.pestana === "partidos" ? "default" : "outline"}
          onClick={() => props.setPestana("partidos")}
        >
          Partidos
        </Button>
        <Button
          type="button"
          variant={props.pestana === "tabla" ? "default" : "outline"}
          onClick={() => props.setPestana("tabla")}
        >
          Tabla
        </Button>
      </div>
      {props.pestana === "tabla" ? (
        <TablaPosiciones filas={props.tabla} />
      ) : (
        <div className="flex flex-col gap-4">
          {props.rol === "creador" ? (
            <FormularioPartido onCargar={props.cargarPartido} />
          ) : null}
          {props.partidos.map((partido) => (
            <article
              key={partido.id}
              className="flex flex-col gap-3 rounded-md border border-border p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-medium">
                    {nombreDe(partido.localId)} vs {nombreDe(partido.visitanteId)}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {partido.fecha} · {partido.hora} · {partido.lugar}
                  </p>
                </div>
                <Badge variant="outline">{etiquetaEstado(partido.estado)}</Badge>
              </div>
              <p className="font-display text-3xl uppercase">
                {partido.resultado
                  ? `${partido.resultado.puntosLocal} – ${partido.resultado.puntosVisitante}`
                  : "vs"}
              </p>
              <FichaPartido
                partido={partido}
                rol={props.rol}
                clubActual={props.clubActual}
                actualizar={props.actualizar}
                compacta
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function FormularioPartido({
  onCargar,
}: {
  onCargar: Acciones["cargarPartido"];
}) {
  const [fecha, setFecha] = useState("2026-10-10");
  const [hora, setHora] = useState("15:00");
  const [localId, setLocalId] = useState(PARTICIPANTES[0].id);
  const [visitanteId, setVisitanteId] = useState(PARTICIPANTES[2].id);
  const [tipoLugar, setTipoLugar] = useState<TipoLugar>("sede_club");
  const [lugar, setLugar] = useState(SEDES_CLUB[0]);

  return (
    <form
      className="flex flex-col gap-3 rounded-md border border-border p-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (localId === visitanteId) return;
        onCargar({
          fecha,
          hora,
          localId,
          visitanteId,
          tipoLugar,
          lugar,
        });
      }}
    >
      <h2 className="text-sm font-medium">Cargar un partido</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="fecha-partido">Fecha</Label>
          <Input
            id="fecha-partido"
            type="date"
            value={fecha}
            onChange={(evento) => setFecha(evento.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="hora-partido">Hora</Label>
          <Input
            id="hora-partido"
            type="time"
            value={hora}
            onChange={(evento) => setHora(evento.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="local-partido">Local</Label>
          <Select
            id="local-partido"
            value={localId}
            onChange={(evento) => setLocalId(evento.target.value)}
          >
            {PARTICIPANTES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nombre}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="visitante-partido">Visitante</Label>
          <Select
            id="visitante-partido"
            value={visitanteId}
            onChange={(evento) => setVisitanteId(evento.target.value)}
          >
            {PARTICIPANTES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nombre}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="tipo-lugar">Lugar</Label>
          <Select
            id="tipo-lugar"
            value={tipoLugar}
            onChange={(evento) => {
              const tipo = evento.target.value as TipoLugar;
              setTipoLugar(tipo);
              setLugar(
                tipo === "sede_club"
                  ? SEDES_CLUB[0]
                  : tipo === "sede_rival"
                    ? SEDES_RIVAL[0]
                    : "",
              );
            }}
          >
            <option value="sede_club">Sede de un club de la app</option>
            <option value="sede_rival">Sede de un rival externo</option>
            <option value="escrito">Lugar escrito a mano</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="lugar-partido">
            {tipoLugar === "escrito" ? "Nombre del lugar" : "Sede"}
          </Label>
          {tipoLugar === "escrito" ? (
            <Input
              id="lugar-partido"
              value={lugar}
              onChange={(evento) => setLugar(evento.target.value)}
            />
          ) : (
            <Select
              id="lugar-partido"
              value={lugar}
              onChange={(evento) => setLugar(evento.target.value)}
            >
              {(tipoLugar === "sede_club" ? SEDES_CLUB : SEDES_RIVAL).map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>
      <Button type="submit" className="w-fit">
        Cargar partido
      </Button>
    </form>
  );
}

function FichaPartido({
  partido,
  rol,
  clubActual,
  actualizar,
  compacta = false,
}: {
  partido: Partido;
  rol: Rol;
  clubActual: string;
  actualizar: Acciones["actualizar"];
  compacta?: boolean;
}) {
  const puedeEnviar =
    rol === "club" &&
    juegaElClub(partido, clubActual) &&
    partido.estado !== "confirmado" &&
    partido.estado !== "no_presentacion";
  const puedeConfirmar = rol === "creador" && partido.estado !== "no_presentacion";
  const [puntosLocal, setPuntosLocal] = useState("0");
  const [puntosVisitante, setPuntosVisitante] = useState("0");
  const [triesLocal, setTriesLocal] = useState("0");
  const [triesVisitante, setTriesVisitante] = useState("0");

  function marcadorDelFormulario(): Marcador {
    return {
      puntosLocal: Number(puntosLocal) || 0,
      puntosVisitante: Number(puntosVisitante) || 0,
      triesLocal: Number(triesLocal) || 0,
      triesVisitante: Number(triesVisitante) || 0,
    };
  }

  return (
    <div className="flex flex-col gap-3">
      {compacta ? null : (
        <div>
          <h2 className="text-sm font-medium">
            {nombreDe(partido.localId)} vs {nombreDe(partido.visitanteId)}
          </h2>
          <p className="text-sm text-muted-foreground">
            {partido.fecha} · {partido.hora} · {partido.lugar}
          </p>
        </div>
      )}
      <p className="text-sm">
        Resultado: {marcadorVisible(partido, rol)}
        {partido.estado === "no_presentacion" && partido.noPresentadoId
          ? ` · no se presentó ${nombreDe(partido.noPresentadoId)}`
          : ""}
      </p>
      {rol === "creador" && partido.propuestas.length > 0 ? (
        <ul className="flex flex-col gap-1 text-sm">
          {partido.propuestas.map((propuesta) => (
            <li key={propuesta.club}>
              {propuesta.club}: {textoMarcador(propuesta)}
            </li>
          ))}
        </ul>
      ) : null}
      {rol === "club" && partido.estado === "propuesta" ? (
        <p className="text-sm text-muted-foreground">
          El resultado todavía no está confirmado. Se puede reenviar.
        </p>
      ) : null}
      {puedeEnviar || (puedeConfirmar && partido.estado !== "confirmado") ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <CampoNumero
            id={`${partido.id}-pl`}
            etiqueta={`Puntos ${nombreDe(partido.localId)}`}
            valor={puntosLocal}
            onChange={setPuntosLocal}
          />
          <CampoNumero
            id={`${partido.id}-pv`}
            etiqueta={`Puntos ${nombreDe(partido.visitanteId)}`}
            valor={puntosVisitante}
            onChange={setPuntosVisitante}
          />
          <CampoNumero
            id={`${partido.id}-tl`}
            etiqueta={`Tries ${nombreDe(partido.localId)}`}
            valor={triesLocal}
            onChange={setTriesLocal}
          />
          <CampoNumero
            id={`${partido.id}-tv`}
            etiqueta={`Tries ${nombreDe(partido.visitanteId)}`}
            valor={triesVisitante}
            onChange={setTriesVisitante}
          />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {puedeEnviar ? (
          <Button
            type="button"
            onClick={() =>
              actualizar(partido.id, {
                estado: "propuesta",
                propuestas: [
                  ...partido.propuestas.filter((item) => item.club !== clubActual),
                  { club: clubActual, ...marcadorDelFormulario() },
                ],
              })
            }
          >
            Enviar resultado
          </Button>
        ) : null}
        {puedeConfirmar && partido.estado !== "confirmado" ? (
          <Button
            type="button"
            onClick={() =>
              actualizar(partido.id, {
                estado: "confirmado",
                resultado: marcadorDelFormulario(),
                propuestas: [],
              })
            }
          >
            Confirmar resultado
          </Button>
        ) : null}
        {rol === "creador" && partido.estado === "confirmado" ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              actualizar(partido.id, {
                resultado: marcadorDelFormulario(),
              })
            }
          >
            Cambiar resultado
          </Button>
        ) : null}
        {rol === "creador" &&
        partido.estado !== "confirmado" &&
        partido.estado !== "no_presentacion" ? (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                actualizar(partido.id, {
                  estado: "no_presentacion",
                  noPresentadoId: partido.visitanteId,
                  resultado: {
                    puntosLocal: 28,
                    puntosVisitante: 0,
                    triesLocal: 4,
                    triesVisitante: 0,
                  },
                  propuestas: [],
                })
              }
            >
              No se presentó {nombreDe(partido.visitanteId)}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                actualizar(partido.id, {
                  estado: "no_presentacion",
                  noPresentadoId: partido.localId,
                  resultado: {
                    puntosLocal: 0,
                    puntosVisitante: 28,
                    triesLocal: 0,
                    triesVisitante: 4,
                  },
                  propuestas: [],
                })
              }
            >
              No se presentó {nombreDe(partido.localId)}
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function CampoNumero({
  id,
  etiqueta,
  valor,
  onChange,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        inputMode="numeric"
        value={valor}
        onChange={(evento) => onChange(evento.target.value)}
      />
    </div>
  );
}

function TablaPosiciones({ filas }: { filas: FilaTabla[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">Tabla de posiciones</h2>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Participante</th>
              <th className="px-3 py-2 font-medium">PJ</th>
              <th className="px-3 py-2 font-medium">PG</th>
              <th className="px-3 py-2 font-medium">PE</th>
              <th className="px-3 py-2 font-medium">PP</th>
              <th className="px-3 py-2 font-medium">TF</th>
              <th className="px-3 py-2 font-medium">TC</th>
              <th className="px-3 py-2 font-medium">Tries</th>
              <th className="px-3 py-2 font-medium">Bonus</th>
              <th className="px-3 py-2 font-medium">Pts</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila, indice) => (
              <tr key={fila.id} className="border-t border-border">
                <td className="px-3 py-2">
                  {indice + 1}. {fila.nombre}
                </td>
                <td className="px-3 py-2">{fila.pj}</td>
                <td className="px-3 py-2">{fila.pg}</td>
                <td className="px-3 py-2">{fila.pe}</td>
                <td className="px-3 py-2">{fila.pp}</td>
                <td className="px-3 py-2">{fila.tf}</td>
                <td className="px-3 py-2">{fila.tc}</td>
                <td className="px-3 py-2">{fila.tries}</td>
                <td className="px-3 py-2">{fila.bonus}</td>
                <td className="px-3 py-2">{fila.pts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
