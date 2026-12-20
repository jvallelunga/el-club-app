"use client";

/**
 * Prototipo descartable de #201.
 * Tres variantes del alta de un torneo, en `?variant=`:
 * A formulario en una columna, B dos paneles, C pasos.
 */

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CONDICION_VACIA, type Condicion } from "@/dominio/condicion";
import { EditorCondicion } from "@/ui/compartidos/editor-condicion";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

const VARIANTES = ["A", "B", "C"] as const;
type Variante = (typeof VARIANTES)[number];

const NOMBRE_VARIANTE: Record<Variante, string> = {
  A: "Una columna",
  B: "Dos paneles",
  C: "Pasos",
};

const DESEMPATE_RUGBY = [
  "Puntos entre los igualados",
  "Tries entre los igualados",
  "Diferencia de tantos entre los igualados",
  "Diferencia de tantos en la tabla",
  "Tantos a favor",
];

type BonusOfensivo = "tries" | "diferencia";

type Borrador = {
  nombre: string;
  deporte: string;
  anio: string;
  condicion: Condicion;
  ganado: string;
  empate: string;
  perdido: string;
  bonusOfensivo: BonusOfensivo;
  umbralOfensivo: string;
  puntosOfensivo: string;
  margenDerrota: string;
  puntosDefensivo: string;
  desempate: string[];
};

function borradorInicial(): Borrador {
  return {
    nombre: "Torneo del Interior",
    deporte: "Rugby",
    anio: "2026",
    condicion: CONDICION_VACIA,
    ganado: "4",
    empate: "2",
    perdido: "0",
    bonusOfensivo: "tries",
    umbralOfensivo: "4",
    puntosOfensivo: "1",
    margenDerrota: "7",
    puntosDefensivo: "1",
    desempate: [...DESEMPATE_RUGBY],
  };
}

function esVariante(valor: string | null): valor is Variante {
  return valor === "A" || valor === "B" || valor === "C";
}

export function PrototipoTorneo() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pedida = searchParams.get("variant");
  const variante: Variante = esVariante(pedida) ? pedida : "A";
  const [borrador, setBorrador] = useState(borradorInicial);
  const [paso, setPaso] = useState(0);

  function irA(siguiente: Variante) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", siguiente);
    router.replace(`${pathname}?${params.toString()}`);
  }

  function ciclar(delta: number) {
    const indice = VARIANTES.indexOf(variante);
    const siguiente = VARIANTES[(indice + delta + VARIANTES.length) % VARIANTES.length];
    irA(siguiente);
  }

  const pasos = ["Datos", "Condición", "Puntuación", "Desempate"];

  return (
    <div className="flex w-full flex-col gap-4 pb-24">
      <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
        Prototipo de #201. No se guarda. Variante {variante}: {NOMBRE_VARIANTE[variante]}.
      </p>
      {variante === "A" ? (
        <div className="flex flex-col gap-6">
          <BloqueDatos borrador={borrador} setBorrador={setBorrador} />
          <BloqueCondicion borrador={borrador} setBorrador={setBorrador} />
          <BloquePuntuacion borrador={borrador} setBorrador={setBorrador} />
          <BloqueDesempate borrador={borrador} setBorrador={setBorrador} />
        </div>
      ) : null}
      {variante === "B" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <BloqueDatos borrador={borrador} setBorrador={setBorrador} />
            <BloqueCondicion borrador={borrador} setBorrador={setBorrador} />
          </div>
          <div className="flex flex-col gap-6">
            <BloquePuntuacion borrador={borrador} setBorrador={setBorrador} />
            <BloqueDesempate borrador={borrador} setBorrador={setBorrador} />
          </div>
        </div>
      ) : null}
      {variante === "C" ? (
        <div className="flex flex-col gap-4">
          <ol className="flex flex-wrap gap-2">
            {pasos.map((nombre, indice) => (
              <li key={nombre}>
                <Button
                  type="button"
                  variant={indice === paso ? "default" : "outline"}
                  onClick={() => setPaso(indice)}
                >
                  {indice + 1}. {nombre}
                </Button>
              </li>
            ))}
          </ol>
          {paso === 0 ? <BloqueDatos borrador={borrador} setBorrador={setBorrador} /> : null}
          {paso === 1 ? <BloqueCondicion borrador={borrador} setBorrador={setBorrador} /> : null}
          {paso === 2 ? <BloquePuntuacion borrador={borrador} setBorrador={setBorrador} /> : null}
          {paso === 3 ? <BloqueDesempate borrador={borrador} setBorrador={setBorrador} /> : null}
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={paso === 0} onClick={() => setPaso(paso - 1)}>
              Anterior
            </Button>
            <Button
              type="button"
              disabled={paso === pasos.length - 1}
              onClick={() => setPaso(paso + 1)}
            >
              Siguiente
            </Button>
          </div>
        </div>
      ) : null}
      <BarraVariantes
        variante={variante}
        onAnterior={() => ciclar(-1)}
        onSiguiente={() => ciclar(1)}
      />
    </div>
  );
}

