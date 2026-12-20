"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ResultadoSimple } from "@/dominio/resultado";
import type { ClubParaVincular } from "@/dominio/rival-externo";
import { Button } from "@/ui/nativos/button";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

export function VinculoRivalExterno({
  clubId,
  clubes,
  vincular,
}: {
  clubId: string | null;
  clubes: readonly ClubParaVincular[];
  vincular: (clubId: string | null) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [elegido, setElegido] = useState(clubId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  return (
    <form
      className="flex flex-col gap-2 rounded-md border border-border p-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        setError(null);
        startTransition(async () => {
          const resultado = await vincular(elegido || null);
          if (!resultado.ok) {
            setError(resultado.error);
            return;
          }
          router.refresh();
        });
      }}
    >
      <Label htmlFor="vinculo-club">Vincular a un club de la app</Label>
      <Select
        id="vinculo-club"
        value={elegido}
        disabled={pendiente}
        onChange={(evento) => setElegido(evento.target.value)}
      >
        <option value="">Sin vincular</option>
        {clubes.map((club) => (
          <option key={club.id} value={club.id}>
            {club.nombre}
          </option>
        ))}
      </Select>
      <p className="text-sm text-muted-foreground">
        El nombre visible de las participaciones ya cargadas no cambia solo.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-fit" disabled={pendiente}>
        Guardar vínculo
      </Button>
    </form>
  );
}
