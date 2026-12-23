"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ETIQUETAS_ESTADO_LESION } from "@/dominio/lesiones";
import {
  conteosFiltroLesion,
  etiquetasDeFila,
  filtrarListaPersonas,
  opcionesFiltroLista,
  type FiltroLesion,
  type FiltroListaPersonas,
  type PersonaEnLista,
} from "@/dominio/lista-personas";
import {
  consultaDePersonas,
  leerVistaPersonas,
  type VistaPersonas,
} from "@/dominio/vista-personas";
import { FiltroDeLista } from "@/ui/compartidos/lista";
import { BadgeEstadoLesion } from "@/ui/features/lesiones/badge-estado-lesion";

const ETIQUETAS_FILTRO_LESION: Record<FiltroLesion, string> = {
  activas: "Lesión activa",
  reposo_total: ETIQUETAS_ESTADO_LESION.reposo_total,
  diferenciado: ETIQUETAS_ESTADO_LESION.diferenciado,
};

/** Desde este ancho la ficha está al lado de la lista y no debajo (`lg`). */
const MEDIA_DOS_COLUMNAS = "(min-width: 1024px)";
const ESPERA_DE_LA_FICHA_MS = 2000;

/**
 * Filtros, persona elegida y pestaña de la ficha, que viven en la URL, y la
 * lista que resulta. El texto buscado queda afuera de la URL: puede ser un DNI.
 */
export function useListaDePersonas<P extends PersonaEnLista>(
  personas: readonly P[],
  /** `fija`: siempre hay uno puesto, sin filtros de rol ni vínculo. `oculta`: no se ofrece ni se aplica. */
  lesion: "opcional" | "fija" | "oculta",
) {
  const consulta = useSearchParams();
  const vista = useMemo<VistaPersonas>(() => {
    const leida = leerVistaPersonas(consulta);
    if (lesion === "oculta") return { ...leida, lesion: null };
    if (lesion === "fija") {
      return { ...leida, rol: null, vinculo: "todas", lesion: leida.lesion ?? "activas" };
    }
    return leida;
  }, [consulta, lesion]);
  const [busqueda, setBusqueda] = useState("");

  const filtro = useMemo<FiltroListaPersonas>(() => ({ ...vista, busqueda }), [vista, busqueda]);
  const lista = useMemo(() => filtrarListaPersonas(personas, filtro), [personas, filtro]);
  const elegida = vista.personaId
    ? (personas.find((persona) => persona.id === vista.personaId) ?? null)
    : (lista[0] ?? null);

  function cambiarVista(cambios: Partial<VistaPersonas>) {
    const texto = consultaDePersonas({ ...vista, ...cambios });
    window.history.replaceState(null, "", texto ? `?${texto}` : window.location.pathname);
  }

  /** Al filtrar, la persona elegida se mantiene solo si sigue en la lista. */
  function filtrar(cambios: Partial<VistaPersonas>) {
    const sigue = filtrarListaPersonas(personas, { ...filtro, ...cambios }).some(
      (persona) => persona.id === vista.personaId,
    );
    cambiarVista({ ...cambios, seccion: null, ...(sigue ? {} : { personaId: null }) });
  }

  return { vista, filtro, busqueda, setBusqueda, lista, elegida, cambiarVista, filtrar };
}

/** En el celular la ficha queda debajo de la lista: un link a una persona baja hasta ella. */
export function useFichaALaVista(personaId: string | null) {
  const ref = useRef<HTMLElement>(null);
  const [pedida] = useState(personaId);
  useEffect(() => {
    const ficha = ref.current;
    if (!pedida || !ficha || window.matchMedia(MEDIA_DOS_COLUMNAS).matches) return;
    // Las lesiones llegan después: recién ahí la página es tan alta como para subir la ficha.
    const observador = new ResizeObserver(() => ficha.scrollIntoView());
    observador.observe(ficha);
    const corte = window.setTimeout(() => observador.disconnect(), ESPERA_DE_LA_FICHA_MS);
    return () => {
      window.clearTimeout(corte);
      observador.disconnect();
    };
  }, [pedida]);
  return ref;
}

type FiltroProps = {
  personas: readonly PersonaEnLista[];
  filtro: FiltroListaPersonas;
  filtrar: (cambios: Partial<VistaPersonas>) => void;
};

