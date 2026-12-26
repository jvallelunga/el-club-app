"use client";

import {
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, GripVertical, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { destinoAlArrastrar, moverEnLista, ordenarSegun } from "@/dominio/orden-de-lista";
import type { ResultadoSimple } from "@/dominio/resultado";
import { Button } from "@/ui/nativos/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ui/nativos/dropdown-menu";

type Item = { id: string; nombre: string };

type Arrastre = {
  desde: number;
  hacia: number;
  corrimiento: number;
  altos: number[];
};

/**
 * Lista corta con orden propio: número, nombre, asa para arrastrar y menú `⋯`.
 * Con el foco en el asa también se mueve con las flechas del teclado. En el
 * celular los botones de subir y bajar pasan al menú, para dejarle lugar al
 * nombre.
 *
 * El orden nuevo se ve en el momento; si no se pudo guardar, vuelve al anterior.
 */
export function ListaOrdenable<T extends Item>({
  etiqueta,
  items,
  mover,
  opciones,
}: {
  etiqueta: string;
  items: readonly T[];
  /** `hacia` cuenta desde 1. */
  mover: (id: string, hacia: number) => Promise<ResultadoSimple>;
  /** Las opciones del menú de la fila, cada una un `DropdownMenuItem`. */
  opciones: (item: T) => ReactNode;
}) {
  const router = useRouter();
  const idAyuda = useId();
  const lista = useRef<HTMLOListElement>(null);
  /** Dónde se agarró la fila, medido desde el borde de la lista: así el scroll no la corre. */
  const agarre = useRef(0);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const [elegido, setElegido] = useState<{ base: readonly T[]; ids: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [guardando, iniciar] = useTransition();

  // Vale hasta que llega la lista nueva del servidor.
  const visibles =
    elegido && (guardando || elegido.base === items) ? ordenarSegun(items, elegido.ids) : items;

  function llevar(desde: number, hacia: number) {
    if (desde === hacia || hacia < 0 || hacia >= visibles.length) return;
    const { id, nombre } = visibles[desde];
    setError(null);
    setElegido({ base: items, ids: moverEnLista(visibles.map((i) => i.id), desde, hacia) });
    setAviso(`${nombre}: lugar ${hacia + 1} de ${visibles.length}.`);
    iniciar(async () => {
      const resultado = await mover(id, hacia + 1);
      if (!resultado.ok) {
        setElegido(null);
        setAviso("");
        setError(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  const alturaEnLista = (evento: PointerEvent) =>
    evento.clientY - (lista.current?.getBoundingClientRect().top ?? 0);

  function agarrar(evento: PointerEvent<HTMLButtonElement>, desde: number) {
    if (evento.button !== 0 || !lista.current) return;
    evento.currentTarget.setPointerCapture(evento.pointerId);
    agarre.current = alturaEnLista(evento);
    setArrastre({
      desde,
      hacia: desde,
      corrimiento: 0,
      altos: Array.from(lista.current.children, (fila) => fila.getBoundingClientRect().height),
    });
  }

  function arrastrar(evento: PointerEvent) {
    if (!arrastre) return;
    const corrimiento = alturaEnLista(evento) - agarre.current;
    setArrastre({
      ...arrastre,
      corrimiento,
      hacia: destinoAlArrastrar(arrastre.altos, arrastre.desde, corrimiento),
    });
  }

  function soltar() {
    if (!arrastre) return;
    setArrastre(null);
    llevar(arrastre.desde, arrastre.hacia);
  }

  function conTeclado(evento: KeyboardEvent, indice: number) {
    if (evento.key === "Escape" && arrastre) {
      setArrastre(null);
      return;
    }
    const paso = evento.key === "ArrowUp" ? -1 : evento.key === "ArrowDown" ? 1 : 0;
    if (paso === 0) return;
    evento.preventDefault();
    llevar(indice, indice + paso);
  }

  return (
    <div className="flex flex-col gap-3">
      <p id={idAyuda} className="sr-only">
        Arrastrá para cambiar el orden, o usá las flechas arriba y abajo del teclado.
      </p>
      <ol
        ref={lista}
        aria-label={etiqueta}
        className="divide-y divide-border rounded-md border border-border bg-card"
      >
        {visibles.map((item, indice) => (
          <li
            key={item.id}
            style={estiloAlArrastrar(arrastre, indice)}
            className={cn(
              "flex min-h-14 items-center gap-2 bg-card px-2 py-2 first:rounded-t-md last:rounded-b-md",
              arrastre && "select-none",
              arrastre && indice !== arrastre.desde && "transition-transform duration-150",
              indice === arrastre?.desde && "relative z-10 rounded-md shadow-md ring-1 ring-border",
            )}
          >
            <button
              type="button"
              aria-label={`Mover ${item.nombre}`}
              aria-describedby={idAyuda}
              className={cn(
                "flex size-10 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                indice === arrastre?.desde ? "cursor-grabbing" : "cursor-grab",
              )}
              onPointerDown={(evento) => agarrar(evento, indice)}
              onPointerMove={arrastrar}
              onPointerUp={soltar}
              onPointerCancel={() => setArrastre(null)}
              onKeyDown={(evento) => conTeclado(evento, indice)}
            >
              <GripVertical aria-hidden className="size-4" />
            </button>
            <span className="w-6 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
              {indice + 1}
            </span>
            <span className="min-w-0 flex-1 px-2 text-sm font-medium break-words">
              {item.nombre}
            </span>
            <div className="hidden items-center gap-1 sm:flex">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Subir ${item.nombre}`}
                disabled={indice === 0}
                onClick={() => llevar(indice, indice - 1)}
              >
                <ChevronUp />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Bajar ${item.nombre}`}
                disabled={indice === visibles.length - 1}
                onClick={() => llevar(indice, indice + 1)}
              >
                <ChevronDown />
              </Button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="max-sm:size-10"
                  aria-label={`Opciones de ${item.nombre}`}
                >
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem
                  className="sm:hidden"
                  disabled={indice === 0}
                  onSelect={() => llevar(indice, indice - 1)}
                >
                  <ArrowUp />
                  Subir
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="sm:hidden"
                  disabled={indice === visibles.length - 1}
                  onSelect={() => llevar(indice, indice + 1)}
                >
                  <ArrowDown />
                  Bajar
                </DropdownMenuItem>
                {opciones(item)}
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        {aviso}
      </p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** La fila agarrada sigue al puntero; las que quedan en el medio le hacen lugar. */
function estiloAlArrastrar(arrastre: Arrastre | null, indice: number) {
  if (!arrastre) return undefined;
  const { desde, hacia, corrimiento, altos } = arrastre;
  if (indice === desde) return { transform: `translateY(${corrimiento}px)` };
  if (indice > desde && indice <= hacia) return { transform: `translateY(${-altos[desde]}px)` };
  if (indice < desde && indice >= hacia) return { transform: `translateY(${altos[desde]}px)` };
  return undefined;
}
