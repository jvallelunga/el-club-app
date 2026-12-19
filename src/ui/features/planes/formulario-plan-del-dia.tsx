"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ResultadoConId } from "@/dominio/resultado";
import type { FilaPlanInput } from "@/dominio/plan-del-dia";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { CuerpoPlanCampos, filaVacia, type ContenidoParaPlan } from "./cuerpo-plan-campos";

const SELECT = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

export type DivisionOpcionPlan = {
  id: string;
  nombre: string;
  deporteNombre: string;
};

export type SesionOpcionPlan = {
  id: string;
  divisionId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

export function FormularioPlanDelDia({
  slug,
  divisiones,
  sesiones,
  contenidos,
  guardar,
}: {
  slug: string;
  divisiones: readonly DivisionOpcionPlan[];
  sesiones: readonly SesionOpcionPlan[];
  contenidos: readonly ContenidoParaPlan[];
  guardar: (formData: FormData) => Promise<ResultadoConId>;
}) {
  const router = useRouter();
  const hoy = new Date();
  const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const [fecha, setFecha] = useState(fechaHoy);
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [sesionesElegidas, setSesionesElegidas] = useState<Record<string, string>>({});
  const [objetivos, setObjetivos] = useState<string[]>([""]);
  const [filas, setFilas] = useState<FilaPlanInput[]>([filaVacia()]);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const sesionesPorDivision = useMemo(() => {
    const mapa = new Map<string, SesionOpcionPlan[]>();
    for (const sesion of sesiones) {
      if (sesion.fecha !== fecha) continue;
      const lista = mapa.get(sesion.divisionId) ?? [];
      lista.push(sesion);
      mapa.set(sesion.divisionId, lista);
    }
    return mapa;
  }, [sesiones, fecha]);

  function toggleDivision(id: string) {
    setElegidas((actual) =>
      actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id],
    );
  }

  function enviar(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const resultado = await guardar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      router.push(`/c/${slug}/planes/${resultado.id}`);
      router.refresh();
    });
  }

  return (
    <form action={enviar} className="flex w-full flex-col gap-4">
      <div className="flex max-w-xs flex-col gap-1.5">
        <Label htmlFor="plan-fecha">Fecha</Label>
        <Input
          id="plan-fecha"
          name="fecha"
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Divisiones</legend>
        <p className="text-sm text-muted-foreground">
          Un plan puede abarcar varias divisiones. Cada una se vincula a su sesión de esa fecha.
        </p>
        {divisiones.map((division) => {
          const marcada = elegidas.includes(division.id);
          const delDia = sesionesPorDivision.get(division.id) ?? [];
          return (
            <div key={division.id} className="rounded-md border border-border px-3 py-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="divisionId"
                  value={division.id}
                  checked={marcada}
                  onChange={() => toggleDivision(division.id)}
                />
                {division.nombre}
                <span className="text-muted-foreground">{division.deporteNombre}</span>
              </label>
              {marcada && delDia.length === 0 ? (
                <p className="mt-2 text-sm text-destructive" role="status">
                  Esta división no tiene sesión en esa fecha. El plan no se va a guardar.
                </p>
              ) : null}
              {marcada && delDia.length === 1 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Se vincula a la sesión de {delDia[0]?.horaInicio} a {delDia[0]?.horaFin}.
                </p>
              ) : null}
              {marcada && delDia.length > 1 ? (
                <div className="mt-2 flex flex-col gap-1.5">
                  <Label htmlFor={`sesion-${division.id}`}>Sesión de {division.nombre}</Label>
                  <select
                    id={`sesion-${division.id}`}
                    name={`sesion-${division.id}`}
                    className={SELECT}
                    value={sesionesElegidas[division.id] ?? ""}
                    onChange={(e) =>
                      setSesionesElegidas((actual) => ({
                        ...actual,
                        [division.id]: e.target.value,
                      }))
                    }
                    required
                  >
                    <option value="">Elegí la sesión</option>
                    {delDia.map((sesion) => (
                      <option key={sesion.id} value={sesion.id}>
                        {sesion.horaInicio}–{sesion.horaFin}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          );
        })}
      </fieldset>

      <CuerpoPlanCampos
        objetivos={objetivos}
        filas={filas}
        contenidos={contenidos}
        onObjetivos={setObjetivos}
        onFilas={setFilas}
      />

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={pendiente}>
        Guardar plan
      </Button>
    </form>
  );
}
