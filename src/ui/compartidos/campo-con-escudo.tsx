"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ClubConAvatar } from "@/dominio/avatar-club";
import { EscudoClub } from "./escudo-club";

/** El avatar del club a la izquierda del campo Escudo, tan alto como el campo y su ayuda. */
export function CampoConEscudo({ club, children }: { club: ClubConAvatar; children: ReactNode }) {
  const columna = useRef<HTMLDivElement>(null);
  const [lado, setLado] = useState(80);

  // Un cuadrado que toma el alto de su vecino no sale solo con CSS: se mide.
  useEffect(() => {
    const nodo = columna.current;
    if (!nodo) return;
    const observador = new ResizeObserver(() => setLado(nodo.offsetHeight));
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);

  return (
    <div className="flex items-start gap-3">
      <div className="shrink-0" style={{ width: lado, height: lado }}>
        <EscudoClub club={club} className="size-full text-xl" />
      </div>
      <div ref={columna} className="flex min-w-0 flex-1 flex-col gap-2">
        {children}
      </div>
    </div>
  );
}
