"use client";

import { useState } from "react";
import {
  clubesDelListado,
  contarClubes,
  ETIQUETA_FILTRO_CLUBES,
  FILTROS_CLUBES_SUPER_ADMIN,
  esFiltroClubesSuperAdmin,
  filtroMuestraEliminados,
  VACIO_FILTRO_CLUBES,
  type FiltroClubesSuperAdmin,
  type ClubAfiliadoEnLista,
} from "@/dominio/filtro-clubes-super-admin";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { RivalExternoEnLista } from "@/dominio/rival-externo";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";
import { ListaClubes } from "./lista-clubes";

export function ListaClubesSuperAdmin({
  afiliados,
  eliminados,
  noAfiliados,
  eliminar,
  restaurar,
}: {
  afiliados: ClubAfiliadoEnLista[];
  eliminados: ClubAfiliadoEnLista[];
  noAfiliados: RivalExternoEnLista[];
  eliminar: (clubId: string) => Promise<ResultadoSimple>;
  restaurar: (clubId: string) => Promise<ResultadoSimple>;
}) {
  const [filtro, setFiltro] = useState<FiltroClubesSuperAdmin>("todos");
  const conteo = contarClubes(afiliados, noAfiliados);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-3">
        <div className="flex w-36 shrink-0 flex-col gap-1.5 sm:w-80">
          <Label htmlFor="filtro-clubes">Mostrar</Label>
          <Select
            id="filtro-clubes"
            value={filtro}
            onChange={(evento) => {
              const valor = evento.target.value;
              if (esFiltroClubesSuperAdmin(valor)) setFiltro(valor);
            }}
          >
            {FILTROS_CLUBES_SUPER_ADMIN.map((opcion) => (
              <option key={opcion} value={opcion}>
                {ETIQUETA_FILTRO_CLUBES[opcion]}
              </option>
            ))}
          </Select>
        </div>
        <p className="flex min-h-8 min-w-0 flex-1 items-center justify-end text-right text-sm text-muted-foreground">
          <span>
            <span className="whitespace-nowrap">{conteo.afiliados} afiliados ·</span>{" "}
            <span className="whitespace-nowrap">{conteo.noAfiliados} no afiliados ·</span>{" "}
            <span className="whitespace-nowrap">{conteo.propuestos} propuestos</span>
          </span>
        </p>
      </div>

      <ListaClubes
        clubes={clubesDelListado(afiliados, noAfiliados, filtro)}
        vacio={VACIO_FILTRO_CLUBES[filtro]}
        eliminados={filtroMuestraEliminados(filtro) ? eliminados : []}
        eliminar={eliminar}
        restaurar={restaurar}
      />
    </div>
  );
}
