"use client";

/** Los paneles del editor de elementos personalizados (#240): qué piezas hay y cómo es la elegida. */

import { useId, useState, type ReactNode } from "react";
import { Copy, Minus, Plus, Trash2 } from "lucide-react";
import {
  ajustarDimension,
  ajustarPosicion,
  ajustarRotacion,
  COLORES_PIEZA,
  llevaTexto,
  PASOS_PIEZA,
  PIEZAS_MAXIMAS,
  siguientePaso,
  TECHOS,
  TEXTO_MAXIMO,
  tipoPieza,
  TIPOS_PIEZA,
  type ClaveTipoPieza,
  type PiezaPersonalizada,
} from "@/dominio/elemento-personalizado";
import { COLOR_CLUB, COLOR_CLUB_2, PALETA_3D } from "@/dominio/piezas-3d";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import type { PiezaEnEditor } from "./lienzo-elemento";

const DIBUJO: Record<ClaveTipoPieza, ReactNode> = {
  caja: <path d="M3 9l7-3 11 3v8l-7 3-11-3zM3 9l11 3 7-3M14 12v8" />,
  arco: <path d="M3 20v-7a9 9 0 0 1 18 0v7h-4v-7a5 5 0 0 0-10 0v7z" />,
  cilindro: <path d="M8 5c0-1.1 1.8-2 4-2s4 .9 4 2-1.8 2-4 2-4-.9-4-2zv14c0 1.1 1.8 2 4 2s4-.9 4-2V5" />,
  techo: <path d="M2 18L7 7h11l4 11zM7 7l5 11" />,
  rampa: <path d="M3 19h18V7z" />,
  arbol: <path d="M12 21v-7M12 3l5 4v5l-5 3-5-3V7zM12 14l3-3" />,
};

function IconoPieza({ tipo }: { tipo: ClaveTipoPieza }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden className="size-6">
      {DIBUJO[tipo]}
    </svg>
  );
}

export function PaletaPiezas({ cantidad, onAgregar }: { cantidad: number; onAgregar: (tipo: ClaveTipoPieza) => void }) {
  const lleno = cantidad >= PIEZAS_MAXIMAS;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2">
        {TIPOS_PIEZA.map(({ clave, nombre }) => (
          <button
            key={clave}
            type="button"
            disabled={lleno}
            aria-label={`Agregar ${nombre.toLocaleLowerCase("es")}`}
            onClick={() => onAgregar(clave)}
            className="flex flex-col items-center gap-1 rounded-md border border-border px-2 py-2.5 text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            <IconoPieza tipo={clave} />
            {nombre}
          </button>
        ))}
      </div>
      {lleno ? (
        <p className="text-xs text-muted-foreground">Llegaste al máximo de {PIEZAS_MAXIMAS} piezas.</p>
      ) : null}
    </div>
  );
}

const VARIABLE: Record<string, string> = { [COLOR_CLUB]: "var(--primary)", [COLOR_CLUB_2]: "var(--secundario)" };

const muestraDe = (pieza: PiezaPersonalizada) => {
  if (pieza.tipo === "arbol") return PALETA_3D.hojas[1];
  const { color } = COLORES_PIEZA.find((c) => c.clave === pieza.color)!;
  return VARIABLE[color] ?? color;
};

