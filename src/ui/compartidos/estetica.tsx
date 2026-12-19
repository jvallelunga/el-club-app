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
  as: Tag = "h1",
}: {
  children: ReactNode;
  className?: string;
  as?: "h1" | "h2" | "p";
}) {
  return (
    <Tag
      className={cn(
        "font-display text-4xl leading-[0.9] tracking-tight uppercase md:text-6xl",
        className,
      )}
    >
      {children}
    </Tag>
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
