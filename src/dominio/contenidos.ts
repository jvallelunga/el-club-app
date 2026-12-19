/**
 * Base de contenidos del club (#183 / #90).
 * Se pega un link; la plataforma de origen se detecta del host.
 * El video no se descarga: si hay embed oficial, se deriva la URL del iframe.
 */

export const PLATAFORMAS_CONTENIDO = [
  "instagram",
  "tiktok",
  "youtube",
  "otra",
] as const;
export type PlataformaContenido = (typeof PLATAFORMAS_CONTENIDO)[number];

export const ETIQUETAS_PLATAFORMA: Record<PlataformaContenido, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  otra: "Otra",
};

export const PERMISO_VER_CONTENIDOS = "entrenamientos.ver_contenidos";
export const PERMISO_GESTIONAR_CONTENIDOS = "entrenamientos.gestionar_contenidos";

const LINK_MAX = 2000;
const TITULO_MAX = 120;
const DESCRIPCION_MAX = 2000;
const TAG_MAX = 40;

export type ContenidoEnLista = {
  id: string;
  link: string;
  titulo: string;
  descripcion: string | null;
  plataforma: PlataformaContenido;
  tags: string[];
  subidoPorUsuarioId: string;
  subidoPorNombre: string;
};

export type FiltroContenidos = {
  tags: readonly string[];
  subidoPorUsuarioId: string | null;
};

export type AltaContenidoInput = {
  link: string;
  titulo: string;
  descripcion: string;
  tags: readonly string[];
};

export type AltaContenidoValidada = {
  link: string;
  titulo: string;
  descripcion: string | null;
  plataforma: PlataformaContenido;
  tags: string[];
};

export type ResultadoAltaContenido =
  | { ok: true; datos: AltaContenidoValidada }
  | { ok: false; error: string };

function hostDe(url: URL): string {
  return url.hostname.replace(/^www\./, "").toLowerCase();
}

/** Normaliza un link pegado: trim, https si falta esquema, solo http(s). */
export function normalizarLinkContenido(valor: string): string | null {
  const limpio = valor.trim();
  if (!limpio || limpio.length > LINK_MAX) return null;
  const conEsquema = /^[a-z][a-z0-9+.-]*:/i.test(limpio)
    ? limpio
    : `https://${limpio}`;
  let url: URL;
  try {
    url = new URL(conEsquema);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname) return null;
  return url.toString();
}

export function plataformaDesdeLink(link: string): PlataformaContenido | null {
  const normalizado = normalizarLinkContenido(link);
  if (!normalizado) return null;
  const host = hostDe(new URL(normalizado));
  if (host === "instagram.com" || host === "instagr.am") return "instagram";
  if (
    host === "tiktok.com" ||
    host === "vm.tiktok.com" ||
    host === "vt.tiktok.com" ||
    host === "m.tiktok.com"
  ) {
    return "tiktok";
  }
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtu.be" ||
    host === "youtube-nocookie.com" ||
    host === "music.youtube.com"
  ) {
    return "youtube";
  }
  return "otra";
}

function idYoutube(url: URL): string | null {
  const host = hostDe(url);
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return /^[\w-]{11}$/.test(id) ? id : null;
  }
  const partes = url.pathname.split("/").filter(Boolean);
  if (partes[0] === "shorts" || partes[0] === "embed" || partes[0] === "live") {
    const id = partes[1] ?? "";
    return /^[\w-]{11}$/.test(id) ? id : null;
  }
  const v = url.searchParams.get("v") ?? "";
  return /^[\w-]{11}$/.test(v) ? v : null;
}

function tipoEmbedInstagram(segmento: string): "p" | "reel" | null {
  if (segmento === "p") return "p";
  if (segmento === "reel" || segmento === "reels" || segmento === "tv") return "reel";
  return null;
}

function codigoInstagram(url: URL): { tipo: "p" | "reel"; codigo: string } | null {
  const partes = url.pathname.split("/").filter(Boolean);
  for (let i = 0; i < partes.length - 1; i++) {
    const tipo = tipoEmbedInstagram(partes[i] ?? "");
    if (!tipo) continue;
    const codigo = partes[i + 1] ?? "";
    if (!/^[\w-]+$/.test(codigo)) return null;
    return { tipo, codigo };
  }
  return null;
}

function idTiktok(url: URL): string | null {
  const partes = url.pathname.split("/").filter(Boolean);
  const video = partes.indexOf("video");
  if (video >= 0 && partes[video + 1] && /^\d+$/.test(partes[video + 1]!)) {
    return partes[video + 1]!;
  }
  if (
    (partes[0] === "embed" && partes[1] === "v2") ||
    (partes[0] === "player" && partes[1] === "v1")
  ) {
    const id = partes[2] ?? "";
    return /^\d+$/.test(id) ? id : null;
  }
  return null;
}

