"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ClubConAvatar } from "@/dominio/avatar-club";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  ClubAfiliadoEnLista,
  ClubDelListado,
} from "@/dominio/filtro-clubes-super-admin";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { RivalExternoEnLista } from "@/dominio/rival-externo";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";

/**
 * Los clubes del Panel del Super Admin, afiliados y no afiliados en una sola
 * grilla. Cada tarjeta lleva a la edición del club. Los eliminados quedan en
 * «Ver eliminados» y se pueden restaurar.
 */
export function ListaClubes({
  clubes,
  vacio,
  eliminados,
  restaurar,
}: {
  clubes: ClubDelListado<ClubAfiliadoEnLista, RivalExternoEnLista>[];
  vacio: string;
  eliminados: ClubAfiliadoEnLista[];
  restaurar: (clubId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [verEliminados, setVerEliminados] = useState(false);
  const [restaurando, iniciarRestaurar] = useTransition();
  const [errorRestaurar, setErrorRestaurar] = useState<string | null>(null);

  function restaurarClub(club: ClubAfiliadoEnLista) {
    setErrorRestaurar(null);
    iniciarRestaurar(async () => {
      const resultado = await restaurar(club.id);
      if (!resultado.ok) {
        setErrorRestaurar(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {clubes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {clubes.map((item) => (
            <li key={`${item.tipo}-${item.club.id}`}>
              {item.tipo === "afiliado" ? (
                <Tarjeta href={`/super-admin/clubes/${item.club.slug}`} avatar={item.club}>
                  <p className="truncate font-medium">{item.club.nombre}</p>
                  <p className="text-xs text-muted-foreground">{item.club.textoAdmins}</p>
                  <div className="mt-1">
                    <Badge variant="outline">Afiliado</Badge>
                  </div>
                </Tarjeta>
              ) : (
                <Tarjeta
                  href={`/super-admin/clubes/no-afiliados/${item.club.id}`}
                  avatar={{ ...item.club, escudo: item.club.logoUrl }}
                >
                  <p className="truncate font-medium">{item.club.nombre}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <Badge variant="outline">No afiliado</Badge>
                    {item.club.estado === "propuesto" ? (
                      <Badge variant="secondary">Propuesto</Badge>
                    ) : null}
                  </div>
                </Tarjeta>
              )}
            </li>
          ))}
        </ul>
      )}

      {eliminados.length > 0 ? (
        <section className="flex flex-col gap-3">
          <button
            type="button"
            aria-expanded={verEliminados}
            className="self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => setVerEliminados((valor) => !valor)}
          >
            {verEliminados ? "Ocultar" : "Ver"} eliminados ({eliminados.length})
          </button>
          {verEliminados ? (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
              {eliminados.map((club) => (
                <li key={club.id} className="flex items-center gap-3 px-3 py-3">
                  <EscudoClub club={club} tamano="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-muted-foreground">{club.nombre}</p>
                    <p className="text-xs text-muted-foreground">Eliminado</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 text-sm"
                    disabled={restaurando}
                    onClick={() => restaurarClub(club)}
                  >
                    Restaurar
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          {errorRestaurar ? <p className="text-sm text-destructive">{errorRestaurar}</p> : null}
        </section>
      ) : null}
    </div>
  );
}

function Tarjeta({
  href,
  avatar,
  children,
}: {
  href: string;
  avatar: ClubConAvatar;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex h-full items-center gap-3 rounded-md border border-border bg-card px-3 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <EscudoClub club={avatar} />
      <div className="min-w-0 flex-1">{children}</div>
    </Link>
  );
}
