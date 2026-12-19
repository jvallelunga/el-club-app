import "server-only";

import type { ContenidoEnLista } from "@/dominio/contenidos";
import { PERMISO_VER_CONTENIDOS } from "@/dominio/contenidos";
import type { Resultado } from "@/dominio/resultado";
import { almacenContenidos } from "../almacen-contenidos";
import { contenidosDelClub } from "../contenidos";
import { supabaseServidor } from "../supabase-servidor";
import { errorSiFaltaPermiso } from "./exigir-permiso";

/** Base de contenidos del club: exige `entrenamientos.ver_contenidos` en algún alcance. */
export async function contenidosDelClubParaUsuario(
  clubId: string,
): Promise<Resultado<{ contenidos: ContenidoEnLista[] }>> {
  const { error } = await errorSiFaltaPermiso({
    clubId,
    codigo: PERMISO_VER_CONTENIDOS,
    enAlgunAlcance: true,
  });
  if (error) return { ok: false, error };
  try {
    const contenidos = await contenidosDelClub(
      clubId,
      almacenContenidos(await supabaseServidor()),
    );
    return { ok: true, contenidos };
  } catch {
    return { ok: false, error: "No se pudieron cargar los contenidos. Probá de nuevo." };
  }
}
