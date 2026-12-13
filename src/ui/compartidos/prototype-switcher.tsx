"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Barra flotante del prototipo UI. Solo en desarrollo.
 * Cambia `?variant=` sin perder el resto de la query.
 */
export function PrototypeSwitcher({
  variants,
  names,
}: {
  variants: readonly string[];
  /** Nombre legible por clave, ej. { A: "Pestañas + lista" }. */
  names?: Record<string, string>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get("variant") ?? variants[0] ?? "A";

  function irA(clave: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", clave);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function ciclo(delta: number) {
    const i = Math.max(0, variants.indexOf(current));
    const next = variants[(i + delta + variants.length) % variants.length]!;
    irA(next);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        ciclo(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        ciclo(1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // ciclo/irA cierran sobre searchParams actuales
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, pathname, searchParams, variants]);

  if (process.env.NODE_ENV === "production") return null;

  const etiqueta = names?.[current] ? `${current} (${names[current]})` : current;

  return (
    <div
      role="toolbar"
      aria-label="Cambiar variante del prototipo"
      className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-zinc-50 shadow-lg"
    >
      <button
        type="button"
        className="rounded-full px-2.5 py-1 text-sm hover:bg-zinc-800"
        onClick={() => ciclo(-1)}
        aria-label="Variante anterior"
      >
        ←
      </button>
      <span className="min-w-40 px-1 text-center text-xs font-medium tabular-nums">
        {etiqueta}
      </span>
      <button
        type="button"
        className="rounded-full px-2.5 py-1 text-sm hover:bg-zinc-800"
        onClick={() => ciclo(1)}
        aria-label="Variante siguiente"
      >
        →
      </button>
    </div>
  );
}
