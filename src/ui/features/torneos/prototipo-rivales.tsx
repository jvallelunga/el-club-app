"use client";

/**
 * Prototipo descartable de #202.
 * Tres variantes de la lista compartida de rivales externos, en `?variant=`:
 * A lista y ficha, B alta corta y datos después, C igual que un club.
 * Sumar el rival a un torneo queda fuera: es #203.
 */

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

const VARIANTES = ["A", "B", "C"] as const;
type Variante = (typeof VARIANTES)[number];

const NOMBRE_VARIANTE: Record<Variante, string> = {
  A: "Lista y ficha",
  B: "Alta corta",
  C: "Como un club",
};

const CLUBES = ["Los Cardos Rugby Club", "Pueyrredón", "San Ignacio"];

type Sede = { nombre: string; direccion: string; maps: string };

type Rival = {
  id: string;
  nombre: string;
  colores: string;
  telefono: string;
  email: string;
  direccion: string;
  web: string;
  redes: string;
  sedes: Sede[];
  clubVinculado: string | null;
};

const INICIALES: Rival[] = [
  {
    id: "union",
    nombre: "Unión de Rugby de Mar del Plata",
    colores: "Azul y blanco",
    telefono: "",
    email: "",
    direccion: "",
    web: "",
    redes: "",
    sedes: [{ nombre: "Predio", direccion: "Ruta 226", maps: "" }],
    clubVinculado: null,
  },
  {
    id: "once",
    nombre: "Once Unidos",
    colores: "",
    telefono: "",
    email: "",
    direccion: "",
    web: "",
    redes: "",
    sedes: [],
    clubVinculado: null,
  },
];

function vacio(nombre: string): Rival {
  return {
    id: `nuevo-${Date.now()}`,
    nombre,
    colores: "",
    telefono: "",
    email: "",
    direccion: "",
    web: "",
    redes: "",
    sedes: [],
    clubVinculado: null,
  };
}

function datosOpcionales(rival: Rival): boolean {
  return Boolean(
    rival.colores ||
      rival.telefono ||
      rival.email ||
      rival.direccion ||
      rival.web ||
      rival.redes ||
      rival.sedes.length,
  );
}

