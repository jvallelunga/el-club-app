import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CLASE_FOTO_DECORATIVA } from "@/ui/fundamentos/imagenes";

export function Etiqueta({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-xs font-medium tracking-widest text-muted-foreground uppercase",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function Titular({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h1
      className={cn(
        "font-display text-4xl leading-none tracking-tight uppercase md:text-6xl",
        className,
      )}
    >
      {children}
    </h1>
  );
}

/** Encabezado de una pantalla del panel: etiqueta chica y titular en Oswald. */
export function EncabezadoPanel({
  etiqueta,
  titulo,
  children,
}: {
  etiqueta: string;
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <Etiqueta>{etiqueta}</Etiqueta>
      <Titular className="mt-2 text-4xl md:text-5xl">{titulo}</Titular>
      {children}
    </div>
  );
}

/** Número grande en el acento, con la etiqueta chica debajo. */
export function NumeroAcento({
  valor,
  etiqueta,
}: {
  valor: string | number;
  etiqueta: string;
}) {
  return (
    <div className="rounded-md border border-border px-4 py-3">
      <p className="font-display text-4xl leading-none text-enlace">{valor}</p>
      <Etiqueta className="mt-2">{etiqueta}</Etiqueta>
    </div>
  );
}

export function FotoDecorativa({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- fotos estáticas de la estética
    <img
      src={src}
      alt={alt}
      className={cn(CLASE_FOTO_DECORATIVA, "object-cover", className)}
    />
  );
}
