/**
 * Lo que la pantalla de Personas muestra según su URL (#243): los filtros, la
 * persona elegida y la pestaña de su ficha. Así una métrica, un deporte o un
 * badge de lesión pueden abrirla ya filtrada.
 */

import { FILTROS_LESION, type FiltroLesion, type FiltroVinculo } from "./lista-personas";
import { SECCIONES_FICHA, type SeccionFicha } from "./personas";

export type VistaPersonas = {
  deporteId: string | null;
  divisionId: string | null;
  rol: string | null;
  vinculo: FiltroVinculo;
  lesion: FiltroLesion | null;
  personaId: string | null;
  /** Null: la pestaña que corresponde al filtro (ver `seccionDeLaFicha`). */
  seccion: SeccionFicha | null;
};

const SLUG_DE_SECCION: Record<SeccionFicha, string> = {
  Datos: "datos",
  Divisiones: "divisiones",
  "Posiciones de juego": "posiciones",
  Staff: "staff",
  Roles: "roles",
  Lesiones: "lesiones",
};

export function leerVistaPersonas(consulta: { get(clave: string): string | null }): VistaPersonas {
  const vinculo = consulta.get("vinculo");
  const lesion = consulta.get("lesion");
  const ficha = consulta.get("ficha");
  return {
    deporteId: consulta.get("deporte") || null,
    divisionId: consulta.get("division") || null,
    rol: consulta.get("rol") || null,
    vinculo: vinculo === "con" || vinculo === "sin" ? vinculo : "todas",
    lesion: FILTROS_LESION.find((valor) => valor === lesion) ?? null,
    personaId: consulta.get("persona") || null,
    seccion: SECCIONES_FICHA.find((seccion) => SLUG_DE_SECCION[seccion] === ficha) ?? null,
  };
}

/** Los parámetros de la vista, sin los que están en su valor de fábrica. */
export function consultaDePersonas(vista: Partial<VistaPersonas>): string {
  const consulta = new URLSearchParams();
  if (vista.deporteId) consulta.set("deporte", vista.deporteId);
  if (vista.divisionId) consulta.set("division", vista.divisionId);
  if (vista.rol) consulta.set("rol", vista.rol);
  if (vista.vinculo && vista.vinculo !== "todas") consulta.set("vinculo", vista.vinculo);
  if (vista.lesion) consulta.set("lesion", vista.lesion);
  if (vista.personaId) consulta.set("persona", vista.personaId);
  if (vista.seccion) consulta.set("ficha", SLUG_DE_SECCION[vista.seccion]);
  return consulta.toString();
}

export function rutaPersonas(slug: string, vista: Partial<VistaPersonas> = {}): string {
  const consulta = consultaDePersonas(vista);
  return consulta ? `/c/${slug}/personas?${consulta}` : `/c/${slug}/personas`;
}

/**
 * La pestaña abierta de la ficha. Con el filtro de lesión activo es Lesiones:
 * quien recorre lesionados no tiene que volver a elegirla en cada persona.
 */
export function seccionDeLaFicha(
  vista: Pick<VistaPersonas, "seccion" | "lesion">,
  visibles: readonly SeccionFicha[],
): SeccionFicha {
  const pedida = vista.seccion ?? (vista.lesion ? "Lesiones" : "Datos");
  return visibles.includes(pedida) ? pedida : visibles[0];
}
