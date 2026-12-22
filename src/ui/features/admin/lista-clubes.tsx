"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  ClubAfiliadoEnLista,
  ClubDelListado,
} from "@/dominio/filtro-clubes-super-admin";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { RivalExternoEnLista } from "@/dominio/rival-externo";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { GrillaDeLista, TarjetaDeLista, VacioDeLista } from "@/ui/compartidos/lista";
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
        <VacioDeLista>{vacio}</VacioDeLista>
      ) : (
        <GrillaDeLista>
          {clubes.map((item) =>
            item.tipo === "afiliado" ? (
              <TarjetaDeLista
                key={`${item.tipo}-${item.club.id}`}
                href={`/super-admin/clubes/${item.club.slug}`}
                media={<EscudoClub club={item.club} />}
                titulo={item.club.nombre}
              >
                <p className="text-xs text-muted-foreground">{item.club.textoAdmins}</p>
                <div className="mt-1">
                  <Badge variant="outline">Afiliado</Badge>
                </div>
              </TarjetaDeLista>
            ) : (
              <TarjetaDeLista
                key={`${item.tipo}-${item.club.id}`}
                href={`/super-admin/clubes/no-afiliados/${item.club.id}`}
                media={<EscudoClub club={{ ...item.club, escudo: item.club.logoUrl }} />}
                titulo={item.club.nombre}
              >
                <div className="mt-1 flex flex-wrap gap-1">
                  <Badge variant="outline">No afiliado</Badge>
                  {item.club.estado === "propuesto" ? (
                    <Badge variant="secondary">Propuesto</Badge>
                  ) : null}
                </div>
              </TarjetaDeLista>
            ),
          )}
        </GrillaDeLista>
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
            <GrillaDeLista>
              {eliminados.map((club) => (
                <TarjetaDeLista
                  key={club.id}
                  className="text-muted-foreground"
                  media={<EscudoClub club={club} />}
                  titulo={club.nombre}
                  accion={
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 text-sm"
                      disabled={restaurando}
                      onClick={() => restaurarClub(club)}
                    >
                      Restaurar
                    </Button>
                  }
                >
                  <p className="text-xs">Eliminado</p>
                </TarjetaDeLista>
              ))}
            </GrillaDeLista>
          ) : null}
          {errorRestaurar ? <p className="text-sm text-destructive">{errorRestaurar}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
