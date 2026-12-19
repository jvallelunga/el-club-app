/**
 * Persistencia de la base de contenidos (#183). Los permisos los exige el
 * comando o la consulta antes de llamar acá.
 */

import type {
  AltaContenidoValidada,
  ContenidoEnLista,
  PlataformaContenido,
} from "@/dominio/contenidos";
import { PLATAFORMAS_CONTENIDO } from "@/dominio/contenidos";

export type ContenidoPersistido = {
  id: string;
  clubId: string;
  link: string;
  titulo: string;
  descripcion: string | null;
  plataforma: PlataformaContenido;
  subidoPorUsuarioId: string;
  creadoEn: string;
};

export type AlmacenContenidos = {
  listar(clubId: string): Promise<ContenidoPersistido[]>;
  tagsDeContenidos(
    clubId: string,
    contenidoIds: readonly string[],
  ): Promise<{ contenidoId: string; nombre: string }[]>;
  nombresDeUsuarios(
    clubId: string,
    usuarioIds: readonly string[],
  ): Promise<Record<string, string>>;
  crear(
    clubId: string,
    datos: AltaContenidoValidada,
    subidoPorUsuarioId: string,
  ): Promise<string>;
};

export function plataformaGuardada(valor: string): PlataformaContenido {
  if ((PLATAFORMAS_CONTENIDO as readonly string[]).includes(valor)) {
    return valor as PlataformaContenido;
  }
  return "otra";
}

export async function contenidosDelClub(
  clubId: string,
  almacen: AlmacenContenidos,
): Promise<ContenidoEnLista[]> {
  const filas = await almacen.listar(clubId);
  const ids = filas.map((f) => f.id);
  const [asignados, nombres] = await Promise.all([
    almacen.tagsDeContenidos(clubId, ids),
    almacen.nombresDeUsuarios(
      clubId,
      [...new Set(filas.map((f) => f.subidoPorUsuarioId))],
    ),
  ]);
  const tagsPorId = new Map<string, string[]>();
  for (const fila of asignados) {
    const lista = tagsPorId.get(fila.contenidoId) ?? [];
    lista.push(fila.nombre);
    tagsPorId.set(fila.contenidoId, lista);
  }
  return filas.map((fila) => ({
    id: fila.id,
    link: fila.link,
    titulo: fila.titulo,
    descripcion: fila.descripcion,
    plataforma: fila.plataforma,
    tags: (tagsPorId.get(fila.id) ?? []).sort((a, b) => a.localeCompare(b, "es")),
    subidoPorUsuarioId: fila.subidoPorUsuarioId,
    subidoPorNombre: nombres[fila.subidoPorUsuarioId] ?? "Alguien del club",
  }));
}

export async function registrarContenido(
  input: {
    clubId: string;
    datos: AltaContenidoValidada;
    subidoPorUsuarioId: string;
  },
  almacen: AlmacenContenidos,
): Promise<string> {
  return almacen.crear(input.clubId, input.datos, input.subidoPorUsuarioId);
}
