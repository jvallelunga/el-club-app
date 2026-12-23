import Link from "next/link";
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

/** Número grande en el acento, con la etiqueta chica debajo. Con `href`, lleva a su detalle. */
export function NumeroAcento({
  valor,
  etiqueta,
  href,
}: {
  valor: string | number;
  etiqueta: string;
  href?: string;
}) {
  const clase = "rounded-md border border-border px-4 py-3";
  const contenido = (
    <>
      <p className="font-display text-4xl leading-none text-enlace">{valor}</p>
      <Etiqueta className="mt-2">{etiqueta}</Etiqueta>
    </>
  );
  if (!href) return <div className={clase}>{contenido}</div>;

  const claseDeLink = cn(
    clase,
    "outline-none hover:border-foreground/40 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
  );
  // Un ancla de la misma pantalla va con <a>: Link no activa el estilo `:target`.
  return href.startsWith("#") ? (
    <a href={href} className={claseDeLink}>
      {contenido}
    </a>
  ) : (
    <Link href={href} className={claseDeLink}>
      {contenido}
    </Link>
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
