"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  filtrarContenidos,
  quienesSubieron,
  tagsDeLaBase,
  type ContenidoEnLista,
} from "@/dominio/contenidos";
import type { ResultadoConId } from "@/dominio/resultado";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";
import { Button } from "@/ui/nativos/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/ui/nativos/dialog";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";
import { Textarea } from "@/ui/nativos/textarea";
import { CLASE_GRILLA_CONTENIDOS } from "./grilla-contenidos";
import { TarjetaContenido } from "./tarjeta-contenido";

export function BaseContenidos({
  contenidos,
  puedeGestionar,
  cargar,
}: {
  contenidos: ContenidoEnLista[];
  puedeGestionar: boolean;
  cargar: (formData: FormData) => Promise<ResultadoConId>;
}) {
  const router = useRouter();
  const [tag, setTag] = useState("");
  const [subidoPor, setSubidoPor] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const tags = useMemo(() => tagsDeLaBase(contenidos), [contenidos]);
  const autores = useMemo(() => quienesSubieron(contenidos), [contenidos]);
  const visibles = useMemo(
    () =>
      filtrarContenidos(contenidos, {
        tags: tag ? [tag] : [],
        subidoPorUsuarioId: subidoPor || null,
      }),
    [contenidos, tag, subidoPor],
  );
  const accionCargar = useMemo(
    () =>
      puedeGestionar ? (
        <Button type="button" onClick={() => setAbierto(true)}>
          Cargar contenido
        </Button>
      ) : null,
    [puedeGestionar, setAbierto],
  );
  const enTopBar = useAccionDeLista(accionCargar);

  function enviar(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const resultado = await cargar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      setAbierto(false);
      router.refresh();
    });
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="grid w-full gap-3 sm:flex sm:w-auto sm:flex-wrap sm:items-end">
          <div className="flex flex-col gap-1.5 sm:w-56">
            <Label htmlFor="filtro-tag">Tag</Label>
            <Select
              id="filtro-tag"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
            >
              <option value="">Todos</option>
              {tags.map((nombre) => (
                <option key={nombre} value={nombre}>
                  {nombre}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5 sm:w-56">
            <Label htmlFor="filtro-autor">Quién lo subió</Label>
            <Select
              id="filtro-autor"
              value={subidoPor}
              onChange={(e) => setSubidoPor(e.target.value)}
            >
              <option value="">Todos</option>
              {autores.map((autor) => (
                <option key={autor.usuarioId} value={autor.usuarioId}>
                  {autor.nombre}
                </option>
              ))}
            </Select>
          </div>
        </div>
        {puedeGestionar ? (
          <Dialog open={abierto} onOpenChange={setAbierto}>
            {enTopBar ? null : (
              <Button type="button" className="w-full sm:w-auto" onClick={() => setAbierto(true)}>
                Cargar contenido
              </Button>
            )}
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Cargar contenido</DialogTitle>
                <DialogDescription>
                  Pegá el link. El video se muestra embebido; no se descarga.
                </DialogDescription>
              </DialogHeader>
              <form action={enviar} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="contenido-link">Link</Label>
                  <Input
                    id="contenido-link"
                    name="link"
                    required
                    placeholder="https://www.instagram.com/reel/…"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="contenido-titulo">Título</Label>
                  <Input id="contenido-titulo" name="titulo" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="contenido-descripcion">Descripción</Label>
                  <Textarea
                    id="contenido-descripcion"
                    name="descripcion"
                    rows={3}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="contenido-tags">Tags</Label>
                  <Input
                    id="contenido-tags"
                    name="tags"
                    placeholder="tacle, pase, defensa"
                  />
                  <p className="text-xs text-muted-foreground">
                    Separados por coma. Podés crear tags nuevos.
                  </p>
                </div>
                {error ? (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                ) : null}
                <Button type="submit" disabled={pendiente}>
                  {pendiente ? "Guardando…" : "Guardar"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      {visibles.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {contenidos.length === 0
            ? "Todavía no hay contenidos en la base del club."
            : "Ningún contenido coincide con los filtros."}
        </p>
      ) : (
        <div className={CLASE_GRILLA_CONTENIDOS}>
          {visibles.map((contenido) => (
            <TarjetaContenido key={contenido.id} contenido={contenido} />
          ))}
        </div>
      )}
    </div>
  );
}
