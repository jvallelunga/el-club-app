"use client";

import { useState } from "react";
import { Label } from "@/ui/nativos/label";
import {
  rangoDelFiltro,
  resumenDeAsistencia,
  textoPorcentaje,
  type FiltroResumen,
  type JugadorDelResumen,
  type MarcaParaResumen,
  type SesionParaResumen,
} from "@/dominio/resumen-asistencia";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const SELECT = "h-10 rounded-md border border-input bg-background px-3 text-sm";

function fechaVisible(iso: string): string {
  const [anio, mes, dia] = iso.split("-");
  if (!anio || !mes || !dia) return iso;
  return `${dia}/${mes}/${anio}`;
}

/**
 * Resumen de asistencia de la división-año (#151 / #133). % de todos los
 * Presente y desglose de participación / justificación. Un año pasado se ve.
 */
export function ResumenDeAsistencia({
  anio,
  plantel,
  sesiones,
  marcas,
}: {
  anio: number;
  plantel: readonly JugadorDelResumen[];
  sesiones: readonly SesionParaResumen[];
  marcas: readonly MarcaParaResumen[];
}) {
  const [periodo, setPeriodo] = useState<"anio" | "mes" | "rango">("anio");
  const [mes, setMes] = useState(1);
  const [desde, setDesde] = useState(`${anio}-01-01`);
  const [hasta, setHasta] = useState(`${anio}-12-31`);

  const filtro: FiltroResumen =
    periodo === "mes"
      ? { tipo: "mes", mes }
      : periodo === "rango"
        ? { tipo: "rango", desde, hasta }
        : { tipo: "anio" };
  const pedido = rangoDelFiltro(anio, filtro);
  const filas = pedido.ok
    ? resumenDeAsistencia({ plantel, sesiones, marcas, rango: pedido.rango })
    : [];
  const limite = { min: `${anio}-01-01`, max: `${anio}-12-31` };

  return (
    <section aria-label="Resumen de asistencia" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="periodo-asistencia">Período</Label>
          <select
            id="periodo-asistencia"
            value={periodo}
            onChange={(evento) => {
              const valor = evento.target.value;
              setPeriodo(valor === "mes" || valor === "rango" ? valor : "anio");
            }}
            className={SELECT}
          >
            <option value="anio">Todo el año</option>
            <option value="mes">Un mes</option>
            <option value="rango">Un rango</option>
          </select>
        </div>
        {periodo === "mes" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mes-asistencia">Mes</Label>
            <select
              id="mes-asistencia"
              value={String(mes)}
              onChange={(evento) => setMes(Number(evento.target.value))}
              className={SELECT}
            >
              {MESES.map((nombre, indice) => (
                <option key={nombre} value={String(indice + 1)}>
                  {nombre}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {periodo === "rango" ? (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="desde-asistencia">Desde</Label>
              <input
                id="desde-asistencia"
                type="date"
                value={desde}
                min={limite.min}
                max={limite.max}
                onChange={(evento) => setDesde(evento.target.value)}
                className={SELECT}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="hasta-asistencia">Hasta</Label>
              <input
                id="hasta-asistencia"
                type="date"
                value={hasta}
                min={limite.min}
                max={limite.max}
                onChange={(evento) => setHasta(evento.target.value)}
                className={SELECT}
              />
            </div>
          </>
        ) : null}
        {pedido.ok ? (
          <p className="pb-2 text-sm text-muted-foreground">
            {fechaVisible(pedido.rango.desde)} – {fechaVisible(pedido.rango.hasta)}
          </p>
        ) : (
          <p className="pb-2 text-sm text-destructive" role="alert">
            {pedido.error}
          </p>
        )}
      </div>

      {pedido.ok && plantel.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay jugadores en el plantel.</p>
      ) : null}

      {pedido.ok && plantel.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Jugador</th>
                <th className="px-3 py-2 text-right font-medium">Presentes</th>
                <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">N</th>
                <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">D</th>
                <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">No</th>
                <th className="px-3 py-2 text-right font-medium">Ausentes</th>
                <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">J</th>
                <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">S</th>
                <th className="px-3 py-2 text-right font-medium">Computadas</th>
                <th className="px-3 py-2 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila) => {
                const ausentes = fila.justificados + fila.sinJustificar;
                return (
                  <tr key={fila.personaId} className="border-b border-border last:border-0">
                    <th scope="row" className="px-3 py-2 text-left font-normal">
                      <div className="flex flex-col gap-0.5">
                        <span>{fila.nombre}</span>
                        <span className="text-xs text-muted-foreground sm:hidden">
                          N {fila.normales} · D {fila.diferenciados} · No {fila.noEntreno} · J{" "}
                          {fila.justificados} · S {fila.sinJustificar}
                        </span>
                      </div>
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums">{fila.presentes}</td>
                    <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
                      {fila.normales}
                    </td>
                    <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
                      {fila.diferenciados}
                    </td>
                    <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
                      {fila.noEntreno}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{ausentes}</td>
                    <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
                      {fila.justificados}
                    </td>
                    <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
                      {fila.sinJustificar}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{fila.computadas}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {textoPorcentaje(fila.porcentaje)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
