import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ModoAparienciaMock } from "@/dominio/mocks-redeseno";
import { CLUB, NAV } from "./datos-ejemplo";

export function Etiqueta({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
      {children}
    </p>
  );
}

export function Titular({
  children,
  className,
  compacto,
}: {
  children: ReactNode;
  className?: string;
  compacto?: boolean;
}) {
  return (
    <h1
      className={cn(
        "font-display leading-[0.9] tracking-tight uppercase",
        compacto ? "text-4xl" : "text-4xl md:text-6xl",
        className,
      )}
    >
      {children}
    </h1>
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
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={cn("foto-decorativa object-cover", className)} />
  );
}

export function FotoColor({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={cn("object-cover", className)} />
  );
}

export function EscudoEjemplo({ className }: { className?: string }) {
  return <FotoColor src={CLUB.escudo} alt="" className={cn("size-10", className)} />;
}

export function SelectorTemaMock({
  visible,
  modo,
}: {
  visible: boolean;
  modo: ModoAparienciaMock;
}) {
  if (!visible) return null;
  const activo = modo === "oscuro" ? "Oscuro" : "Claro";
  return (
    <div
      role="radiogroup"
      aria-label="Modo de color"
      className="inline-flex items-center rounded-md border border-border bg-background p-0.5 text-xs"
    >
      {(["Claro", "Oscuro", "Sistema"] as const).map((opcion) => (
        <span
          key={opcion}
          className={cn(
            "rounded-sm px-2 py-1 font-medium",
            opcion === activo
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground",
          )}
        >
          {opcion}
        </span>
      ))}
    </div>
  );
}

export function BotonAcento({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "mock-accion inline-flex h-11 items-center justify-center bg-primary px-5 text-sm font-medium tracking-wide text-primary-foreground uppercase hover:bg-[var(--primary-hover)]",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function BotonLinea({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={cn(
        "mock-accion inline-flex h-11 items-center justify-center border border-border bg-background px-5 text-sm font-medium tracking-wide uppercase hover:bg-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function ShellClubMock({
  activo,
  selectorVisible,
  modo,
  mobile,
  children,
}: {
  activo: string;
  selectorVisible: boolean;
  modo: ModoAparienciaMock;
  mobile?: boolean;
  children: ReactNode;
}) {
  if (mobile) {
    return (
      <div className="flex min-h-[720px] flex-col bg-background text-foreground">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <EscudoEjemplo className="size-8" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">{CLUB.nombre}</p>
              <p className="text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
                {activo}
              </p>
            </div>
          </div>
          <SelectorTemaMock visible={selectorVisible} modo={modo} />
        </header>
        <div className="flex-1 px-3 py-4">{children}</div>
        <nav className="grid grid-cols-4 border-t border-border text-[10px] tracking-wide uppercase">
          {["Inicio", "Personas", "Deportes", "Club"].map((item) => (
            <span
              key={item}
              className={cn(
                "px-1 py-3 text-center",
                item === activo ? "text-primary" : "text-muted-foreground",
              )}
            >
              {item}
            </span>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <div className="flex min-h-[640px] bg-background text-foreground">
      <aside className="flex w-52 shrink-0 flex-col border-r border-border">
        <div className="flex items-center gap-2 border-b border-border px-3 py-4">
          <EscudoEjemplo />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{CLUB.nombre}</p>
            <p className="text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
              Admin
            </p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-2">
          {NAV.map((item) => (
            <span
              key={item}
              className={cn(
                "mock-accion px-3 py-2 text-sm",
                item === activo
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              )}
            >
              {item}
              {item === activo ? (
                <span className="mt-1 block h-0.5 w-8 bg-primary" />
              ) : null}
            </span>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border px-6">
          <Etiqueta>{activo}</Etiqueta>
          <SelectorTemaMock visible={selectorVisible} modo={modo} />
        </header>
        <div className="flex-1 px-6 py-6">{children}</div>
      </div>
    </div>
  );
}
