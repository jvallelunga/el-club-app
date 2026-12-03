"use client";

/** PROTOTIPO (#55), variante C: índice de personas y el legajo abierto al lado. */

import { useState } from "react";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { cn } from "@/lib/utils";
import {
  BORRADOR_VACIO,
  fechaCorta,
  hayErrores,
  nombreCompleto,
  textoSexo,
  validarBorrador,
  type Borrador,
  type ErroresSocio,
  type ResultadoCarga,
  type Socio,
} from "./datos";
import { CAMPO, ErrorCampo, FotoSocio, fotoDesdeArchivo } from "./piezas";

export function VarianteC({
  socios,
  cargar,
  borrar,
}: {
  socios: Socio[];
  cargar: (borrador: Borrador) => ResultadoCarga;
  borrar: (id: string) => void;
}) {
  const [modo, setModo] = useState<"ver" | "cargar">(socios[0] ? "ver" : "cargar");
  const [seleccionado, setSeleccionado] = useState<string | null>(socios[0]?.id ?? null);
  const [pidiendo, setPidiendo] = useState(false);
  const socio = socios.find((item) => item.id === seleccionado) ?? null;
  const viendo = modo === "ver" && socio;

  function elegir(id: string) {
    setSeleccionado(id);
    setModo("ver");
    setPidiendo(false);
  }

  function empezarAlta() {
    setModo("cargar");
    setPidiendo(false);
  }

  return (
    <div className="flex flex-col gap-4 pb-24 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="flex flex-col gap-3">
        <Button
          type="button"
          className="h-10"
          variant={modo === "cargar" ? "default" : "outline"}
          onClick={empezarAlta}
        >
          Cargar socio
        </Button>
        <ul className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
          {socios.map((item) => {
            const activo = modo === "ver" && item.id === socio?.id;
            return (
              <li key={item.id} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  onClick={() => elegir(item.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left",
                    activo ? "bg-muted font-medium" : "hover:bg-muted/60",
                  )}
                  aria-current={activo ? "true" : undefined}
                >
                  <FotoSocio
                    nombre={item.nombre}
                    apellido={item.apellido}
                    foto={item.foto}
                    className="size-9 rounded-full text-xs"
                  />
                  <span className="hidden truncate lg:inline">{nombreCompleto(item)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {socios.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay socios.</p>
        ) : null}
      </div>

      {modo === "cargar" || !viendo ? (
        <FormularioLegajo
          socios={socios}
          onCargar={cargar}
          alCargar={(id) => {
            setSeleccionado(id);
            setModo("ver");
          }}
        />
      ) : (
        <Legajo
          socio={socio}
          pidiendo={pidiendo}
          onPedir={() => setPidiendo(true)}
          onCancelar={() => setPidiendo(false)}
          onBorrar={() => {
            borrar(socio.id);
            setPidiendo(false);
            const queda = socios.filter((item) => item.id !== socio.id);
            setSeleccionado(queda[0]?.id ?? null);
            setModo(queda[0] ? "ver" : "cargar");
          }}
        />
      )}
    </div>
  );
}

function Legajo({
  socio,
  pidiendo,
  onPedir,
  onCancelar,
  onBorrar,
}: {
  socio: Socio;
  pidiendo: boolean;
  onPedir: () => void;
  onCancelar: () => void;
  onBorrar: () => void;
}) {
  return (
    <article className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 md:p-8">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <FotoSocio
          nombre={socio.nombre}
          apellido={socio.apellido}
          foto={socio.foto}
          className="size-36 rounded-2xl text-3xl"
        />
        <div>
          <h2 className="text-2xl font-medium tracking-tight">
            {socio.nombre} {socio.apellido}
          </h2>
          <p className="text-sm text-muted-foreground">Socio de Los Cardos</p>
        </div>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Dato etiqueta="Documento" valor={socio.documento} />
        <Dato etiqueta="Fecha de nacimiento" valor={fechaCorta(socio.nacimiento)} />
        <Dato etiqueta="Sexo" valor={textoSexo(socio.sexo)} />
        <Dato etiqueta="Foto" valor={socio.foto ? "Cargada" : "Sin foto"} />
      </dl>
      {pidiendo ? (
        <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm">
            ¿Borrar a {socio.nombre} {socio.apellido}? Deja de ser socio del club. No se puede deshacer.
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancelar}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" onClick={onBorrar}>
              Borrar socio
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="ghost" className="self-start text-destructive" onClick={onPedir}>
          Borrar socio
        </Button>
      )}
    </article>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-base">{valor}</dd>
    </div>
  );
}

function FormularioLegajo({
  socios,
  onCargar,
  alCargar,
}: {
  socios: Socio[];
  onCargar: (borrador: Borrador) => ResultadoCarga;
  alCargar: (id: string) => void;
}) {
  const [borrador, setBorrador] = useState<Borrador>(BORRADOR_VACIO);
  const [errores, setErrores] = useState<ErroresSocio>({});
  const [intento, setIntento] = useState(false);
  const visibles = intento ? errores : {};

  function cambiar(parcial: Partial<Borrador>) {
    const siguiente = { ...borrador, ...parcial };
    setBorrador(siguiente);
    if (intento) setErrores(validarBorrador(siguiente, socios));
  }

  return (
    <form
      className="flex flex-col gap-6 rounded-2xl border border-dashed border-border p-5 md:p-8"
      onSubmit={(evento) => {
        evento.preventDefault();
        setIntento(true);
        const siguientes = validarBorrador(borrador, socios);
        setErrores(siguientes);
        if (hayErrores(siguientes)) return;
        const resultado = onCargar(borrador);
        if (!resultado.ok) {
          setErrores(resultado.errores);
          return;
        }
        alCargar(resultado.socio.id);
      }}
    >
      <div>
        <h2 className="text-2xl font-medium tracking-tight">Nuevo socio</h2>
        <p className="text-sm text-muted-foreground">El legajo se completa acá, en la misma página.</p>
      </div>
      <label className="flex flex-col items-start gap-2">
        <FotoSocio
          nombre={borrador.nombre || "?"}
          apellido={borrador.apellido || "?"}
          foto={borrador.foto}
          className="size-36 rounded-2xl text-3xl"
        />
        <span className="text-sm font-medium">Foto, opcional</span>
        <input
          type="file"
          accept="image/*"
          onChange={(evento) => cambiar({ foto: fotoDesdeArchivo(evento.target.files?.[0]) })}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="legajo-nombre" etiqueta="Nombre" valor={borrador.nombre} error={visibles.nombre} onChange={(nombre) => cambiar({ nombre })} />
        <Campo id="legajo-apellido" etiqueta="Apellido" valor={borrador.apellido} error={visibles.apellido} onChange={(apellido) => cambiar({ apellido })} />
        <Campo id="legajo-documento" etiqueta="Documento" valor={borrador.documento} error={visibles.documento} onChange={(documento) => cambiar({ documento })} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="legajo-nacimiento">Fecha de nacimiento</Label>
          <Input
            id="legajo-nacimiento"
            type="date"
            value={borrador.nacimiento}
            onChange={(evento) => cambiar({ nacimiento: evento.target.value })}
            className={CAMPO}
            aria-invalid={Boolean(visibles.nacimiento)}
          />
          <ErrorCampo texto={visibles.nacimiento} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="legajo-sexo">Sexo</Label>
          <select
            id="legajo-sexo"
            value={borrador.sexo}
            onChange={(evento) => cambiar({ sexo: evento.target.value as Borrador["sexo"] })}
            className={`${CAMPO} w-full border border-input bg-transparent`}
            aria-invalid={Boolean(visibles.sexo)}
          >
            <option value="">Elegí</option>
            <option value="M">Masculino</option>
            <option value="F">Femenino</option>
          </select>
          <ErrorCampo texto={visibles.sexo} />
        </div>
      </div>
      <Button type="submit" className="h-11 self-start px-6">
        Cargar socio
      </Button>
    </form>
  );
}

function Campo({
  id,
  etiqueta,
  valor,
  error,
  onChange,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  error?: string;
  onChange: (valor: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        value={valor}
        onChange={(evento) => onChange(evento.target.value)}
        className={CAMPO}
        aria-invalid={Boolean(error)}
        autoComplete="off"
      />
      <ErrorCampo texto={error} />
    </div>
  );
}
