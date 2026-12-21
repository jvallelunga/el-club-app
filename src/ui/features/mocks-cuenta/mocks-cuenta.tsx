"use client";

/**
 * PROTOTIPO #214. Tres variantes de la configuración de la cuenta,
 * en el panel del club. No guarda nada.
 *
 * Pregunta: cómo se ve el avatar y el menú donde hoy está Salir.
 * A: menú compacto encima del avatar.
 * B: el pie del menú se abre en el mismo lugar.
 * C: el avatar abre un panel al costado.
 */

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, LogOut, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { SelectorTema } from "@/ui/fundamentos/selector-tema";
import { LogoElClub } from "@/ui/marca/logo-el-club";

const VARIANTES = [
  { clave: "A", nombre: "Menú compacto" },
  { clave: "B", nombre: "Pie desplegado" },
  { clave: "C", nombre: "Panel al costado" },
] as const;

type ClaveVariante = (typeof VARIANTES)[number]["clave"];

const CUENTA = {
  nombre: "Jerónimo Vallelunga",
  email: "jeronimo@ejemplo.com",
  iniciales: "JV",
};

const NAV = ["Inicio", "Deportes", "Personas", "Club"];

function esVariante(valor: string | null): valor is ClaveVariante {
  return valor === "A" || valor === "B" || valor === "C";
}

