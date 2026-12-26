"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { useCambios } from "@/ui/compartidos/cambios-sin-guardar";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import { ConVistaPrevia } from "@/ui/features/predio/vista-previa-instalacion";
import { cn } from "@/lib/utils";
import {
  TIPOS_INSTALACION,
  type ClaveTipoInstalacion,
} from "@/dominio/tipos-instalacion";

const CAMPO = "h-12 rounded-xl px-3 text-base";
const SELECT = cn(CAMPO, "w-full border border-input bg-background");

export type ResultadoGuardarInstalacion =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export type InicialInstalacion = {
  tipo: ClaveTipoInstalacion;
  nombre: string;
  notas: string;
};

export function FormularioInstalacion({
  destino,
  guardar,
  inicial,
  accionEliminar,
}: {
  accionEliminar?: ReactNode;
  destino: string;
  guardar: (formData: FormData) => Promise<ResultadoGuardarInstalacion>;
  inicial?: InicialInstalacion;
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState<ClaveTipoInstalacion>(
    inicial?.tipo ?? TIPOS_INSTALACION[0].clave,
  );
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  const [intento, setIntento] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const { hayCambios, marcarGuardado } = useCambios(
    { tipo, nombre, notas },
    { activo: Boolean(inicial) },
  );

  const errorNombre = nombre.trim()
    ? null
    : "Poné un nombre, por ejemplo «Cancha 1».";

  return (
    <ConVistaPrevia tipo={tipo}>
      <form id="formulario-instalacion"
        className="flex w-full flex-col gap-4"
        onSubmit={(evento) => {
          evento.preventDefault();
          setIntento(true);
          setErrorServidor(null);
          if (errorNombre) return;
          const formData = new FormData();
          formData.set("tipo", tipo);
          formData.set("nombre", nombre);
          formData.set("notas", notas);
          startTransition(async () => {
            const resultado = await guardar(formData);
            if (!resultado.ok) {
              setErrorServidor(resultado.error);
              return;
            }
            marcarGuardado();
            router.push(destino);
            router.refresh();
          });
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ins-tipo" className="text-sm">
            Tipo
          </Label>
          <select
            id="ins-tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as ClaveTipoInstalacion)}
            className={SELECT}
          >
            {TIPOS_INSTALACION.map((opcion) => (
              <option key={opcion.clave} value={opcion.clave}>
                {opcion.nombre}
              </option>
            ))}
          </select>
          <p className="text-xs leading-relaxed text-muted-foreground">
            La lista es la misma para todos los clubes. Si no está, elegí «Otra»:
            el nombre de la instalación dice qué es.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ins-nombre" className="text-sm">
            Nombre
          </Label>
          <Input
            id="ins-nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Cancha 1"
            className={CAMPO}
            aria-invalid={intento && Boolean(errorNombre)}
          />
          {intento && errorNombre ? (
            <p className="text-sm text-destructive" role="alert">
              {errorNombre}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Cómo la distinguen si hay más de una del mismo tipo.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ins-notas" className="text-sm">
            Notas{" "}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <textarea
            id="ins-notas"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Césped natural, con iluminación."
            rows={4}
            className="min-h-28 w-full rounded-xl border border-input bg-transparent px-3 py-2.5 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          />
        </div>

        {errorServidor ? (
          <p className="text-sm text-destructive" role="alert">
            {errorServidor}
          </p>
        ) : null}

        <BotoneraDeFormulario
          formId="formulario-instalacion"
          cancelarHref={destino}
          etiqueta={inicial ? "Guardar cambios" : "Agregar instalación"}
          pendiente={pending}
          deshabilitado={Boolean(inicial) && !hayCambios}
          izquierda={accionEliminar}
        />
      </form>
    </ConVistaPrevia>
  );
}
