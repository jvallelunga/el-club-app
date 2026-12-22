"use client";

import { useId, type ReactNode } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

/** La barra de arriba de todo listado: el buscador primero, después los filtros. */
export function BarraDeLista({
  busqueda,
  onBuscar,
  placeholder,
  children,
  resumen,
}: {
  busqueda: string;
  onBuscar: (texto: string) => void;
  placeholder: string;
  /** Filtros, cada uno un `FiltroDeLista`. */
  children?: ReactNode;
  /** Conteos, alineados a la derecha. */
  resumen?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex w-full flex-col gap-1.5 sm:w-64">
        <Label htmlFor={id}>Buscar</Label>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={id}
            type="search"
            value={busqueda}
            onChange={(evento) => onBuscar(evento.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            className="h-10 pl-9"
          />
        </div>
      </div>
      {children}
      {resumen ? (
        <p className="ml-auto flex min-h-10 items-center text-right text-sm text-muted-foreground">
          <span>{resumen}</span>
        </p>
      ) : null}
    </div>
  );
}

export function FiltroDeLista({
  etiqueta,
  valor,
  onCambiar,
  children,
}: {
  etiqueta: string;
  valor: string;
  onCambiar: (valor: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-36 flex-1 flex-col gap-1.5 sm:w-40 sm:min-w-0 sm:flex-none">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Select
        id={id}
        className="h-10"
        value={valor}
        onChange={(evento) => onCambiar(evento.target.value)}
      >
        {children}
      </Select>
    </div>
  );
}

/** Las columnas dependen del ancho disponible: la grilla también va en formularios angostos. */
export function GrillaDeLista({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">{children}</ul>
    </div>
  );
}

const CLASE_ABRIR =
  "block max-w-full truncate text-left font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50";

/**
 * Una fila de la grilla. Con `href` u `onAbrir`, toda la tarjeta se toca. Lo que
 * vaya en `accion`, o con `relative z-10` dentro, sigue siendo tocable aparte.
 */
export function TarjetaDeLista({
  href,
  onAbrir,
  media,
  titulo,
  children,
  accion,
  className,
}: {
  href?: string;
  onAbrir?: () => void;
  /** Avatar o `IconoDeLista`. */
  media?: ReactNode;
  titulo: ReactNode;
  children?: ReactNode;
  accion?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "relative flex min-w-0 items-center gap-3 rounded-md border border-border bg-card px-3 py-3",
        href || onAbrir ? "hover:bg-muted" : null,
        className,
      )}
    >
      {media}
      <div className="min-w-0 flex-1">
        {href ? (
          <Link href={href} className={CLASE_ABRIR}>
            {titulo}
          </Link>
        ) : onAbrir ? (
          <button type="button" onClick={onAbrir} className={CLASE_ABRIR}>
            {titulo}
          </button>
        ) : (
          <p className="truncate font-medium">{titulo}</p>
        )}
        {children}
      </div>
      {accion ? <div className="relative z-10 shrink-0">{accion}</div> : null}
    </li>
  );
}

export function IconoDeLista({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted [&>svg]:size-5">
      {children}
    </span>
  );
}

export function VacioDeLista({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
      {children}
    </p>
  );
}
