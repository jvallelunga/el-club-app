"use client";

import { useRouter } from "next/navigation";
import { useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
import { Label } from "@/ui/nativos/label";

/** El año de la división. La página lo muestra una vez, arriba de las secciones. */
export function SelectorAnioDivision({
  anio,
  anios,
  baseRuta,
}: {
  anio: number;
  anios: number[];
  /** Ruta de la división; el cambio agrega `?anio=`. */
  baseRuta: string;
}) {
  const router = useRouter();
  const confirmarSalida = useConfirmarSalida();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="anio-division">Año</Label>
      <select
        id="anio-division"
        value={String(anio)}
        onChange={(evento) => {
          const elegido = Number(evento.target.value);
          if (elegido === anio) return;
          confirmarSalida(() => router.push(`${baseRuta}?anio=${elegido}`));
        }}
        className="h-10 rounded-md border border-input bg-background px-3 text-sm"
      >
        {anios.map((opcion) => (
          <option key={opcion} value={String(opcion)}>
            {opcion}
          </option>
        ))}
      </select>
    </div>
  );
}
