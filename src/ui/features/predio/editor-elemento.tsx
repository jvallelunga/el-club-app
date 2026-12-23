"use client";

/**
 * Editor de un elemento personalizado del club (#240): el elemento en 3D y, al
 * lado, su nombre, sus piezas y las propiedades de la elegida. Solo lo usa el
 * Super Admin; el predio lo ubica (editor-predio.tsx).
 */

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import {
  duplicarPieza,
  errorDelElemento,
  piezaNueva,
  tipoPieza,
  type ElementoPersonalizado,
  type PiezaPersonalizada,
} from "@/dominio/elemento-personalizado";
import { NOMBRE_MAXIMO } from "@/dominio/predio";
import type { ResultadoSimple } from "@/dominio/resultado";
import { CLASE_CAMPO, SeccionDeFormulario } from "@/ui/compartidos/formulario";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import type { PiezaEnEditor } from "./lienzo-elemento";
import { ListaPiezas, PaletaPiezas, PropiedadesPieza } from "./piezas-editor";

const LienzoElemento = dynamic(() => import("./lienzo-elemento").then((m) => m.LienzoElemento), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" />,
});

const FORMULARIO = "formulario-elemento";

export type DatosElemento = Omit<ElementoPersonalizado, "id">;

/** El elemento en 3D con sus paneles, sin guardar: también se muestra en el catálogo. */
export function PiezasDelElemento({
  piezas,
  onCambio,
  encabezado,
}: {
  piezas: readonly PiezaEnEditor[];
  onCambio: (piezas: PiezaEnEditor[]) => void;
  /** Lo que va arriba de las piezas: el nombre. */
  encabezado?: ReactNode;
}) {
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const elegida = piezas.find((p) => p.id === seleccion);

  function sumar(pieza: PiezaPersonalizada) {
    const nueva = { ...pieza, id: crypto.randomUUID() };
    onCambio([...piezas, nueva]);
    setSeleccion(nueva.id);
  }

  return (
    <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-[5.5rem]">
        <LienzoElemento
          piezas={piezas}
          seleccion={elegida?.id ?? null}
          onElegir={setSeleccion}
          className="h-[340px] rounded-md border border-border sm:h-[440px] lg:h-[calc(100svh-15rem)] lg:min-h-[420px]"
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Orbitá con el dedo o el mouse, acercate con zoom y tocá una pieza para elegirla. Cada
          cuadro de la grilla mide 1 m.
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        {encabezado}
        <SeccionDeFormulario titulo="Agregar una pieza">
          <PaletaPiezas cantidad={piezas.length} onAgregar={(tipo) => sumar(piezaNueva(tipo))} />
        </SeccionDeFormulario>
        <SeccionDeFormulario titulo={piezas.length > 0 ? `Piezas · ${piezas.length}` : "Piezas"}>
          <ListaPiezas
            piezas={piezas}
            seleccion={elegida?.id ?? null}
            onElegir={setSeleccion}
            onDuplicar={(id) => {
              const pieza = piezas.find((p) => p.id === id);
              if (pieza) sumar(duplicarPieza(pieza));
            }}
            onEliminar={(id) => onCambio(piezas.filter((p) => p.id !== id))}
          />
        </SeccionDeFormulario>
        {elegida ? (
          <SeccionDeFormulario
            titulo={`${tipoPieza(elegida.tipo).nombre} ${piezas.indexOf(elegida) + 1}`}
          >
            <PropiedadesPieza
              key={elegida.id}
              pieza={elegida}
              onCambio={(cambios) =>
                onCambio(piezas.map((p) => (p.id === elegida.id ? { ...p, ...cambios } : p)))
              }
            />
          </SeccionDeFormulario>
        ) : piezas.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            Elegí una pieza, en la lista o en el 3D, para moverla, cambiarle el tamaño o el color.
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Las piezas guardadas no tienen id: en el editor se identifican por su lugar. */
export const conId = (piezas: readonly PiezaPersonalizada[]): PiezaEnEditor[] =>
  piezas.map((pieza, i) => ({ ...pieza, id: `pieza-${i}` }));

export function EditorElemento({
  inicial,
  guardar,
  volverHref,
  accionEliminar,
}: {
  /** Sin nada, arranca vacío. */
  inicial?: DatosElemento;
  guardar: (datos: DatosElemento) => Promise<ResultadoSimple>;
  volverHref: string;
  accionEliminar?: ReactNode;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [piezas, setPiezas] = useState(() => conId(inicial?.piezas ?? []));
  const [hayCambios, setHayCambios] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciarGuardar] = useTransition();

  // Recargar o cerrar la pestaña con cambios: el navegador muestra su aviso.
  useEffect(() => {
    if (!hayCambios) return;
    const antesDeSalir = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener("beforeunload", antesDeSalir);
    return () => window.removeEventListener("beforeunload", antesDeSalir);
  }, [hayCambios]);

  function cambiar(aplicar: () => void) {
    aplicar();
    setHayCambios(true);
    setError(null);
  }

  function enviar() {
    const datos = { nombre, piezas };
    const invalido = errorDelElemento(datos);
    setError(invalido);
    if (invalido) return;
    iniciarGuardar(async () => {
      const resultado = await guardar(datos);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      router.push(volverHref);
      router.refresh();
    });
  }

  return (
    <SeccionDePanel>
      <PiezasDelElemento
        piezas={piezas}
        onCambio={(nuevas) => cambiar(() => setPiezas(nuevas))}
        encabezado={
          // Solo el nombre va en el formulario: Enter en una medida no guarda.
          <form
            id={FORMULARIO}
            className="flex flex-col gap-1.5"
            onSubmit={(evento) => {
              evento.preventDefault();
              enviar();
            }}
          >
            <Label htmlFor="elemento-nombre">Nombre</Label>
            <Input
              id="elemento-nombre"
              value={nombre}
              maxLength={NOMBRE_MAXIMO}
              placeholder="Arco de entrada"
              autoComplete="off"
              className={CLASE_CAMPO}
              aria-invalid={error !== null && nombre.trim() === ""}
              onChange={(evento) => cambiar(() => setNombre(evento.target.value))}
            />
            <p className="text-xs text-muted-foreground">Es el que sale en la leyenda del predio.</p>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        }
      />
      <BotoneraDeFormulario
        formId={FORMULARIO}
        cancelarHref={volverHref}
        etiqueta="Guardar elemento"
        pendiente={guardando}
        izquierda={accionEliminar}
      />
    </SeccionDePanel>
  );
}
