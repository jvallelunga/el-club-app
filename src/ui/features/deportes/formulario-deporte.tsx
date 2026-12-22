"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ICONO_DEPORTE_POR_DEFECTO,
  ICONOS_DEPORTE,
  LARGO_MAXIMO_DESCRIPCION_DEPORTE,
  LARGO_MAXIMO_NOMBRE_DEPORTE,
  LARGO_MAXIMO_TIPO_CANCHA,
  type Deporte,
} from "@/dominio/deportes";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  MODELOS_DE_CANCHA,
  modeloDeCancha,
  tipoInstalacion,
  type ClaveTipoInstalacion,
} from "@/dominio/tipos-instalacion";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import { ConVistaPrevia } from "@/ui/features/predio/vista-previa-instalacion";
import { CLASE_CAMPO } from "@/ui/compartidos/formulario";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";
import { Textarea } from "@/ui/nativos/textarea";
import { cn } from "@/lib/utils";
import { IconoDeporte } from "./icono-deporte";

const OTRA_CANCHA = "otra";

// Se guarda desde la barra fija, así que el resultado puede quedar fuera de la vista.
const traerALaVista = (mensaje: HTMLElement | null) => mensaje?.scrollIntoView({ block: "center" });

/** Alta (sin `inicial`) y edición de los datos básicos de un deporte. */
export function FormularioDeporte({
  inicial,
  guardar,
  rutaDeportes,
  cancelarHref,
  accionEliminar,
}: {
  inicial?: Deporte;
  guardar: (formData: FormData) => Promise<ResultadoSimple | ResultadoConId>;
  /** Al crear, se va a `${rutaDeportes}/${id}`. */
  rutaDeportes?: string;
  cancelarHref: string;
  /** Va a la izquierda de la barra inferior. */
  accionEliminar?: ReactNode;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [icono, setIcono] = useState(inicial?.icono ?? ICONO_DEPORTE_POR_DEFECTO);
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [tipoCancha, setTipoCancha] = useState(inicial?.tipoCancha ?? "");
  const [otraCancha, setOtraCancha] = useState(
    Boolean(inicial?.tipoCancha) && !modeloDeCancha(inicial?.tipoCancha ?? null),
  );
  const modelo = modeloDeCancha(tipoCancha);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [pendiente, startTransition] = useTransition();
  const formId = inicial ? "formulario-deporte" : "formulario-nuevo-deporte";

  function elegirCancha(valor: string) {
    setOtraCancha(valor === OTRA_CANCHA);
    setTipoCancha(
      valor === "" || valor === OTRA_CANCHA
        ? ""
        : tipoInstalacion(valor as ClaveTipoInstalacion).nombre,
    );
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    setError(null);
    setGuardado(false);
    const formData = new FormData();
    formData.set("nombre", nombre);
    formData.set("icono", icono);
    formData.set("descripcion", descripcion);
    formData.set("tipoCancha", tipoCancha);
    startTransition(async () => {
      const resultado = await guardar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      if (!("id" in resultado)) {
        setGuardado(true);
      } else if (rutaDeportes) {
        router.push(`${rutaDeportes}/${resultado.id}`);
      }
      router.refresh();
    });
  }

  return (
    <ConVistaPrevia
      tipo={modelo}
      textoSinModelo="Elegí un tipo de cancha para ver cómo se ve en el predio."
    >
      <form
        id={formId}
        onSubmit={enviar}
        onChange={() => setGuardado(false)}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-nombre`} className="text-sm">
            Nombre
          </Label>
          <Input
            id={`${formId}-nombre`}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Rugby masculino"
            maxLength={LARGO_MAXIMO_NOMBRE_DEPORTE}
            required
            className={CLASE_CAMPO}
          />
        </div>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Ícono</legend>
          <div className="flex flex-wrap gap-2">
            {ICONOS_DEPORTE.map((opcion) => {
              const elegido = icono === opcion.clave;
              return (
                <button
                  key={opcion.clave}
                  type="button"
                  aria-label={opcion.nombre}
                  aria-pressed={elegido}
                  title={opcion.nombre}
                  onClick={() => {
                    setIcono(opcion.clave);
                    setGuardado(false);
                  }}
                  className={cn(
                    "flex size-11 items-center justify-center rounded-lg border outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    elegido ? "border-primary bg-primary/10" : "border-border hover:bg-muted",
                  )}
                >
                  <IconoDeporte clave={opcion.clave} className="size-5" />
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-descripcion`} className="text-sm">
            Descripción <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Textarea
            id={`${formId}-descripcion`}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Rugby XV para varones, de infantiles a plantel superior."
            maxLength={LARGO_MAXIMO_DESCRIPCION_DEPORTE}
            rows={3}
            className="min-h-20 rounded-xl px-3 py-2.5"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-tipo-cancha`} className="text-sm">
            Tipo de cancha <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Select
            id={`${formId}-tipo-cancha`}
            value={otraCancha ? OTRA_CANCHA : (modelo ?? "")}
            onChange={(e) => elegirCancha(e.target.value)}
            className={CLASE_CAMPO}
          >
            <option value="">Sin tipo de cancha</option>
            {MODELOS_DE_CANCHA.map((opcion) => (
              <option key={opcion.clave} value={opcion.clave}>
                {opcion.nombre}
              </option>
            ))}
            <option value={OTRA_CANCHA}>Otra (sin modelo 3D)</option>
          </Select>
          {otraCancha ? (
            <Input
              aria-label="Nombre de la cancha"
              value={tipoCancha}
              onChange={(e) => setTipoCancha(e.target.value)}
              placeholder="Cancha de vóley"
              maxLength={LARGO_MAXIMO_TIPO_CANCHA}
              className={CLASE_CAMPO}
            />
          ) : null}
        </div>

        {error ? (
          <p ref={traerALaVista} className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {guardado ? (
          <p ref={traerALaVista} className="text-sm text-muted-foreground" role="status">
            Cambios guardados.
          </p>
        ) : null}
        <BotoneraDeFormulario
          formId={formId}
          cancelarHref={cancelarHref}
          etiqueta={inicial ? "Guardar cambios" : "Guardar"}
          pendiente={pendiente}
          deshabilitado={!nombre.trim()}
          izquierda={accionEliminar}
        />
      </form>
    </ConVistaPrevia>
  );
}