export function MocksCuenta() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pedida = searchParams.get("variant");
  const variante: ClaveVariante = esVariante(pedida) ? pedida : "A";
  const [modoFijo, setModoFijo] = useState(false);
  const [abiertoEscritorio, setAbiertoEscritorio] = useState(true);
  const [abiertoCelular, setAbiertoCelular] = useState(true);
  const [ultimo, setUltimo] = useState("Menú abierto para comparar.");

  function irA(clave: ClaveVariante) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", clave);
    router.replace(`${pathname}?${params.toString()}`);
    setAbiertoEscritorio(true);
    setAbiertoCelular(true);
    setUltimo(`Variante ${clave}.`);
  }

  useEffect(() => {
    function tecla(evento: KeyboardEvent) {
      const destino = evento.target;
      if (
        destino instanceof HTMLElement &&
        (destino.tagName === "INPUT" ||
          destino.tagName === "TEXTAREA" ||
          destino.isContentEditable)
      ) {
        return;
      }
      if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
      const indice = VARIANTES.findIndex((item) => item.clave === variante);
      const paso = evento.key === "ArrowRight" ? 1 : -1;
      const siguiente =
        VARIANTES[(indice + paso + VARIANTES.length) % VARIANTES.length];
      if (siguiente) irA(siguiente.clave);
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  const indice = VARIANTES.findIndex((item) => item.clave === variante);
  const actual = VARIANTES[indice] ?? VARIANTES[0];

  return (
    <div className="min-h-svh bg-background pb-28 text-foreground">
      <p className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
        Prototipo #214. No guarda cambios. Variante {variante}: {actual.nombre}.
      </p>
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={modoFijo}
            onChange={(evento) => {
              setModoFijo(evento.target.checked);
              setUltimo(
                evento.target.checked
                  ? "El club fijó el modo: el selector no aparece."
                  : "El club deja elegir el modo.",
              );
            }}
          />
          El club fijó el modo de color
        </label>
        <button
          type="button"
          className="rounded-md border border-border px-2 py-1"
          onClick={() => {
            const siguiente = !(abiertoEscritorio || abiertoCelular);
            setAbiertoEscritorio(siguiente);
            setAbiertoCelular(siguiente);
            setUltimo(siguiente ? "Menú abierto." : "Menú cerrado.");
          }}
        >
          {abiertoEscritorio || abiertoCelular ? "Cerrar menú" : "Abrir menú"}
        </button>
      </div>

      <div className="grid gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PanelEscritorio
          variante={variante}
          modoFijo={modoFijo}
          abierto={abiertoEscritorio}
          onAbrir={() => {
            setAbiertoEscritorio((valor) => !valor);
            setUltimo("Toque en el avatar del escritorio.");
          }}
          onSalir={() => setUltimo("Salir: en la app cierra la sesión.")}
        />
        <PanelCelular
          variante={variante}
          modoFijo={modoFijo}
          abierto={abiertoCelular}
          onAbrir={() => {
            setAbiertoCelular((valor) => !valor);
            setUltimo("Toque en el avatar del celular.");
          }}
          onSalir={() => setUltimo("Salir: en la app cierra la sesión.")}
        />
      </div>

      <dl className="mx-4 mb-4 grid gap-1 rounded-md border border-border p-3 text-xs">
        <div className="flex gap-2">
          <dt className="text-muted-foreground">Cuenta</dt>
          <dd>
            {CUENTA.nombre} · {CUENTA.email}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted-foreground">Selector</dt>
          <dd>{modoFijo ? "oculto" : "visible"}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted-foreground">Último gesto</dt>
          <dd>{ultimo}</dd>
        </div>
      </dl>

      {process.env.NODE_ENV !== "production" ? (
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-foreground px-2 py-1 text-background shadow-lg">
          <button
            type="button"
            className="rounded-full p-2"
            aria-label="Variante anterior"
            onClick={() => {
              const anterior =
                VARIANTES[(indice - 1 + VARIANTES.length) % VARIANTES.length];
              if (anterior) irA(anterior.clave);
            }}
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="min-w-40 text-center text-xs font-medium">
            {variante} ({actual.nombre})
          </span>
          <button
            type="button"
            className="rounded-full p-2"
            aria-label="Variante siguiente"
            onClick={() => {
              const siguiente = VARIANTES[(indice + 1) % VARIANTES.length];
              if (siguiente) irA(siguiente.clave);
            }}
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function AvatarCuenta({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground",
        className,
      )}
    >
      {CUENTA.iniciales}
    </span>
  );
}

function MenuCuenta({
  variante,
  modoFijo,
  onSalir,
}: {
  variante: ClaveVariante;
  modoFijo: boolean;
  onSalir: () => void;
}) {
  if (variante === "B") {
    return (
      <div className="flex flex-col gap-3 border-t border-border px-3 py-3">
        <div>
          <p className="text-sm font-medium">{CUENTA.nombre}</p>
          <p className="text-xs text-muted-foreground">{CUENTA.email}</p>
        </div>
        {modoFijo ? null : <SelectorTema className="flex w-full [&>button]:flex-1" />}
        <button
          type="button"
          className="flex items-center gap-2 text-sm text-muted-foreground"
          onClick={onSalir}
        >
          <LogOut className="size-4" />
          Salir
        </button>
      </div>
    );
  }

  if (variante === "C") {
    return (
      <div className="flex h-full flex-col gap-4 bg-background p-4">
        <div className="flex items-center gap-3">
          <AvatarCuenta className="size-12 text-sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{CUENTA.nombre}</p>
            <p className="truncate text-xs text-muted-foreground">{CUENTA.email}</p>
          </div>
        </div>
        {modoFijo ? (
          <p className="text-xs text-muted-foreground">
            El club fijó el modo de color.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">Modo de color</p>
            <SelectorTema className="flex w-full [&>button]:flex-1" />
          </div>
        )}
        <button
          type="button"
          className="mt-auto flex h-11 items-center justify-center gap-2 rounded-md border border-border text-sm"
          onClick={onSalir}
        >
          <LogOut className="size-4" />
          Salir
        </button>
      </div>
    );
  }

  return (
    <div className="absolute bottom-full left-3 z-20 mb-2 w-64 rounded-md border border-border bg-background p-3 shadow-md">
      <p className="text-sm font-medium">{CUENTA.nombre}</p>
      <p className="text-xs text-muted-foreground">{CUENTA.email}</p>
      {modoFijo ? null : (
        <div className="mt-3">
          <SelectorTema className="flex w-full [&>button]:flex-1" />
        </div>
      )}
      <button
        type="button"
        className="mt-3 flex w-full items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground"
        onClick={onSalir}
      >
        <LogOut className="size-4" />
        Salir
      </button>
    </div>
  );
}

function PanelEscritorio({
  variante,
  modoFijo,
  abierto,
  onAbrir,
  onSalir,
}: {
  variante: ClaveVariante;
  modoFijo: boolean;
  abierto: boolean;
  onAbrir: () => void;
  onSalir: () => void;
}) {
  return (
    <section className="overflow-hidden rounded-md border border-border">
      <p className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
        Escritorio · Panel del club
      </p>
      <div className="relative flex min-h-[520px]">
        <aside className="relative flex w-56 shrink-0 flex-col border-r border-border">
          <div className="flex items-center gap-2 border-b border-border px-3 py-3">
            <LogoElClub className="size-8" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">Los Cardos</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>
          </div>
          <nav className="flex flex-1 flex-col gap-1 p-2">
            {NAV.map((item) => (
              <span
                key={item}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm",
                  item === "Inicio"
                    ? "bg-muted font-medium"
                    : "text-muted-foreground",
                )}
              >
                {item}
              </span>
            ))}
          </nav>
          {variante === "B" && abierto ? (
            <MenuCuenta variante="B" modoFijo={modoFijo} onSalir={onSalir} />
          ) : null}
          <div className="relative border-t border-border p-3">
            {variante === "A" && abierto ? (
              <MenuCuenta variante="A" modoFijo={modoFijo} onSalir={onSalir} />
            ) : null}
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-muted/60"
              onClick={onAbrir}
            >
              <AvatarCuenta />
              <span className="min-w-0">
                <span className="block truncate text-sm">{CUENTA.nombre}</span>
                <span className="block text-xs text-muted-foreground">
                  Configuración de la cuenta
                </span>
              </span>
            </button>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 items-center border-b border-border px-5">
            <h1 className="font-display text-lg uppercase">Inicio</h1>
          </header>
          <div className="flex-1 px-5 py-6 text-sm text-muted-foreground">
            La cabecera queda sin el selector de modo.
          </div>
        </div>
        {variante === "C" && abierto ? (
          <div className="absolute inset-y-0 right-0 w-72 border-l border-border shadow-lg">
            <MenuCuenta variante="C" modoFijo={modoFijo} onSalir={onSalir} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function PanelCelular({
  variante,
  modoFijo,
  abierto,
  onAbrir,
  onSalir,
}: {
  variante: ClaveVariante;
  modoFijo: boolean;
  abierto: boolean;
  onAbrir: () => void;
  onSalir: () => void;
}) {
  return (
    <section className="overflow-hidden rounded-md border border-border">
      <p className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
        Celular
      </p>
      <div className="relative mx-auto flex min-h-[520px] max-w-sm flex-col">
        <header className="flex items-center gap-2 border-b border-border px-3 py-2">
          <Menu className="size-5 text-muted-foreground" />
          <h1 className="min-w-0 flex-1 truncate font-display text-base uppercase">
            Inicio
          </h1>
          <button type="button" aria-label="Configuración de la cuenta" onClick={onAbrir}>
            <AvatarCuenta className="size-8" />
          </button>
        </header>
        <div className="relative flex-1 px-3 py-4 text-sm text-muted-foreground">
          El selector ya no está en la cabecera.
          {abierto && variante === "A" ? (
            <div className="absolute right-3 bottom-3 left-3 rounded-md border border-border bg-background p-3 text-foreground shadow-md">
              <p className="text-sm font-medium">{CUENTA.nombre}</p>
              <p className="text-xs text-muted-foreground">{CUENTA.email}</p>
              {modoFijo ? null : (
                <div className="mt-3">
                  <SelectorTema className="flex w-full [&>button]:flex-1" />
                </div>
              )}
              <button
                type="button"
                className="mt-3 flex w-full items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground"
                onClick={onSalir}
              >
                <LogOut className="size-4" />
                Salir
              </button>
            </div>
          ) : null}
          {abierto && variante === "C" ? (
            <div className="absolute inset-0 border-l border-border bg-background text-foreground shadow-lg">
              <MenuCuenta variante="C" modoFijo={modoFijo} onSalir={onSalir} />
            </div>
          ) : null}
        </div>
        {abierto && variante === "B" ? (
          <div className="border-t border-border bg-background">
            <MenuCuenta variante="B" modoFijo={modoFijo} onSalir={onSalir} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