export function PrototipoRivales() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const crudo = searchParams.get("variant");
  const variante: Variante = VARIANTES.includes(crudo as Variante)
    ? (crudo as Variante)
    : "A";
  const [rivales, setRivales] = useState<Rival[]>(INICIALES);
  const [elegido, setElegido] = useState<string>("union");
  const [busqueda, setBusqueda] = useState("");
  const [alta, setAlta] = useState("");
  const [masDatos, setMasDatos] = useState(false);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return rivales;
    return rivales.filter((rival) => rival.nombre.toLowerCase().includes(q));
  }, [busqueda, rivales]);

  const actual = rivales.find((rival) => rival.id === elegido) ?? rivales[0];

  function irA(siguiente: Variante) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", siguiente);
    router.replace(`${pathname}?${params.toString()}`);
  }

  function guardar(cambio: Rival) {
    setRivales((lista) => {
      const existe = lista.some((rival) => rival.id === cambio.id);
      return existe
        ? lista.map((rival) => (rival.id === cambio.id ? cambio : rival))
        : [...lista, cambio];
    });
    setElegido(cambio.id);
  }

  function crearSoloNombre() {
    const nombre = alta.trim();
    if (!nombre) return;
    const rival = vacio(nombre);
    guardar(rival);
    setAlta("");
    setMasDatos(false);
  }

  return (
    <div className="flex w-full flex-col gap-6 pb-24">
      <p className="text-sm text-muted-foreground">
        Prototipo: la lista es compartida y se reusa en otros torneos. Sumar el
        rival como participante queda para el ticket siguiente. Los cambios no se
        guardan.
      </p>

      {variante === "A" ? (
        <VarianteA
          rivales={filtrados}
          busqueda={busqueda}
          setBusqueda={setBusqueda}
          elegido={actual}
          onElegir={setElegido}
          onGuardar={guardar}
          onNuevo={() => guardar(vacio("Rival nuevo"))}
        />
      ) : null}

      {variante === "B" ? (
        <VarianteB
          rivales={filtrados}
          busqueda={busqueda}
          setBusqueda={setBusqueda}
          alta={alta}
          setAlta={setAlta}
          onCrear={crearSoloNombre}
          elegido={actual}
          onElegir={setElegido}
          masDatos={masDatos}
          setMasDatos={setMasDatos}
          onGuardar={guardar}
        />
      ) : null}

      {variante === "C" && actual ? (
        <VarianteC
          rivales={filtrados}
          busqueda={busqueda}
          setBusqueda={setBusqueda}
          elegido={actual}
          onElegir={setElegido}
          onGuardar={guardar}
          onNuevo={() => guardar(vacio("Rival nuevo"))}
        />
      ) : null}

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
        <span className="min-w-40 text-center text-sm">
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

function VarianteA({
  rivales,
  busqueda,
  setBusqueda,
  elegido,
  onElegir,
  onGuardar,
  onNuevo,
}: {
  rivales: Rival[];
  busqueda: string;
  setBusqueda: (valor: string) => void;
  elegido: Rival | undefined;
  onElegir: (id: string) => void;
  onGuardar: (rival: Rival) => void;
  onNuevo: () => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_1fr]">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Lista compartida</h2>
          <Button type="button" onClick={onNuevo}>
            Nuevo
          </Button>
        </div>
        <Input
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar por nombre"
        />
        <ul className="flex flex-col gap-2">
          {rivales.map((rival) => (
            <li key={rival.id}>
              <button
                type="button"
                onClick={() => onElegir(rival.id)}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-left"
              >
                <span className="font-medium">{rival.nombre}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {rival.clubVinculado
                    ? `Vinculado a ${rival.clubVinculado}`
                    : datosOpcionales(rival)
                      ? "Con datos cargados"
                      : "Solo el nombre"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {elegido ? (
        <FichaCompleta key={elegido.id} rival={elegido} onGuardar={onGuardar} />
      ) : null}
    </div>
  );
}

function VarianteB({
  rivales,
  busqueda,
  setBusqueda,
  alta,
  setAlta,
  onCrear,
  elegido,
  onElegir,
  masDatos,
  setMasDatos,
  onGuardar,
}: {
  rivales: Rival[];
  busqueda: string;
  setBusqueda: (valor: string) => void;
  alta: string;
  setAlta: (valor: string) => void;
  onCrear: () => void;
  elegido: Rival | undefined;
  onElegir: (id: string) => void;
  masDatos: boolean;
  setMasDatos: (valor: boolean) => void;
  onGuardar: (rival: Rival) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(evento) => {
          evento.preventDefault();
          onCrear();
        }}
      >
        <Input
          value={alta}
          onChange={(evento) => setAlta(evento.target.value)}
          placeholder="Nombre del rival"
        />
        <Button type="submit">Cargar rival</Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Alcanza con el nombre. El resto se puede completar después.
      </p>
      <Input
        value={busqueda}
        onChange={(evento) => setBusqueda(evento.target.value)}
        placeholder="Buscar en la lista compartida"
      />
      <ul className="divide-y divide-border rounded-md border border-border">
        {rivales.map((rival) => (
          <li key={rival.id}>
            <button
              type="button"
              onClick={() => {
                onElegir(rival.id);
                setMasDatos(false);
              }}
              className="flex w-full items-center justify-between px-3 py-3 text-left"
            >
              <span>{rival.nombre}</span>
              <span className="text-sm text-muted-foreground">
                {rival.clubVinculado ?? "Sin club"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {elegido ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">{elegido.nombre}</h2>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMasDatos(!masDatos)}
            >
              {masDatos ? "Ocultar datos" : "Completar datos"}
            </Button>
          </div>
          {masDatos ? (
            <FichaCompleta
              key={elegido.id}
              rival={elegido}
              onGuardar={onGuardar}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {datosOpcionales(elegido)
                ? "Este rival ya tiene datos además del nombre."
                : "Todavía es solo un nombre."}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function VarianteC({
  rivales,
  busqueda,
  setBusqueda,
  elegido,
  onElegir,
  onGuardar,
  onNuevo,
}: {
  rivales: Rival[];
  busqueda: string;
  setBusqueda: (valor: string) => void;
  elegido: Rival;
  onElegir: (id: string) => void;
  onGuardar: (rival: Rival) => void;
  onNuevo: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1">
          <Label htmlFor="buscar-rival">Buscar</Label>
          <Input
            id="buscar-rival"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
          />
        </div>
        <Button type="button" onClick={onNuevo}>
          Nuevo rival
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {rivales.map((rival) => (
          <Button
            key={rival.id}
            type="button"
            variant={rival.id === elegido.id ? "default" : "outline"}
            onClick={() => onElegir(rival.id)}
          >
            {rival.nombre}
          </Button>
        ))}
      </div>
      <section className="rounded-md border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">Identidad</p>
        <h2 className="mt-1 text-2xl font-medium">{elegido.nombre}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {elegido.colores || "Sin colores"} · {elegido.sedes.length}{" "}
          {elegido.sedes.length === 1 ? "sede" : "sedes"}
        </p>
      </section>
      <FichaCompleta
        key={elegido.id}
        rival={elegido}
        onGuardar={onGuardar}
        comoClub
      />
    </div>
  );
}

function FichaCompleta({
  rival,
  onGuardar,
  comoClub = false,
}: {
  rival: Rival;
  onGuardar: (rival: Rival) => void;
  comoClub?: boolean;
}) {
  const [borrador, setBorrador] = useState(rival);
  const [club, setClub] = useState(rival.clubVinculado ?? "");

  const actual = borrador.id === rival.id ? borrador : rival;

  function set<K extends keyof Rival>(campo: K, valor: Rival[K]) {
    setBorrador({ ...actual, [campo]: valor });
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        onGuardar({ ...actual, clubVinculado: club || null });
      }}
    >
      <Campo
        id={`${rival.id}-nombre`}
        etiqueta="Nombre"
        valor={actual.nombre}
        onChange={(valor) => set("nombre", valor)}
      />
      <Campo
        id={`${rival.id}-colores`}
        etiqueta="Colores"
        valor={actual.colores}
        onChange={(valor) => set("colores", valor)}
        opcional
      />
      <div className={comoClub ? "grid gap-4 sm:grid-cols-2" : "flex flex-col gap-4"}>
        <Campo
          id={`${rival.id}-telefono`}
          etiqueta="Teléfono"
          valor={actual.telefono}
          onChange={(valor) => set("telefono", valor)}
          opcional
        />
        <Campo
          id={`${rival.id}-email`}
          etiqueta="Email"
          valor={actual.email}
          onChange={(valor) => set("email", valor)}
          opcional
        />
      </div>
      <Campo
        id={`${rival.id}-direccion`}
        etiqueta="Dirección"
        valor={actual.direccion}
        onChange={(valor) => set("direccion", valor)}
        opcional
      />
      <Campo
        id={`${rival.id}-web`}
        etiqueta="Web"
        valor={actual.web}
        onChange={(valor) => set("web", valor)}
        opcional
      />
      <Campo
        id={`${rival.id}-redes`}
        etiqueta="Redes"
        valor={actual.redes}
        onChange={(valor) => set("redes", valor)}
        opcional
      />
      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium">Sedes</legend>
        {actual.sedes.map((sede, indice) => (
          <div key={`${rival.id}-sede-${indice}`} className="grid gap-2 sm:grid-cols-2">
            <Input
              value={sede.nombre}
              onChange={(evento) => {
                const sedes = actual.sedes.map((item, i) =>
                  i === indice ? { ...item, nombre: evento.target.value } : item,
                );
                set("sedes", sedes);
              }}
              placeholder="Nombre"
            />
            <Input
              value={sede.direccion}
              onChange={(evento) => {
                const sedes = actual.sedes.map((item, i) =>
                  i === indice ? { ...item, direccion: evento.target.value } : item,
                );
                set("sedes", sedes);
              }}
              placeholder="Dirección"
            />
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          onClick={() =>
            set("sedes", [...actual.sedes, { nombre: "", direccion: "", maps: "" }])
          }
        >
          Agregar sede
        </Button>
      </fieldset>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${rival.id}-club`}>Vincular a un club de la app</Label>
        <select
          id={`${rival.id}-club`}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={club}
          onChange={(evento) => setClub(evento.target.value)}
        >
          <option value="">Sin vincular</option>
          {CLUBES.map((nombre) => (
            <option key={nombre} value={nombre}>
              {nombre}
            </option>
          ))}
        </select>
        <p className="text-sm text-muted-foreground">
          En la app esto lo hace el Super Admin. El nombre visible no cambia solo.
        </p>
      </div>
      <Button type="submit" className="w-fit">
        Guardar rival
      </Button>
    </form>
  );
}

function Campo({
  id,
  etiqueta,
  valor,
  onChange,
  opcional = false,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
  opcional?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>
        {etiqueta}
        {opcional ? (
          <span className="font-normal text-muted-foreground"> · opcional</span>
        ) : null}
      </Label>
      <Input id={id} value={valor} onChange={(evento) => onChange(evento.target.value)} />
    </div>
  );
}