function BloqueDatos({
  borrador,
  setBorrador,
}: {
  borrador: Borrador;
  setBorrador: (borrador: Borrador) => void;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <h2 className="font-display text-xl uppercase">Datos del torneo</h2>
      <Campo
        id="nombre"
        etiqueta="Nombre"
        valor={borrador.nombre}
        onChange={(nombre) => setBorrador({ ...borrador, nombre })}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo
          id="deporte"
          etiqueta="Deporte"
          valor={borrador.deporte}
          onChange={(deporte) => setBorrador({ ...borrador, deporte })}
        />
        <Campo
          id="anio"
          etiqueta="Año"
          valor={borrador.anio}
          onChange={(anio) => setBorrador({ ...borrador, anio })}
        />
      </div>
      <p className="text-sm text-muted-foreground">Logo opcional. Todavía no se carga en el prototipo.</p>
    </section>
  );
}

function BloqueCondicion({
  borrador,
  setBorrador,
}: {
  borrador: Borrador;
  setBorrador: (borrador: Borrador) => void;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <h2 className="font-display text-xl uppercase">Condición del torneo</h2>
      <p className="text-sm text-muted-foreground">
        Sin chequeos, puede jugar cualquier jugador de ese deporte en ese año.
      </p>
      <EditorCondicion
        etiqueta="Condición del torneo"
        condicion={borrador.condicion}
        onChange={(condicion) => setBorrador({ ...borrador, condicion })}
      />
    </section>
  );
}

function BloquePuntuacion({
  borrador,
  setBorrador,
}: {
  borrador: Borrador;
  setBorrador: (borrador: Borrador) => void;
}) {
  const esRugby = borrador.deporte.trim().toLowerCase().startsWith("rugby");
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <h2 className="font-display text-xl uppercase">Puntuación</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Campo id="ganado" etiqueta="Ganado" valor={borrador.ganado} onChange={(ganado) => setBorrador({ ...borrador, ganado })} />
        <Campo id="empate" etiqueta="Empate" valor={borrador.empate} onChange={(empate) => setBorrador({ ...borrador, empate })} />
        <Campo id="perdido" etiqueta="Perdido" valor={borrador.perdido} onChange={(perdido) => setBorrador({ ...borrador, perdido })} />
      </div>
      {esRugby ? (
        <div className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">Bonus ofensivo</legend>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="bonus"
                checked={borrador.bonusOfensivo === "tries"}
                onChange={() => setBorrador({ ...borrador, bonusOfensivo: "tries", umbralOfensivo: "4" })}
              />
              Al menos N tries
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="bonus"
                checked={borrador.bonusOfensivo === "diferencia"}
                onChange={() =>
                  setBorrador({ ...borrador, bonusOfensivo: "diferencia", umbralOfensivo: "3" })
                }
              />
              N tries más que el rival
            </label>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo
              id="umbral"
              etiqueta="N"
              valor={borrador.umbralOfensivo}
              onChange={(umbralOfensivo) => setBorrador({ ...borrador, umbralOfensivo })}
            />
            <Campo
              id="puntos-ofensivo"
              etiqueta="Puntos"
              valor={borrador.puntosOfensivo}
              onChange={(puntosOfensivo) => setBorrador({ ...borrador, puntosOfensivo })}
            />
            <Campo
              id="margen"
              etiqueta="Perdió por, o menos"
              valor={borrador.margenDerrota}
              onChange={(margenDerrota) => setBorrador({ ...borrador, margenDerrota })}
            />
            <Campo
              id="puntos-defensivo"
              etiqueta="Puntos"
              valor={borrador.puntosDefensivo}
              onChange={(puntosDefensivo) => setBorrador({ ...borrador, puntosDefensivo })}
            />
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Este deporte arranca sin bonus.</p>
      )}
    </section>
  );
}

function BloqueDesempate({
  borrador,
  setBorrador,
}: {
  borrador: Borrador;
  setBorrador: (borrador: Borrador) => void;
}) {
  function mover(indice: number, delta: number) {
    const destino = indice + delta;
    if (destino < 0 || destino >= borrador.desempate.length) return;
    const copia = [...borrador.desempate];
    const [item] = copia.splice(indice, 1);
    copia.splice(destino, 0, item);
    setBorrador({ ...borrador, desempate: copia });
  }

  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <h2 className="font-display text-xl uppercase">Desempate</h2>
      <ol className="flex flex-col gap-2">
        {borrador.desempate.map((criterio, indice) => (
          <li key={criterio} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm">
            <span>
              {indice + 1}. {criterio}
            </span>
            <span className="flex gap-1">
              <Button type="button" variant="outline" size="sm" onClick={() => mover(indice, -1)}>
                Subir
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => mover(indice, 1)}>
                Bajar
              </Button>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Campo({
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
      <Input id={id} value={valor} onChange={(evento) => onChange(evento.target.value)} />
    </div>
  );
}

function BarraVariantes({
  variante,
  onAnterior,
  onSiguiente,
}: {
  variante: Variante;
  onAnterior: () => void;
  onSiguiente: () => void;
}) {
  const visible = useMemo(() => process.env.NODE_ENV !== "production", []);
  if (!visible) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-background px-3 py-2 shadow-md">
      <Button type="button" variant="outline" size="sm" onClick={onAnterior} aria-label="Variante anterior">
        ←
      </Button>
      <span className="min-w-36 text-center text-sm">
        {variante} · {NOMBRE_VARIANTE[variante]}
      </span>
      <Button type="button" variant="outline" size="sm" onClick={onSiguiente} aria-label="Variante siguiente">
        →
      </Button>
    </div>
  );
}
