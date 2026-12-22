"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, Pencil, Trash2 } from "lucide-react";
import type { ClubConAvatar } from "@/dominio/avatar-club";
import type { ResultadoSimple } from "@/dominio/resultado";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";

export type ClubDeLaLista = ClubConAvatar & {
  id: string;
  slug: string;
  /** «Sin Admins», «1 Admin», «3 Admins». */
  textoAdmins: string;
};

/**
 * Los clubes del Panel del Super Admin: se entra al portal del club (el mismo
 * destino que el selector de panel), se edita o se elimina (soft delete, con
 * confirmación). Los eliminados quedan en «Ver eliminados» y se pueden restaurar.
 */
export function ListaClubes({
  clubes,
  eliminados,
  eliminar,
  restaurar,
}: {
  clubes: ClubDeLaLista[];
  eliminados: ClubDeLaLista[];
  eliminar: (clubId: string) => Promise<ResultadoSimple>;
  restaurar: (clubId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [aEliminar, setAEliminar] = useState<ClubDeLaLista | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);
  const [eliminando, iniciarEliminar] = useTransition();
  const [verEliminados, setVerEliminados] = useState(false);
  const [restaurando, iniciarRestaurar] = useTransition();
  const [errorRestaurar, setErrorRestaurar] = useState<string | null>(null);

  function confirmarEliminar() {
    if (!aEliminar) return;
    const club = aEliminar;
    iniciarEliminar(async () => {
      const resultado = await eliminar(club.id);
      if (!resultado.ok) {
        setErrorEliminar(resultado.error);
        return;
      }
      setAEliminar(null);
      router.refresh();
    });
  }

  function restaurarClub(club: ClubDeLaLista) {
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
        <p className="text-sm text-muted-foreground">
          Todavía no hay clubes. Creá el primero para empezar.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {clubes.map((club) => (
            <li
              key={club.id}
              className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-3"
            >
              <EscudoClub club={club} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{club.nombre}</p>
                <p className="text-xs text-muted-foreground">{club.textoAdmins}</p>
                <div className="mt-1">
                  <Badge variant="outline">Afiliado</Badge>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button asChild variant="ghost" size="icon" className="size-10">
                  <Link
                    href={`/c/${club.slug}`}
                    aria-label={`Entrar a ${club.nombre}`}
                    title="Entrar al club"
                  >
                    <LogIn />
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="icon" className="size-10">
                  <Link
                    href={`/super-admin/clubes/${club.slug}`}
                    aria-label={`Editar ${club.nombre}`}
                    title="Editar"
                  >
                    <Pencil />
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-10 text-destructive hover:text-destructive"
                  aria-label={`Eliminar ${club.nombre}`}
                  title="Eliminar"
                  onClick={() => {
                    setErrorEliminar(null);
                    setAEliminar(club);
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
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

      <DialogoConfirmar
        abierto={aEliminar !== null}
        onCerrar={() => setAEliminar(null)}
        titulo={`¿Eliminar ${aEliminar?.nombre ?? "el club"}?`}
        accion="Eliminar club"
        accionPendiente="Eliminando…"
        pendiente={eliminando}
        error={errorEliminar}
        onConfirmar={confirmarEliminar}
      >
        <p>
          Sus Admins dejan de verlo y de administrarlo, y su sitio deja de estar a la vista. Sus
          datos quedan guardados.
        </p>
        <p>Lo podés restaurar desde «Ver eliminados».</p>
      </DialogoConfirmar>
    </div>
  );
}
