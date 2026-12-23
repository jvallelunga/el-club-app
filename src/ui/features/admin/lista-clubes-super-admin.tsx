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
import { coincideBusqueda } from "@/dominio/busqueda";
import { BarraDeLista, FiltroDeLista } from "@/ui/compartidos/lista";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { ListaClubes } from "./lista-clubes";

export function ListaClubesSuperAdmin({
  afiliados,
  eliminados,
  noAfiliados,
  restaurar,
}: {
  afiliados: ClubAfiliadoEnLista[];
  eliminados: ClubAfiliadoEnLista[];
  noAfiliados: RivalExternoEnLista[];
  restaurar: (clubId: string) => Promise<ResultadoSimple>;
}) {
  const [filtro, setFiltro] = useState<FiltroClubesSuperAdmin>("todos");
  const [busqueda, setBusqueda] = useState("");
  const conteo = contarClubes(afiliados, noAfiliados);
  const coincide = (club: { nombre: string }) => coincideBusqueda(busqueda, [club.nombre]);

  return (
    <SeccionDePanel>
      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Nombre del club"
        resumen={
          <>
            <span className="whitespace-nowrap">{conteo.afiliados} afiliados ·</span>{" "}
            <span className="whitespace-nowrap">{conteo.noAfiliados} no afiliados ·</span>{" "}
            <span className="whitespace-nowrap">{conteo.propuestos} propuestos</span>
          </>
        }
      >
        <FiltroDeLista
          etiqueta="Mostrar"
          valor={filtro}
          onCambiar={(valor) => {
            if (esFiltroClubesSuperAdmin(valor)) setFiltro(valor);
          }}
        >
          {FILTROS_CLUBES_SUPER_ADMIN.map((opcion) => (
            <option key={opcion} value={opcion}>
              {ETIQUETA_FILTRO_CLUBES[opcion]}
            </option>
          ))}
        </FiltroDeLista>
      </BarraDeLista>

      <ListaClubes
        clubes={clubesDelListado(afiliados.filter(coincide), noAfiliados.filter(coincide), filtro)}
        vacio={busqueda.trim() ? "Ningún club coincide con la búsqueda." : VACIO_FILTRO_CLUBES[filtro]}
        eliminados={filtroMuestraEliminados(filtro) ? eliminados.filter(coincide) : []}
        restaurar={restaurar}
      />
    </SeccionDePanel>
  );
}
