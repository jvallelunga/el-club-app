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
import { Button } from "@/ui/nativos/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/nativos/dialog";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { TarjetaContenido } from "./tarjeta-contenido";

const SELECT = "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Tag
            <select className={SELECT} value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">Todos</option>
              {tags.map((nombre) => (
                <option key={nombre} value={nombre}>
                  {nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Quién lo subió
            <select
              className={SELECT}
              value={subidoPor}
              onChange={(e) => setSubidoPor(e.target.value)}
            >
              <option value="">Todos</option>
              {autores.map((autor) => (
                <option key={autor.usuarioId} value={autor.usuarioId}>
                  {autor.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        {puedeGestionar ? (
          <Dialog open={abierto} onOpenChange={setAbierto}>
            <DialogTrigger asChild>
              <Button type="button">Cargar contenido</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Cargar contenido</DialogTitle>
                <DialogDescription>
                  Pegá el link. El video se muestra embebido; no se descarga.
                </DialogDescription>
              </DialogHeader>
              <form action={enviar} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="contenido-link">Link</Label>
                  <Input
                    id="contenido-link"
                    name="link"
                    required
                    placeholder="https://www.instagram.com/reel/…"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="contenido-titulo">Título</Label>
                  <Input id="contenido-titulo" name="titulo" required />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="contenido-descripcion">Descripción</Label>
                  <textarea
                    id="contenido-descripcion"
                    name="descripcion"
                    rows={3}
                    className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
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
        <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibles.map((contenido) => (
            <TarjetaContenido key={contenido.id} contenido={contenido} />
          ))}
        </div>
      )}
    </div>
  );
}
