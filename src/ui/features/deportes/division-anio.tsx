"use client";

import { useRouter } from "next/navigation";
import type { SocioEnDivisionAnio } from "@/dominio/division-anio";
import { Label } from "@/ui/nativos/label";

function textoSexo(sexo: "M" | "F"): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

function ListaSocios({
  socios,
  anio,
  vacio,
}: {
  socios: SocioEnDivisionAnio[];
  anio: number;
  vacio: string;
}) {
  if (socios.length === 0) {
    return <p className="px-4 py-3 text-sm text-muted-foreground">{vacio}</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {socios.map((socio) => (
        <li key={socio.socioId} className="px-4 py-2.5">
          <p className="text-sm font-medium">{socio.nombre}</p>
          <p className="text-xs text-muted-foreground">
            {textoSexo(socio.sexo)} · {socio.edad} años en {anio}
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * Una división en un año: selector, plantel (vacío hasta que se confirme gente)
 * y candidatos de la condición efectiva. Sin alta: eso es otro paso.
 */
export function DivisionAnio({
  anio,
  anios,
  soloLectura,
  plantel,
  candidatos,
  rutaConAnio,
}: {
  anio: number;
  anios: number[];
  soloLectura: boolean;
  plantel: SocioEnDivisionAnio[];
  candidatos: SocioEnDivisionAnio[];
  rutaConAnio: (anio: number) => string;
}) {
  const router = useRouter();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="anio-division">Año</Label>
          <select
            id="anio-division"
            value={String(anio)}
            onChange={(evento) => {
              const elegido = Number(evento.target.value);
              if (elegido !== anio) router.push(rutaConAnio(elegido));
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {anios.map((opcion) => (
              <option key={opcion} value={String(opcion)}>
                {opcion}
              </option>
            ))}
          </select>
        </div>
        {soloLectura ? (
          <p
            className="rounded-xl border border-border bg-muted px-4 py-3 text-sm"
            role="status"
          >
            Año pasado: solo lectura.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground" role="status">
            Este año se puede editar.
          </p>
        )}
      </div>

      <section className="rounded-xl border border-border bg-card">
        <h2 className="border-b border-border px-4 py-3 text-sm font-medium">Plantel</h2>
        <ListaSocios
          socios={plantel}
          anio={anio}
          vacio="Todavía no hay nadie en el plantel."
        />
      </section>

      <section className="rounded-xl border border-border bg-card">
        <h2 className="border-b border-border px-4 py-3 text-sm font-medium">Candidatos</h2>
        <ListaSocios
          socios={candidatos}
          anio={anio}
          vacio="Ningún socio cumple la condición efectiva de este año."
        />
      </section>
    </div>
  );
}
