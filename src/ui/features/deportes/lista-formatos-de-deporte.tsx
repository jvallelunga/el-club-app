"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  LARGO_MAXIMO_NOMBRE_FORMATO,
  LARGO_MAXIMO_TIPO_CANCHA,
  tipoCanchaEfectivo,
  type FormatoDeporte,
} from "@/dominio/deportes";
import type { ResultadoSimple } from "@/dominio/resultado";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";

export function ListaFormatosDeDeporte({
  deporteId,
  nombreDeporte,
  tipoCanchaDeporte,
  formatos,
  crear,
  editar,
  borrar,
}: {
  deporteId: string;
  nombreDeporte: string;
  tipoCanchaDeporte: string | null;
  formatos: FormatoDeporte[];
  crear: (
    deporteId: string,
    input: { nombre: string; tipoCancha: string },
  ) => Promise<ResultadoSimple>;
  editar: (
    formatoId: string,
    input: { nombre: string; tipoCancha: string },
  ) => Promise<ResultadoSimple>;
  borrar: (formatoId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [nueva, setNueva] = useState("");
  const [tipoNuevo, setTipoNuevo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  function correr(accion: () => Promise<ResultadoSimple>) {
    setError(null);
    start(async () => {
      const resultado = await accion();
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="rounded-md border border-border bg-muted/20 px-4 py-3">
      <h2 className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
        Formatos
      </h2>
      {formatos.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {nombreDeporte} todavía no tiene formatos. El formato es opcional.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border rounded-md border border-border bg-card">
          {formatos.map((formato) => (
            <li key={formato.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <input
                aria-label={`Nombre de ${formato.nombre}`}
                defaultValue={formato.nombre}
                maxLength={LARGO_MAXIMO_NOMBRE_FORMATO}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                onBlur={(evento) => {
                  const valor = evento.target.value;
                  if (valor.trim() === formato.nombre) return;
                  correr(() =>
                    editar(formato.id, {
                      nombre: valor,
                      tipoCancha: formato.tipoCancha ?? "",
                    }),
                  );
                }}
              />
              <input
                aria-label={`Tipo de cancha de ${formato.nombre}`}
                defaultValue={formato.tipoCancha ?? ""}
                maxLength={LARGO_MAXIMO_TIPO_CANCHA}
                placeholder={tipoCanchaDeporte ?? "Tipo de cancha"}
                className="w-40 bg-transparent text-xs text-muted-foreground outline-none"
                onBlur={(evento) => {
                  const valor = evento.target.value;
                  if (valor.trim() === (formato.tipoCancha ?? "")) return;
                  correr(() =>
                    editar(formato.id, { nombre: formato.nombre, tipoCancha: valor }),
                  );
                }}
              />
              <span className="text-xs text-muted-foreground">
                {tipoCanchaEfectivo(tipoCanchaDeporte, formato.tipoCancha) ?? "Sin tipo de cancha"}
              </span>
              <BotonEliminar
                etiqueta="Eliminar"
                titulo={`¿Eliminar «${formato.nombre}»?`}
                tamano="sm"
                eliminar={() => borrar(formato.id)}
                alEliminar={() => router.refresh()}
              >
                <p>Se quita de los formatos de {nombreDeporte}. No se puede deshacer.</p>
              </BotonEliminar>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-2 flex flex-wrap gap-2"
        onSubmit={(evento) => {
          evento.preventDefault();
          correr(async () => {
            const resultado = await crear(deporteId, {
              nombre: nueva,
              tipoCancha: tipoNuevo,
            });
            if (resultado.ok) {
              setNueva("");
              setTipoNuevo("");
            }
            return resultado;
          });
        }}
      >
        <Input
          value={nueva}
          onChange={(evento) => setNueva(evento.target.value)}
          placeholder="Nuevo formato, por ejemplo Rugby 15"
          aria-label={`Nuevo formato de ${nombreDeporte}`}
          maxLength={LARGO_MAXIMO_NOMBRE_FORMATO}
        />
        <Input
          value={tipoNuevo}
          onChange={(evento) => setTipoNuevo(evento.target.value)}
          placeholder="Tipo de cancha (opcional)"
          aria-label={`Tipo de cancha del nuevo formato de ${nombreDeporte}`}
          maxLength={LARGO_MAXIMO_TIPO_CANCHA}
        />
        <Button type="submit" disabled={pendiente}>
          Sumar
        </Button>
      </form>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </section>
  );
}
