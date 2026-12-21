"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import {
  ETIQUETA_FILTRO_CLUBES,
  FILTROS_CLUBES_SUPER_ADMIN,
  esFiltroClubesSuperAdmin,
  gruposDelFiltroClubes,
  type FiltroClubesSuperAdmin,
} from "@/dominio/filtro-clubes-super-admin";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { RivalExternoEnLista } from "@/dominio/rival-externo";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";
import { ListaClubes, type ClubDeLaLista } from "./lista-clubes";

export function ListaClubesSuperAdmin({
  afiliados,
  eliminados,
  noAfiliados,
  eliminar,
  restaurar,
}: {
  afiliados: ClubDeLaLista[];
  eliminados: ClubDeLaLista[];
  noAfiliados: RivalExternoEnLista[];
  eliminar: (clubId: string) => Promise<ResultadoSimple>;
  restaurar: (clubId: string) => Promise<ResultadoSimple>;
}) {
  const [filtro, setFiltro] = useState<FiltroClubesSuperAdmin>("todos");
  const grupos = gruposDelFiltroClubes(filtro);
  const aprobados = useMemo(
    () => noAfiliados.filter((club) => club.estado === "aprobado"),
    [noAfiliados],
  );
  const propuestos = useMemo(
    () => noAfiliados.filter((club) => club.estado === "propuesto"),
    [noAfiliados],
  );
  const variosGrupos =
    Number(grupos.afiliados) + Number(grupos.noAfiliados) + Number(grupos.propuestos) > 1;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        {afiliados.length} afiliados · {aprobados.length} no afiliados ·{" "}
        {propuestos.length} propuestos
      </p>
      <div className="flex max-w-xs flex-col gap-1.5">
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

      {grupos.afiliados ? (
        <section className="flex flex-col gap-3">
          {variosGrupos ? <h2 className="text-sm font-medium">Afiliados</h2> : null}
          <ListaClubes
            clubes={afiliados}
            eliminados={eliminados}
            eliminar={eliminar}
            restaurar={restaurar}
          />
        </section>
      ) : null}

      {grupos.noAfiliados ? (
        <section className="flex flex-col gap-3">
          {variosGrupos ? <h2 className="text-sm font-medium">No afiliados</h2> : null}
          <ListaNoAfiliados
            clubes={aprobados}
            vacio="Todavía no hay clubes no afiliados."
          />
        </section>
      ) : null}

      {grupos.propuestos ? (
        <section className="flex flex-col gap-3">
          {variosGrupos ? <h2 className="text-sm font-medium">Propuestos</h2> : null}
          <ListaNoAfiliados clubes={propuestos} vacio="No hay clubes propuestos." />
        </section>
      ) : null}
    </div>
  );
}

function ListaNoAfiliados({
  clubes,
  vacio,
}: {
  clubes: RivalExternoEnLista[];
  vacio: string;
}) {
  if (clubes.length === 0) {
    return <p className="text-sm text-muted-foreground">{vacio}</p>;
  }
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {clubes.map((club) => (
        <li
          key={club.id}
          className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-3"
        >
          {club.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={club.logoUrl} alt="" className="size-10 rounded-md object-contain" />
          ) : (
            <span
              className="size-10 rounded-md border border-border"
              style={{ background: club.colorPrincipal ?? "transparent" }}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{club.nombre}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge variant="outline">No afiliado</Badge>
              {club.estado === "propuesto" ? (
                <Badge variant="secondary">Propuesto</Badge>
              ) : null}
            </div>
          </div>
          <Button asChild variant="ghost" size="icon" className="size-10">
            <Link
              href={`/super-admin/clubes/no-afiliados/${club.id}`}
              aria-label={`Editar ${club.nombre}`}
              title="Editar"
            >
              <Pencil />
            </Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}