export function ListaPiezas({
  piezas,
  seleccion,
  onElegir,
  onDuplicar,
  onEliminar,
}: {
  piezas: readonly PiezaEnEditor[];
  seleccion: string | null;
  onElegir: (id: string) => void;
  onDuplicar: (id: string) => void;
  onEliminar: (id: string) => void;
}) {
  if (piezas.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no hay piezas. Agregá la primera.</p>;
  }
  return (
    <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
      {piezas.map((pieza, i) => {
        const elegida = pieza.id === seleccion;
        const nombre = `${tipoPieza(pieza.tipo).nombre} ${i + 1}`;
        return (
          <li
            key={pieza.id}
            className={cn("flex items-center gap-1 rounded-md border pr-1", elegida ? "border-foreground bg-muted" : "border-transparent")}
          >
            <button
              type="button"
              aria-pressed={elegida}
              onClick={() => onElegir(pieza.id)}
              className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span aria-hidden className="size-4 shrink-0 rounded-sm border border-border" style={{ backgroundColor: muestraDe(pieza) }} />
              <span className="truncate">
                {nombre}
                {pieza.texto ? <span className="text-muted-foreground"> · «{pieza.texto}»</span> : null}
              </span>
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Duplicar"
              aria-label={`Duplicar ${nombre}`}
              disabled={piezas.length >= PIEZAS_MAXIMAS}
              onClick={() => onDuplicar(pieza.id)}
            >
              <Copy />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Eliminar"
              aria-label={`Eliminar ${nombre}`}
              className="text-destructive"
              onClick={() => onEliminar(pieza.id)}
            >
              <Trash2 />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

const escribir = (valor: number) => String(valor).replace(".", ",");
const leer = (texto: string) => (texto.trim() === "" ? NaN : Number(texto.trim().replace(",", ".")));

/**
 * Un número que se cambia de a pasos o escribiéndolo. Lo escrito se acomoda
 * con `ajustar` y se ve ajustado al salir del campo.
 */
function CampoConPasos({
  etiqueta,
  unidad,
  valor,
  ajustar,
  siguiente,
  onCambio,
}: {
  etiqueta: string;
  unidad: string;
  valor: number;
  ajustar: (valor: number) => number;
  /** El valor que sigue para arriba o para abajo, antes de ajustarlo. */
  siguiente: (valor: number, sentido: -1 | 1) => number;
  onCambio: (valor: number) => void;
}) {
  const id = useId();
  /** Lo que se está escribiendo, o null si el campo muestra el valor. */
  const [texto, setTexto] = useState<string | null>(null);
  const cambiar = (nuevo: number) => {
    if (nuevo !== valor) onCambio(nuevo);
  };
  const mover = (sentido: -1 | 1) => {
    setTexto(null);
    cambiar(ajustar(siguiente(valor, sentido)));
  };
  const boton = (sentido: -1 | 1) => {
    const Icono = sentido === 1 ? Plus : Minus;
    return (
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        aria-label={`${etiqueta}: ${sentido === 1 ? "más" : "menos"}`}
        disabled={ajustar(siguiente(valor, sentido)) === valor}
        onClick={() => mover(sentido)}
      >
        <Icono />
      </Button>
    );
  };
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id} className="font-normal">
        {etiqueta}
      </Label>
      <div className="flex shrink-0 items-center gap-1.5">
        {boton(-1)}
        <div className="relative">
          <Input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            className="h-9 w-20 pr-7 text-right tabular-nums"
            value={texto ?? escribir(valor)}
            onChange={(evento) => {
              setTexto(evento.target.value);
              const n = leer(evento.target.value);
              if (Number.isFinite(n)) cambiar(ajustar(n));
            }}
            onBlur={() => setTexto(null)}
            onKeyDown={(evento) => {
              if (evento.key !== "ArrowUp" && evento.key !== "ArrowDown") return;
              evento.preventDefault();
              mover(evento.key === "ArrowUp" ? 1 : -1);
            }}
          />
          <span aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
            {unidad}
          </span>
        </div>
        {boton(1)}
      </div>
    </div>
  );
}

const POSICIONES = [
  { eje: "x", etiqueta: "X · a la derecha" },
  { eje: "y", etiqueta: "Y · altura", min: 0 },
  { eje: "z", etiqueta: "Z · al frente" },
] as const satisfies readonly { eje: "x" | "y" | "z"; etiqueta: string; min?: number }[];

const DIMENSIONES = [
  { lado: "ancho", etiqueta: "Ancho" },
  { lado: "alto", etiqueta: "Alto" },
  { lado: "profundidad", etiqueta: "Profundidad" },
] as const;

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{titulo}</legend>
      {children}
    </fieldset>
  );
}

/** Las opciones de una pieza como botones, de a una elegida. */
const claseOpcion =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:ring-2 aria-checked:ring-foreground aria-checked:ring-offset-2 aria-checked:ring-offset-background";

export function PropiedadesPieza({
  pieza,
  onCambio,
}: {
  pieza: PiezaEnEditor;
  onCambio: (cambios: Partial<PiezaPersonalizada>) => void;
}) {
  const idTexto = useId();
  return (
    <div className="flex flex-col gap-5">
      <Grupo titulo="Posición">
        {POSICIONES.map(({ eje, etiqueta, ...limite }) => (
          <CampoConPasos
            key={eje}
            etiqueta={etiqueta}
            unidad="m"
            valor={pieza[eje]}
            ajustar={(v) => ajustarPosicion(v, "min" in limite ? limite.min : undefined)}
            siguiente={(v, sentido) => v + PASOS_PIEZA.posicion * sentido}
            onCambio={(v) => onCambio({ [eje]: v })}
          />
        ))}
      </Grupo>

      <Grupo titulo="Dimensiones">
        {DIMENSIONES.map(({ lado, etiqueta }) => (
          <CampoConPasos
            key={lado}
            etiqueta={etiqueta}
            unidad="m"
            valor={pieza[lado]}
            ajustar={(v) => ajustarDimension(v, lado)}
            siguiente={(v, sentido) => siguientePaso(v, PASOS_PIEZA[lado].paso, sentido)}
            onCambio={(v) => onCambio({ [lado]: v })}
          />
        ))}
      </Grupo>

      <Grupo titulo="Rotación">
        <CampoConPasos
          etiqueta="Sentido horario"
          unidad="°"
          valor={pieza.rotacion}
          ajustar={ajustarRotacion}
          siguiente={(v, sentido) => v + PASOS_PIEZA.rotacion * sentido}
          onCambio={(rotacion) => onCambio({ rotacion })}
        />
      </Grupo>

      {pieza.tipo === "techo" ? (
        <Grupo titulo="Forma">
          <div role="radiogroup" aria-label="Forma del techo" className="grid grid-cols-2 gap-3">
            {TECHOS.map(({ clave, nombre }) => (
              <button
                key={clave}
                type="button"
                role="radio"
                aria-checked={pieza.techo === clave}
                onClick={() => onCambio({ techo: clave })}
                className={cn("h-9 rounded-md border border-border text-sm hover:bg-muted", claseOpcion)}
              >
                {nombre}
              </button>
            ))}
          </div>
        </Grupo>
      ) : null}

      {pieza.tipo === "arbol" ? null : (
        <Grupo titulo="Color">
          <div role="radiogroup" aria-label="Color de la pieza" className="flex flex-wrap gap-3">
            {COLORES_PIEZA.map(({ clave, nombre, color }) => (
              <button
                key={clave}
                type="button"
                role="radio"
                aria-checked={pieza.color === clave}
                aria-label={nombre}
                title={nombre}
                onClick={() => onCambio({ color: clave })}
                className={cn("size-9 rounded-md border border-border", claseOpcion)}
                style={{ backgroundColor: VARIABLE[color] ?? color }}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {COLORES_PIEZA.find((c) => c.clave === pieza.color)?.nombre}
          </p>
        </Grupo>
      )}

      {llevaTexto(pieza.tipo) ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={idTexto}>
            Texto <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id={idTexto}
            value={pieza.texto ?? ""}
            maxLength={TEXTO_MAXIMO}
            autoComplete="off"
            onChange={(evento) => onCambio({ texto: evento.target.value || null })}
          />
          <p className="text-xs text-muted-foreground">
            {pieza.tipo === "arco" ? "Va en el frente y sigue la curva del arco." : "Va en el frente, como en un cartel."}
          </p>
        </div>
      ) : null}
    </div>
  );
}
