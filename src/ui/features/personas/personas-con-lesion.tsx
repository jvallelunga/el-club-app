"use client";

import type { PersonaEnLista } from "@/dominio/lista-personas";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { BarraDeLista } from "@/ui/compartidos/lista";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import {
  LesionesDeLaPersona,
  type FichaCargada,
} from "@/ui/features/lesiones/lesiones-de-la-persona";
import type { AccionesLesiones } from "@/ui/features/lesiones/seccion-lesiones";
import {
  ColumnaDePersonas,
  EtiquetasDeVinculo,
  FiltroDeLesion,
  FiltrosDeporteYDivision,
  SinPersonaElegida,
  useFichaALaVista,
  useListaDePersonas,
} from "./lista-de-personas";

export type ComandosDeLesiones = {
  cargarFicha: (personaId: string) => Promise<FichaCargada>;
  cargar: (personaId: string, formData: FormData) => Promise<ResultadoConId>;
  evolucionar: (
    personaId: string,
    lesionId: string,
    formData: FormData,
  ) => Promise<ResultadoSimple>;
};

/**
 * Los comandos de una persona. `fijar` la deja en la URL antes de guardar: con el
 * alta sale del filtro de lesión activa, y la ficha tiene que seguir a la vista.
 */
export function accionesDeLesiones(
  lesiones: ComandosDeLesiones,
  personaId: string,
  fijar: () => void,
): AccionesLesiones {
  return {
    cargar: (formData) => {
      fijar();
      return lesiones.cargar(personaId, formData);
    },
    evolucionar: (lesionId, formData) => {
      fijar();
      return lesiones.evolucionar(personaId, lesionId, formData);
    },
  };
}

/**
 * Personas para quien tiene `lesiones.ver` y no la lista completa: solo las que
 * tienen una lesión activa a su alcance, sin documento, contacto ni roles.
 */
export function PersonasConLesion({
  personas,
  anioEnCurso,
  lesiones,
}: {
  personas: PersonaEnLista[];
  anioEnCurso: number;
  lesiones: ComandosDeLesiones;
}) {
  const { vista, filtro, busqueda, setBusqueda, lista, elegida, cambiarVista, filtrar } =
    useListaDePersonas(personas, "fija");
  const fichaRef = useFichaALaVista(vista.personaId);

  return (
    <SeccionDePanel descripcion="Las personas con una lesión activa a tu alcance. En la ficha se cargan sus lesiones y la evolución.">
      <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre o apellido">
        <FiltrosDeporteYDivision personas={personas} filtro={filtro} filtrar={filtrar} />
        <FiltroDeLesion personas={personas} filtro={filtro} filtrar={filtrar} conTodas={false} />
      </BarraDeLista>

      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_1fr]">
        <ColumnaDePersonas
          lista={lista}
          elegidaId={elegida?.id ?? null}
          anioEnCurso={anioEnCurso}
          vacio="No hay personas con una lesión activa."
          onElegir={(personaId) => cambiarVista({ personaId })}
        />
        <section
          ref={fichaRef}
          className="scroll-mt-28 rounded-xl border border-border bg-card p-4"
        >
          {elegida ? (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <h2 className="font-display text-3xl uppercase tracking-tight">
                  {elegida.apellido}, {elegida.nombre}
                </h2>
                <EtiquetasDeVinculo persona={elegida} anioEnCurso={anioEnCurso} />
              </div>
              <LesionesDeLaPersona
                key={elegida.id}
                personaId={elegida.id}
                nombrePersona={`${elegida.apellido}, ${elegida.nombre}`}
                cargarFicha={lesiones.cargarFicha}
                acciones={accionesDeLesiones(lesiones, elegida.id, () =>
                  cambiarVista({ personaId: elegida.id }),
                )}
              />
            </div>
          ) : (
            <SinPersonaElegida pedida={vista.personaId !== null} />
          )}
        </section>
      </div>
    </SeccionDePanel>
  );
}