export function FiltrosDeporteYDivision({
  personas,
  filtro,
  filtrar,
  nombresDeportes = {},
}: FiltroProps & {
  /** Para nombrar un deporte elegido por link que todavía no tiene personas. */
  nombresDeportes?: Record<string, string>;
}) {
  const { deportes, divisiones } = opcionesFiltroLista(personas, filtro);
  const deporteId = filtro.deporteId ?? "";
  const divisionId = filtro.divisionId ?? "";
  const visibles = deporteId
    ? divisiones.filter((division) => division.deporteId === deporteId)
    : divisiones;
  return (
    <>
      <FiltroDeLista
        etiqueta="Deporte"
        valor={deporteId}
        onCambiar={(valor) => filtrar({ deporteId: valor || null, divisionId: null })}
      >
        <option value="">Todos</option>
        {deporteId && !deportes.some((deporte) => deporte.id === deporteId) ? (
          <option value={deporteId}>{nombresDeportes[deporteId] ?? "Otro deporte"} (0)</option>
        ) : null}
        {deportes.map((deporte) => (
          <option key={deporte.id} value={deporte.id}>
            {deporte.nombre} ({deporte.cantidad})
          </option>
        ))}
      </FiltroDeLista>
      <FiltroDeLista
        etiqueta="División"
        valor={divisionId}
        onCambiar={(valor) => filtrar({ divisionId: valor || null })}
      >
        <option value="">Todas</option>
        {divisionId && !visibles.some((division) => division.id === divisionId) ? (
          <option value={divisionId}>Otra división (0)</option>
        ) : null}
        {visibles.map((division) => (
          <option key={division.id} value={division.id}>
            {division.nombre} ({division.cantidad})
          </option>
        ))}
      </FiltroDeLista>
    </>
  );
}

export function FiltroDeLesion({
  personas,
  filtro,
  filtrar,
  conTodas = true,
}: FiltroProps & { conTodas?: boolean }) {
  const conteos = conteosFiltroLesion(personas, filtro);
  return (
    <FiltroDeLista
      etiqueta="Lesión"
      valor={filtro.lesion ?? ""}
      onCambiar={(valor) => filtrar({ lesion: (valor || null) as FiltroLesion | null })}
    >
      {conTodas ? <option value="">Todas ({conteos.todas})</option> : null}
      {(Object.keys(ETIQUETAS_FILTRO_LESION) as FiltroLesion[]).map((lesion) => (
        <option key={lesion} value={lesion}>
          {ETIQUETAS_FILTRO_LESION[lesion]} ({conteos[lesion]})
        </option>
      ))}
    </FiltroDeLista>
  );
}

export function EtiquetasDeVinculo({
  persona,
  anioEnCurso,
}: {
  persona: PersonaEnLista;
  anioEnCurso: number;
}) {
  return (
    <span className="flex flex-wrap gap-1">
      {persona.lesion ? <BadgeEstadoLesion estado={persona.lesion} /> : null}
      {etiquetasDeFila(persona.vinculos, anioEnCurso).map((etiqueta) => (
        <span
          key={etiqueta}
          className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
        >
          {etiqueta}
        </span>
      ))}
    </span>
  );
}

/** La columna de la izquierda: una fila por persona, con sus vínculos y su lesión activa. */
export function ColumnaDePersonas({
  lista,
  elegidaId,
  anioEnCurso,
  vacio = "No hay personas para mostrar.",
  onElegir,
}: {
  lista: readonly PersonaEnLista[];
  elegidaId: string | null;
  anioEnCurso: number;
  vacio?: string;
  onElegir: (personaId: string) => void;
}) {
  return (
    <aside className="flex max-h-[70vh] flex-col rounded-xl border border-border bg-card p-3">
      <ul className="min-h-0 flex-1 overflow-y-auto p-px">
        {lista.map((persona) => (
          <li key={persona.id}>
            <button
              type="button"
              aria-current={elegidaId === persona.id ? "true" : undefined}
              onClick={() => onElegir(persona.id)}
              className={
                elegidaId === persona.id
                  ? "flex w-full flex-col gap-1 rounded-md bg-background px-2 py-2 text-left ring-1 ring-border"
                  : "flex w-full flex-col gap-1 rounded-md px-2 py-2 text-left hover:bg-background/60"
              }
            >
              <span className="text-sm font-medium">
                {persona.apellido}, {persona.nombre}
              </span>
              {persona.documento ? (
                <span className="text-xs text-muted-foreground">DNI {persona.documento}</span>
              ) : null}
              <EtiquetasDeVinculo persona={persona} anioEnCurso={anioEnCurso} />
            </button>
          </li>
        ))}
        {lista.length === 0 ? (
          <li className="px-2 py-6 text-center text-sm text-muted-foreground">{vacio}</li>
        ) : null}
      </ul>
    </aside>
  );
}

export function SinPersonaElegida({ pedida }: { pedida: boolean }) {
  return (
    <p className="text-sm text-muted-foreground">
      {pedida
        ? "Esa persona ya no está en la lista o no la podés ver. Elegí otra."
        : "Elegí una persona."}
    </p>
  );
}
