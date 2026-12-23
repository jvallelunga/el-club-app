"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { RivalExternoDetalle, RivalExternoEnLista } from "@/dominio/rival-externo";
import { Button } from "@/ui/nativos/button";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

const CAMPOS: { clave: string; etiqueta: string }[] = [
  { clave: "nombre", etiqueta: "Nombre" },
  { clave: "logo", etiqueta: "Escudo" },
  { clave: "colorPrincipal", etiqueta: "Color principal" },
  { clave: "color2", etiqueta: "Segundo color" },
  { clave: "telefono", etiqueta: "Teléfono" },
  { clave: "email", etiqueta: "Email" },
  { clave: "direccion", etiqueta: "Dirección" },
  { clave: "web", etiqueta: "Web" },
  { clave: "ubicacion", etiqueta: "Ubicación" },
  { clave: "redes", etiqueta: "Redes" },
  { clave: "sedes", etiqueta: "Sedes" },
  { clave: "deportes", etiqueta: "Deportes" },
];

export function AccionesClubPropuesto({
  club,
  existentes,
  aprobar,
  descartar,
  fusionar,
}: {
  club: RivalExternoDetalle;
  existentes: RivalExternoEnLista[];
  aprobar: () => Promise<ResultadoSimple>;
  descartar: () => Promise<ResultadoSimple>;
  fusionar: (formData: FormData) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fusionando, setFusionando] = useState(false);

  function correr(accion: () => Promise<ResultadoSimple>, despues?: string) {
    setError(null);
    startTransition(async () => {
      const resultado = await accion();
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      if (despues) router.push(despues);
      router.refresh();
    });
  }

  if (club.estado !== "propuesto") return null;

  return (
    <div className="flex flex-col gap-4 rounded-md border border-border p-4">
      <h2 className="text-sm font-medium">Revisar propuesto</h2>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={pendiente}
          onClick={() => correr(aprobar)}
        >
          Aprobar
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pendiente}
          onClick={() => correr(descartar, "/super-admin/clubes")}
        >
          Descartar
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pendiente || existentes.length === 0}
          onClick={() => setFusionando((valor) => !valor)}
        >
          Fusionar con uno existente
        </Button>
      </div>
      {fusionando ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(evento) => {
            evento.preventDefault();
            correr(
              () => fusionar(new FormData(evento.currentTarget)),
              "/super-admin/clubes",
            );
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="existenteId">Club existente</Label>
            <Select id="existenteId" name="existenteId" defaultValue="" required>
              <option value="" disabled>
                Elegí el club
              </option>
              {existentes
                .filter((item) => item.id !== club.id)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nombre}
                  </option>
                ))}
            </Select>
          </div>
          {CAMPOS.map((campo) => (
            <fieldset key={campo.clave} className="flex flex-wrap items-center gap-3 text-sm">
              <legend className="mb-1.5 font-medium">{campo.etiqueta}</legend>
              <label className="flex items-center gap-2">
                <input type="radio" name={campo.clave} value="propuesto" />
                El propuesto
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name={campo.clave}
                  value="existente"
                  defaultChecked
                />
                El existente
              </label>
            </fieldset>
          ))}
          <Button type="submit" className="w-fit" disabled={pendiente}>
            Fusionar
          </Button>
        </form>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
