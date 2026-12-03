"use client";

/** PROTOTIPO (#55): foto, errores y la barra para cambiar de variante. Se tira con el mock. */

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { lineaEstado, type Socio } from "./datos";

export const CAMPO = "h-12 rounded-xl px-3 text-base";

export function FotoSocio({
  nombre,
  apellido,
  foto,
  className,
}: {
  nombre: string;
  apellido: string;
  foto: string | null;
  className?: string;
}) {
  if (foto) {
    return <img src={foto} alt="" className={cn("object-cover", className)} />;
  }
  const iniciales = `${nombre.trim()[0] ?? ""}${apellido.trim()[0] ?? ""}`.toUpperCase() || "?";
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center bg-muted font-medium text-muted-foreground",
        className,
      )}
    >
      {iniciales}
    </span>
  );
}

export function ErrorCampo({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {texto}
    </p>
  );
}

export function fotoDesdeArchivo(archivo: File | undefined): string | null {
  if (!archivo) return null;
  return URL.createObjectURL(archivo);
}

const VARIANTES = [
  { clave: "A", nombre: "Lista y panel" },
  { clave: "B", nombre: "Planilla" },
  { clave: "C", nombre: "Legajo" },
];

export function SelectorPrototipo({
  actual,
  ultimo,
  socios,
}: {
  actual: string;
  ultimo: string;
  socios: Socio[];
}) {
  const router = useRouter();
  const ruta = usePathname();
  const params = useSearchParams();
  const clave = params.get("variant") ?? actual;
  const i = Math.max(0, VARIANTES.findIndex((variante) => variante.clave === clave));
  const vigente = VARIANTES[i] ?? VARIANTES[0];

  const ir = (siguiente: string) => {
    router.replace(`${ruta}?variant=${siguiente}`, { scroll: false });
  };

  const mover = (delta: number) => {
    ir(VARIANTES[(i + delta + VARIANTES.length) % VARIANTES.length].clave);
  };

  useEffect(() => {
    const tecla = (evento: KeyboardEvent) => {
      const blanco = evento.target;
      if (
        blanco instanceof HTMLElement &&
        blanco.closest("input, textarea, select, [contenteditable]")
      ) {
        return;
      }
      const delta = evento.key === "ArrowLeft" ? -1 : evento.key === "ArrowRight" ? 1 : 0;
      if (!delta) return;
      const siguiente = VARIANTES[(i + delta + VARIANTES.length) % VARIANTES.length].clave;
      router.replace(`${ruta}?variant=${siguiente}`, { scroll: false });
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [i, ruta, router]);

  if (process.env.NODE_ENV === "production") return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-[60] flex w-[min(40rem,calc(100%-1rem))] -translate-x-1/2 flex-col gap-1 rounded-2xl bg-fuchsia-700 p-1.5 text-sm text-white shadow-2xl ring-2 ring-white">
      <div className="flex items-center justify-center">
        <button
          type="button"
          onClick={() => mover(-1)}
          className="rounded-full p-1.5 hover:bg-white/20"
          aria-label="Variante anterior"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="px-1 font-medium whitespace-nowrap">
          {vigente.clave} · {vigente.nombre}
        </span>
        <button
          type="button"
          onClick={() => mover(1)}
          className="rounded-full p-1.5 hover:bg-white/20"
          aria-label="Variante siguiente"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <details className="rounded-xl bg-black/20 px-3 py-1.5 text-left text-xs leading-5">
        <summary className="cursor-pointer">
          Estado: {socios.length} {socios.length === 1 ? "socio" : "socios"} · {ultimo}
        </summary>
        {socios.length === 0 ? <p>No hay socios.</p> : null}
        <ul className="max-h-28 overflow-auto">
          {socios.map((socio) => (
            <li key={socio.id}>{lineaEstado(socio)}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
