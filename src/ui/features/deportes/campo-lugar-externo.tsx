"use client";

import { MapPin } from "lucide-react";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { MapaEstatico } from "@/ui/features/sedes/mapa-estatico";

/** Solo links web: nunca un `javascript:` u otro esquema como destino. */
export function linkMapsSeguro(valor: string | null | undefined): string | null {
  const texto = (valor ?? "").trim();
  return /^https?:\/\//i.test(texto) ? texto : null;
}

/** «Ver en Maps» para un lugar externo, si tiene un link web. */
export function EnlaceMaps({ mapsUrl }: { mapsUrl: string | null | undefined }) {
  const href = linkMapsSeguro(mapsUrl);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium text-enlace underline-offset-2 hover:underline"
    >
      <MapPin className="size-3.5" />
      Ver en Maps
    </a>
  );
}

/**
 * Lugar externo: nombre y link de Google Maps opcional, con la vista previa
 * del pin como en las sedes. Lo usan el esquema semanal y las sesiones.
 */
export function CampoLugarExterno({
  idBase,
  nombre,
  mapsUrl,
  onNombre,
  onMapsUrl,
}: {
  idBase: string;
  nombre: string;
  mapsUrl: string;
  onNombre: (valor: string) => void;
  onMapsUrl: (valor: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 pl-6">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idBase}-externo`}>Nombre del lugar</Label>
        <Input
          id={`${idBase}-externo`}
          value={nombre}
          maxLength={200}
          placeholder="Parque Municipal"
          onChange={(evento) => onNombre(evento.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idBase}-maps`}>Link de Google Maps (opcional)</Label>
        <Input
          id={`${idBase}-maps`}
          type="url"
          inputMode="url"
          value={mapsUrl}
          maxLength={500}
          placeholder="https://www.google.com/maps/@-34.60,-58.38,16z"
          onChange={(evento) => onMapsUrl(evento.target.value)}
        />
      </div>
      {mapsUrl.trim() ? <MapaEstatico link={mapsUrl} direccion={nombre.trim() || undefined} /> : null}
    </div>
  );
}
