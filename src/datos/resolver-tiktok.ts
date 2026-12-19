import "server-only";

import {
  esLinkCortoTiktok,
  linkTrasResolverTiktok,
} from "@/dominio/contenidos";

const TOPE_MS = 4000;
const MAX_SALTOS = 5;

function esHostTiktok(url: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    return (
      host === "tiktok.com" ||
      host === "m.tiktok.com" ||
      host === "vm.tiktok.com" ||
      host === "vt.tiktok.com"
    );
  } catch {
    return false;
  }
}

/**
 * Sigue el redirect de un link corto de TikTok. No lee el cuerpo ni baja el
 * video. Si falla, devuelve el link original.
 */
export async function resolverLinkCortoTiktok(link: string): Promise<string> {
  if (!esLinkCortoTiktok(link)) return link;
  try {
    let actual = link;
    for (let salto = 0; salto < MAX_SALTOS; salto++) {
      const respuesta = await fetch(actual, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(TOPE_MS),
        headers: { "User-Agent": "el-club-app (base de contenidos)" },
      });
      await respuesta.body?.cancel();
      const destino = respuesta.headers.get("location");
      if (!destino || respuesta.status < 300 || respuesta.status >= 400) {
        return linkTrasResolverTiktok(link, actual === link ? respuesta.url : actual);
      }
      const siguiente = new URL(destino, actual).toString();
      if (!esHostTiktok(siguiente)) return link;
      actual = siguiente;
      const canonico = linkTrasResolverTiktok(link, actual);
      if (canonico !== link) return canonico;
    }
    return linkTrasResolverTiktok(link, actual);
  } catch {
    return link;
  }
}
