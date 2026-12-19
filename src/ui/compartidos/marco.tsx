import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { cn } from "@/lib/utils";
import { LogoElClub } from "@/ui/marca/logo-el-club";
import { FotoDecorativa } from "@/ui/compartidos/estetica";

export function MarcoPagina({
  children,
  cabecera,
  className,
  ancho = "ancho",
}: {
  children: React.ReactNode;
  cabecera?: React.ReactNode;
  className?: string;
  ancho?: "ancho" | "completo";
}) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      {cabecera}
      <div
        className={cn(
          "mx-auto flex w-full flex-1 flex-col",
          ancho === "ancho" && "max-w-5xl",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function MarcoAcceso({
  children,
  panel,
  pie,
  foto,
  className,
}: {
  children: React.ReactNode;
  panel?: React.ReactNode;
  pie?: React.ReactNode;
  foto?: { src: string; alt: string };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-svh flex-col overflow-x-hidden bg-background",
        className,
      )}
    >
      <div className="flex flex-1 flex-col md:flex-row">
        {foto ? (
          <div className="relative hidden min-h-full overflow-hidden md:block md:w-1/2">
            <FotoDecorativa
              src={foto.src}
              alt={foto.alt}
              className="absolute inset-0 size-full"
            />
            <div className="absolute inset-0 bg-background/35" />
            {panel ? (
              <div className="relative flex h-full min-h-full flex-col justify-end px-8 pt-8 pb-16">
                {panel}
              </div>
            ) : null}
          </div>
        ) : panel ? (
          <div className="hidden lg:flex lg:w-[44%] lg:flex-col lg:justify-center lg:border-r lg:border-border lg:px-16 lg:py-16">
            {panel}
          </div>
        ) : null}
        <div className="flex flex-1 flex-col">
          <div
            className={cn(
              "mx-auto flex w-full max-w-md flex-1 flex-col",
              "md:max-w-lg md:justify-center md:px-6 md:py-12",
              "lg:py-16",
            )}
          >
            <div className="flex flex-1 flex-col md:flex-none md:px-2 md:py-4">
              {children}
            </div>
          </div>
        </div>
      </div>
      {pie}
    </div>
  );
}

export function TarjetaFormulario({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-lg flex-col gap-6",
        "md:border md:border-border md:bg-card md:p-8",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Cabecera({
  atras,
  titulo,
  subtitulo,
  accion,
  logo = false,
  huecoSelector = true,
}: {
  atras?: { href: string; etiqueta?: string };
  titulo: string;
  subtitulo?: string;
  accion?: React.ReactNode;
  logo?: boolean;
  /** Espacio para el selector flotante del layout. */
  huecoSelector?: boolean;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-3 py-2 backdrop-blur md:px-8">
        <div
          className={cn(
            "mx-auto flex w-full max-w-5xl items-center gap-2",
            huecoSelector ? "pr-48" : "pr-3",
          )}
        >
        {atras ? (
          <Button
            asChild
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
          >
            <Link href={atras.href} aria-label={atras.etiqueta ?? "Volver"}>
              <ChevronLeft className="size-5" />
            </Link>
          </Button>
        ) : null}
        {logo ? <LogoElClub /> : null}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-medium tracking-tight">
            {titulo}
          </h1>
          {subtitulo ? (
            <p className="truncate text-xs text-muted-foreground">{subtitulo}</p>
          ) : null}
        </div>
        {accion}
      </div>
    </header>
  );
}

export function Contenido({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main className={cn("flex flex-1 flex-col px-5 py-6 md:px-8 md:py-8", className)}>
      {children}
    </main>
  );
}

export function BotonPrincipal({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn("h-12 w-full text-base", className)}
      {...props}
    />
  );
}