/** Link de compartir de TikTok: hay que seguir el redirect para obtener el id. */
export function esLinkCortoTiktok(link: string): boolean {
  const normalizado = normalizarLinkContenido(link);
  if (!normalizado) return false;
  const url = new URL(normalizado);
  const host = hostDe(url);
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") return true;
  if (host !== "tiktok.com" && host !== "m.tiktok.com") return false;
  const partes = url.pathname.split("/").filter(Boolean);
  return partes[0] === "t" && Boolean(partes[1]);
}

/**
 * Si el redirect de un link corto llegó a un video de TikTok, guarda esa URL
 * sin query. Si no se pudo resolver, queda el link original.
 */
export function linkTrasResolverTiktok(original: string, resuelto: string | null): string {
  if (!resuelto) return original;
  const normalizado = normalizarLinkContenido(resuelto);
  if (!normalizado || plataformaDesdeLink(normalizado) !== "tiktok") return original;
  if (!urlEmbedDeContenido(normalizado)) return original;
  const url = new URL(normalizado);
  url.search = "";
  url.hash = "";
  return url.toString();
}

/**
 * URL segura para el iframe. Null si no hay embed oficial extraíble
 * (plataforma desconocida o link corto sin id). Nunca usa el link original
 * como src: las páginas de origen suelen bloquear iframe.
 */
export function urlEmbedDeContenido(link: string): string | null {
  const normalizado = normalizarLinkContenido(link);
  if (!normalizado) return null;
  const url = new URL(normalizado);
  const plataforma = plataformaDesdeLink(normalizado);
  if (plataforma === "youtube") {
    const id = idYoutube(url);
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (plataforma === "instagram") {
    const media = codigoInstagram(url);
    return media
      ? `https://www.instagram.com/${media.tipo}/${media.codigo}/embed`
      : null;
  }
  if (plataforma === "tiktok") {
    const id = idTiktok(url);
    return id ? `https://www.tiktok.com/player/v1/${id}` : null;
  }
  return null;
}

export function normalizarTag(valor: string): string | null {
  const limpio = valor.trim().replace(/\s+/g, " ").toLowerCase();
  if (!limpio || limpio.length > TAG_MAX) return null;
  return limpio;
}

export function normalizarTags(valores: readonly string[]): string[] {
  const vistos = new Set<string>();
  const tags: string[] = [];
  for (const valor of valores) {
    const tag = normalizarTag(valor);
    if (!tag || vistos.has(tag)) continue;
    vistos.add(tag);
    tags.push(tag);
  }
  return tags;
}

export function validarAltaContenido(input: AltaContenidoInput): ResultadoAltaContenido {
  const link = normalizarLinkContenido(input.link);
  if (!link) return { ok: false, error: "Pegá un link web (http o https)." };
  const plataforma = plataformaDesdeLink(link);
  if (!plataforma) return { ok: false, error: "Pegá un link web (http o https)." };
  const titulo = input.titulo.trim();
  if (!titulo) return { ok: false, error: "El título es obligatorio." };
  if (titulo.length > TITULO_MAX) {
    return { ok: false, error: `El título puede tener hasta ${TITULO_MAX} caracteres.` };
  }
  const descripcionLimpia = input.descripcion.trim();
  if (descripcionLimpia.length > DESCRIPCION_MAX) {
    return {
      ok: false,
      error: `La descripción puede tener hasta ${DESCRIPCION_MAX} caracteres.`,
    };
  }
  const tagsPedidos = input.tags.map((t) => t.trim()).filter(Boolean);
  const tags = normalizarTags(input.tags);
  if (tagsPedidos.length > 0 && tags.length === 0) {
    return { ok: false, error: "Revisá los tags: cada uno admite hasta 40 caracteres." };
  }
  for (const pedido of tagsPedidos) {
    if (!normalizarTag(pedido)) {
      return { ok: false, error: "Revisá los tags: cada uno admite hasta 40 caracteres." };
    }
  }
  return {
    ok: true,
    datos: {
      link,
      titulo,
      descripcion: descripcionLimpia || null,
      plataforma,
      tags,
    },
  };
}

/** Tags: tiene que tener todos los pedidos. Subido por: igualdad de usuario. */
export function filtrarContenidos(
  items: readonly ContenidoEnLista[],
  filtro: FiltroContenidos,
): ContenidoEnLista[] {
  const tags = normalizarTags(filtro.tags);
  return items.filter((item) => {
    if (filtro.subidoPorUsuarioId && item.subidoPorUsuarioId !== filtro.subidoPorUsuarioId) {
      return false;
    }
    return tags.every((tag) => item.tags.includes(tag));
  });
}

export function tagsDeLaBase(items: readonly ContenidoEnLista[]): string[] {
  return [...new Set(items.flatMap((item) => item.tags))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
}

export function quienesSubieron(
  items: readonly ContenidoEnLista[],
): { usuarioId: string; nombre: string }[] {
  const vistos = new Map<string, string>();
  for (const item of items) {
    if (!vistos.has(item.subidoPorUsuarioId)) {
      vistos.set(item.subidoPorUsuarioId, item.subidoPorNombre);
    }
  }
  return [...vistos.entries()]
    .map(([usuarioId, nombre]) => ({ usuarioId, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
