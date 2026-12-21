"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { RivalExternoEnLista } from "@/dominio/rival-externo";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import { ListaClubes, type ClubDeLaLista } from "./lista-clubes";

type Filtro = "afiliados" | "no-afiliados" | "propuestos";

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
  const [filtro, setFiltro] = useState<Filtro>("afiliados");
  const aprobados = useMemo(
    () => noAfiliados.filter((club) => club.estado === "aprobado"),
    [noAfiliados],
  );
  const propuestos = useMemo(
    () => noAfiliados.filter((club) => club.estado === "propuesto"),
    [noAfiliados],
  );

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        {afiliados.length} afiliados · {aprobados.length} no afiliados ·{" "}
        {propuestos.length} propuestos
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={filtro === "afiliados" ? "default" : "outline"}
          onClick={() => setFiltro("afiliados")}
        >
          Afiliados
        </Button>
        <Button
          type="button"
          variant={filtro === "no-afiliados" ? "default" : "outline"}
          onClick={() => setFiltro("no-afiliados")}
        >
          No afiliados
        </Button>
        <Button
          type="button"
          variant={filtro === "propuestos" ? "default" : "outline"}
          onClick={() => setFiltro("propuestos")}
        >
          Propuestos
        </Button>
      </div>

      {filtro === "afiliados" ? (
        <ListaClubes
          clubes={afiliados}
          eliminados={eliminados}
          eliminar={eliminar}
          restaurar={restaurar}
        />
      ) : (
        <ListaNoAfiliados
          clubes={filtro === "propuestos" ? propuestos : aprobados}
          vacio={
            filtro === "propuestos"
              ? "No hay clubes propuestos."
              : "Todavía no hay clubes no afiliados."
          }
        />
      )}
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
