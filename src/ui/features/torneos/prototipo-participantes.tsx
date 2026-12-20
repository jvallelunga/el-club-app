"use client";

/**
 * Prototipo descartable de #203.
 * Tres variantes de invitaciones y participantes, en `?variant=`:
 * A ficha con lista y detalle, B tabla de equipos, C pasos.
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
  A: "Lista y detalle",
  B: "Tabla de equipos",
  C: "Por pasos",
};

type Rol = "creador" | "invitado" | "ajeno";
type Estado = "pendiente" | "aceptada" | "rechazada" | "retirada";

type Invitacion = {
  id: string;
  club: string;
  nombre: string;
  estado: Estado;
  division: string | null;
};

type Rival = { id: string; nombre: string };

const CLUBES = ["Los Cardos Rugby Club", "Pueyrredón", "San Ignacio", "Mar del Plata"];
const RIVALES = ["Once Unidos", "Unión de Rugby de Mar del Plata"];
const DIVISIONES = ["M16", "M17", "M19"];
const JUGADORES = [
  { nombre: "Ana Pérez", cumple: true, conflicto: false },
  { nombre: "Leo Díaz", cumple: false, conflicto: false },
  { nombre: "Juan Ruiz", cumple: true, conflicto: true },
];

const INICIALES: Invitacion[] = [
  {
    id: "cardos-a",
    club: "Los Cardos Rugby Club",
    nombre: "Los Cardos A",
    estado: "aceptada",
    division: "M17",
  },
  {
    id: "cardos-b",
    club: "Los Cardos Rugby Club",
    nombre: "Los Cardos B",
    estado: "pendiente",
    division: null,
  },
  {
    id: "pueyrredon",
    club: "Pueyrredón",
    nombre: "Pueyrredón",
    estado: "pendiente",
    division: null,
  },
  {
    id: "san-ignacio",
    club: "San Ignacio",
    nombre: "San Ignacio",
    estado: "rechazada",
    division: null,
  },
];

function etiquetaEstado(estado: Estado): string {
  if (estado === "pendiente") return "Pendiente";
  if (estado === "aceptada") return "Aceptada";
  if (estado === "rechazada") return "Rechazada";
  return "Retirada";
}

export function PrototipoParticipantes() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const crudo = searchParams.get("variant");
  const variante: Variante = VARIANTES.includes(crudo as Variante)
    ? (crudo as Variante)
    : "A";
  const [rol, setRol] = useState<Rol>("creador");
  const [invitaciones, setInvitaciones] = useState<Invitacion[]>(INICIALES);
  const [rivales, setRivales] = useState<Rival[]>([
    { id: "once", nombre: "Once Unidos" },
  ]);
  const [elegida, setElegida] = useState("pueyrredon");
  const [clubNuevo, setClubNuevo] = useState(CLUBES[1]);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [rivalNuevo, setRivalNuevo] = useState(RIVALES[0]);
  const [paso, setPaso] = useState<"invitar" | "equipos">("equipos");

  const visibles = useMemo(() => {
    if (rol === "creador") return invitaciones;
    if (rol === "invitado") {
      return invitaciones.filter((item) => item.club === "Pueyrredón");
    }
    return [];
  }, [invitaciones, rol]);

  const actual = visibles.find((item) => item.id === elegida) ?? visibles[0] ?? null;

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

  function actualizar(id: string, cambio: Partial<Invitacion>) {
    setInvitaciones((lista) =>
      lista.map((item) => (item.id === id ? { ...item, ...cambio } : item)),
    );
  }

  function invitar() {
    const nombre = nombreNuevo.trim() || clubNuevo;
    const nueva: Invitacion = {
      id: `inv-${Date.now()}`,
      club: clubNuevo,
      nombre,
      estado: "pendiente",
      division: null,
    };
    setInvitaciones((lista) => [...lista, nueva]);
    setElegida(nueva.id);
    setNombreNuevo("");
  }

  function sumarRival() {
    setRivales((lista) => [
      ...lista,
      { id: `rival-${Date.now()}`, nombre: rivalNuevo },
    ]);
  }

  const acciones = {
    invitaciones: visibles,
    rivales,
    actual,
    elegida,
    setElegida,
    clubNuevo,
    setClubNuevo,
    nombreNuevo,
    setNombreNuevo,
    rivalNuevo,
    setRivalNuevo,
    invitar,
    sumarRival,
    actualizar,
    sacarRival: (id: string) =>
      setRivales((lista) => lista.filter((rival) => rival.id !== id)),
    rol,
    paso,
    setPaso,
  };

  return (
    <div className="flex w-full flex-col gap-6 pb-24">
      <p className="text-sm text-muted-foreground">
        Prototipo de invitaciones y participantes. Los cambios no se guardan.
        Partidos, tabla y jugadores del partido quedan para los tickets siguientes.
      </p>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["creador", "Ver como creador"],
            ["invitado", "Ver como club invitado"],
            ["ajeno", "Ver como club sin invitación"],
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
        <p className="text-sm">Este club no tiene una invitación a este torneo.</p>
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
  invitaciones: Invitacion[];
  rivales: Rival[];
  actual: Invitacion | null;
  elegida: string;
  setElegida: (id: string) => void;
  clubNuevo: string;
  setClubNuevo: (valor: string) => void;
  nombreNuevo: string;
  setNombreNuevo: (valor: string) => void;
  rivalNuevo: string;
  setRivalNuevo: (valor: string) => void;
  invitar: () => void;
  sumarRival: () => void;
  actualizar: (id: string, cambio: Partial<Invitacion>) => void;
  sacarRival: (id: string) => void;
  rol: Rol;
  paso: "invitar" | "equipos";
  setPaso: (paso: "invitar" | "equipos") => void;
};

function VarianteA(props: Acciones) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_1fr]">
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">Equipos</h2>
        <ul className="flex flex-col gap-2">
          {props.invitaciones.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => props.setElegida(item.id)}
                className="flex w-full items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-left"
              >
                <span>
                  <span className="block font-medium">{item.nombre}</span>
                  <span className="text-sm text-muted-foreground">{item.club}</span>
                </span>
                <Badge variant="outline">{etiquetaEstado(item.estado)}</Badge>
              </button>
            </li>
          ))}
          {props.rol === "creador"
            ? props.rivales.map((rival) => (
                <li
                  key={rival.id}
                  className="rounded-md border border-border px-3 py-2"
                >
                  <span className="font-medium">{rival.nombre}</span>
                  <p className="text-sm text-muted-foreground">Rival externo</p>
                </li>
              ))
            : null}
        </ul>
      </div>
      <div className="flex flex-col gap-4">
        {props.rol === "creador" ? <AltaCreador {...props} /> : null}
        {props.actual ? <DetalleInvitacion {...props} invitacion={props.actual} /> : null}
      </div>
    </div>
  );
}

function VarianteB(props: Acciones) {
  return (
    <div className="flex flex-col gap-4">
      {props.rol === "creador" ? <AltaCreador {...props} /> : null}
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Nombre visible</th>
              <th className="px-3 py-2 font-medium">Club</th>
              <th className="px-3 py-2 font-medium">Estado</th>
              <th className="px-3 py-2 font-medium">División-año</th>
              <th className="px-3 py-2 font-medium">Acción</th>
            </tr>
          </thead>
          <tbody>
            {props.invitaciones.map((item) => (
              <tr key={item.id} className="border-t border-border">
                <td className="px-3 py-2">
                  {item.estado === "aceptada" || props.rol === "creador" ? (
                    <Input
                      value={item.nombre}
                      onChange={(evento) =>
                        props.actualizar(item.id, { nombre: evento.target.value })
                      }
                    />
                  ) : (
                    item.nombre
                  )}
                </td>
                <td className="px-3 py-2">{item.club}</td>
                <td className="px-3 py-2">{etiquetaEstado(item.estado)}</td>
                <td className="px-3 py-2">{item.division ?? "—"}</td>
                <td className="px-3 py-2">
                  <AccionesFila {...props} invitacion={item} />
                </td>
              </tr>
            ))}
            {props.rol === "creador"
              ? props.rivales.map((rival) => (
                  <tr key={rival.id} className="border-t border-border">
                    <td className="px-3 py-2">{rival.nombre}</td>
                    <td className="px-3 py-2">Rival externo</td>
                    <td className="px-3 py-2">En el torneo</td>
                    <td className="px-3 py-2">—</td>
                    <td className="px-3 py-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => props.sacarRival(rival.id)}
                      >
                        Sacar
                      </Button>
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
      </div>
      {props.rol === "invitado" && props.actual?.estado === "aceptada" ? (
        <PlantelMarcado division={props.actual.division} />
      ) : null}
      {props.rol === "creador" ? <DivisionesDelClub /> : null}
    </div>
  );
}

function VarianteC(props: Acciones) {
  if (props.rol === "invitado") {
    const pendiente = props.invitaciones.find((item) => item.estado === "pendiente");
    const aceptadas = props.invitaciones.filter((item) => item.estado === "aceptada");
    return (
      <div className="flex max-w-xl flex-col gap-4">
        {pendiente ? (
          <DetalleInvitacion {...props} invitacion={pendiente} />
        ) : (
          <p className="text-sm text-muted-foreground">No hay una invitación pendiente.</p>
        )}
        {aceptadas.map((item) => (
          <DetalleInvitacion key={item.id} {...props} invitacion={item} />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Button
          type="button"
          variant={props.paso === "invitar" ? "default" : "outline"}
          onClick={() => props.setPaso("invitar")}
        >
          1. Invitar
        </Button>
        <Button
          type="button"
          variant={props.paso === "equipos" ? "default" : "outline"}
          onClick={() => props.setPaso("equipos")}
        >
          2. Equipos
        </Button>
      </div>
      {props.paso === "invitar" ? (
        <AltaCreador {...props} />
      ) : (
        <ul className="flex flex-col gap-3">
          {props.invitaciones.map((item) => (
            <li key={item.id} className="rounded-md border border-border p-4">
              <DetalleInvitacion {...props} invitacion={item} />
            </li>
          ))}
          {props.rivales.map((rival) => (
            <li key={rival.id} className="rounded-md border border-border p-4">
              <p className="font-medium">{rival.nombre}</p>
              <p className="text-sm text-muted-foreground">Rival externo</p>
              <Button
                type="button"
                variant="outline"
                className="mt-3"
                onClick={() => props.sacarRival(rival.id)}
              >
                Sacar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AltaCreador(props: Acciones) {
  return (
    <div className="flex flex-col gap-4 rounded-md border border-border p-4">
      <h2 className="text-sm font-medium">Invitar a un club</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="club-invitar">Club</Label>
          <Select
            id="club-invitar"
            value={props.clubNuevo}
            onChange={(evento) => props.setClubNuevo(evento.target.value)}
          >
            {CLUBES.map((club) => (
              <option key={club}>{club}</option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="nombre-invitar">Nombre visible</Label>
          <Input
            id="nombre-invitar"
            value={props.nombreNuevo}
            onChange={(evento) => props.setNombreNuevo(evento.target.value)}
            placeholder="Los Cardos A"
          />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Al elegir el club se ven sus divisiones-año de rugby 2026, no el plantel.
      </p>
      <DivisionesDelClub />
      <Button type="button" className="w-fit" onClick={props.invitar}>
        Enviar invitación
      </Button>
      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <Label htmlFor="rival-sumar">Sumar un rival externo</Label>
        <div className="flex flex-wrap gap-2">
          <Select
            id="rival-sumar"
            className="max-w-xs"
            value={props.rivalNuevo}
            onChange={(evento) => props.setRivalNuevo(evento.target.value)}
          >
            {RIVALES.map((rival) => (
              <option key={rival}>{rival}</option>
            ))}
          </Select>
          <Button type="button" variant="outline" onClick={props.sumarRival}>
            Sumar
          </Button>
        </div>
      </div>
    </div>
  );
}

function DetalleInvitacion(
  props: Acciones & { invitacion: Invitacion },
) {
  const item = props.invitacion;
  const puedeRenombrar =
    props.rol === "creador" ||
    (props.rol === "invitado" && item.estado === "aceptada");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-medium">{item.nombre}</h2>
        <Badge variant="outline">{etiquetaEstado(item.estado)}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">{item.club}</p>
      {puedeRenombrar ? (
        <div className="flex flex-col gap-1">
          <Label htmlFor={`nombre-${item.id}`}>Nombre visible</Label>
          <Input
            id={`nombre-${item.id}`}
            value={item.nombre}
            onChange={(evento) =>
              props.actualizar(item.id, { nombre: evento.target.value })
            }
          />
        </div>
      ) : null}
      <AccionesFila {...props} invitacion={item} />
      {props.rol === "invitado" && item.estado === "aceptada" ? (
        <PlantelMarcado division={item.division} />
      ) : null}
      {props.rol === "creador" && item.estado !== "aceptada" ? (
        <DivisionesDelClub />
      ) : null}
    </div>
  );
}

function AccionesFila(props: Acciones & { invitacion: Invitacion }) {
  const item = props.invitacion;
  if (props.rol === "creador" && item.estado === "pendiente") {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => props.actualizar(item.id, { estado: "retirada" })}
      >
        Retirar
      </Button>
    );
  }
  if (props.rol === "creador" && item.estado === "aceptada") {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          props.actualizar(item.id, { estado: "retirada", division: null })
        }
      >
        Sacar del torneo
      </Button>
    );
  }
  if (props.rol === "invitado" && item.estado === "pendiente") {
    return <AceptarORechazar {...props} invitacion={item} />;
  }
  if (props.rol === "invitado" && item.estado === "aceptada") {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          props.actualizar(item.id, { estado: "retirada", division: null })
        }
      >
        Bajarse
      </Button>
    );
  }
  if (item.estado === "rechazada") {
    return (
      <p className="text-sm text-muted-foreground">
        El rechazo queda. Para volver a entrar hace falta una invitación nueva.
      </p>
    );
  }
  return null;
}

function AceptarORechazar(props: Acciones & { invitacion: Invitacion }) {
  const [division, setDivision] = useState(DIVISIONES[1]);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`division-${props.invitacion.id}`}>División-año</Label>
      <Select
        id={`division-${props.invitacion.id}`}
        value={division}
        onChange={(evento) => setDivision(evento.target.value)}
      >
        {DIVISIONES.map((item) => (
          <option key={item} value={item}>
            {item} · Rugby 2026
          </option>
        ))}
      </Select>
      <p className="text-sm text-muted-foreground">
        Se puede anotar aunque todavía nadie del plantel cumpla la condición.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() =>
            props.actualizar(props.invitacion.id, {
              estado: "aceptada",
              division,
            })
          }
        >
          Aceptar
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            props.actualizar(props.invitacion.id, { estado: "rechazada" })
          }
        >
          Rechazar
        </Button>
      </div>
    </div>
  );
}

function DivisionesDelClub() {
  return (
    <p className="text-sm text-muted-foreground">
      Divisiones-año: {DIVISIONES.join(", ")}.
    </p>
  );
}

function PlantelMarcado({ division }: { division: string | null }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">
        Plantel de {division ?? "la división-año"}
      </h3>
      <ul className="flex flex-col gap-1 text-sm">
        {JUGADORES.map((jugador) => (
          <li key={jugador.nombre}>
            {jugador.nombre}
            {!jugador.cumple ? " · no cumple la condición" : ""}
            {jugador.conflicto ? " · en conflicto" : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}
