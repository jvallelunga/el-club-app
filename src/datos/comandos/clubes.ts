"use server";

import { revalidatePath } from "next/cache";
import {
  contactoParaGuardar,
  redesDesdeTexto,
  validarContacto,
  type ContactoInput,
} from "@/dominio/contacto";
import { emailValido, normalizarEmail } from "@/dominio/email";
import {
  BUCKET_ESCUDOS,
  coloresParaGuardar,
  primerError,
  rutaEscudo,
  rutaEscudoObsoleta,
  validarArchivoEscudo,
  validarDatosNuevoClub,
} from "@/dominio/nuevo-club";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  errorAlQuitarAdmin,
  errorSiNoPuedeEliminarClub,
  MENSAJE_NO_QUITARSE,
  puedeEditarRutasDelClub,
} from "@/dominio/permisos";
import { errorSiFaltaPermiso } from "@/datos/consultas/exigir-permiso";
import { cargarSesion } from "../consultas/sesion";
import { enviarMagicLinkIngreso } from "../enviar-link-ingreso";
import { origenDePeticion } from "../origen-peticion";
import { supabaseServidor } from "../supabase-servidor";

export type ResultadoCrearClub =
  | { ok: true; slug: string }
  | { ok: false; error: string };

function textoForm(formData: FormData, clave: string): string {
  const valor = formData.get(clave);
  return typeof valor === "string" ? valor : "";
}

export async function crearClub(formData: FormData): Promise<ResultadoCrearClub> {
  const nombre = textoForm(formData, "nombre");
  const slug = textoForm(formData, "slug");
  const colorPrincipal = textoForm(formData, "colorPrincipal");
  const color2 = textoForm(formData, "color2");
  const mismosColores = textoForm(formData, "mismosColores") !== "0";
  const colorPrincipalOscuro = textoForm(formData, "colorPrincipalOscuro");
  const color2Oscuro = textoForm(formData, "color2Oscuro");
  const modoColor = textoForm(formData, "modoColor") || "libre";
  const dominioBase = textoForm(formData, "dominioBase");
  const escudoCrudo = formData.get("escudo");
  const escudo =
    escudoCrudo instanceof File && escudoCrudo.size > 0 ? escudoCrudo : null;

  const sesion = await cargarSesion();
  if (!sesion?.esSuperAdmin) {
    return { ok: false, error: "Solo el Super Admin puede crear un club." };
  }

  const errores = validarDatosNuevoClub({
    nombre,
    slug,
    slugManual: true,
    marca: colorPrincipal,
    secundario: color2,
    dominioBase,
    modoColor,
    mismosColores,
    marcaOscuro: colorPrincipalOscuro,
    secundarioOscuro: color2Oscuro,
  });
  const mensaje = primerError(errores);
  if (mensaje) {
    return { ok: false, error: mensaje };
  }

  if (escudo) {
    const errorEscudo = validarArchivoEscudo(escudo.type, escudo.size);
    if (errorEscudo) {
      return { ok: false, error: errorEscudo };
    }
  }

  const colores = coloresParaGuardar(colorPrincipal, color2, {
    mismosColores,
    marcaOscuro: colorPrincipalOscuro,
    secundarioOscuro: color2Oscuro,
    modoColor,
  });
  const dominio = dominioBase.trim() ? dominioBase.trim().toLowerCase() : null;
  const slugLimpio = slug.trim();
  const supabase = await supabaseServidor();

  const { data: slugExistente } = await supabase
    .from("club")
    .select("id")
    .eq("slug", slugLimpio)
    .maybeSingle();
  if (slugExistente) {
    return {
      ok: false,
      error: "Ya hay un club con ese identificador. Probá uno distinto.",
    };
  }

  if (dominio) {
    const { data: dominioExistente } = await supabase
      .from("club")
      .select("id")
      .eq("dominio_base", dominio)
      .maybeSingle();
    if (dominioExistente) {
      return {
        ok: false,
        error: "Ya hay un club con ese dominio. Probá uno distinto.",
      };
    }
  }

  const id = crypto.randomUUID();
  let escudoRuta: string | null = null;

  if (escudo) {
    escudoRuta = rutaEscudo(id, escudo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_ESCUDOS)
      .upload(escudoRuta, escudo, {
        contentType: escudo.type,
        upsert: false,
      });
    if (errorSubida) {
      return { ok: false, error: "No se pudo subir el escudo. Probá de nuevo." };
    }
  }

  const { error } = await supabase.from("club").insert({
    id,
    nombre: nombre.trim(),
    slug: slugLimpio,
    dominio_base: dominio,
    escudo_ruta: escudoRuta,
    color_principal: colores.colorPrincipal,
    color_2: colores.color2,
    color_principal_oscuro: colores.colorPrincipalOscuro,
    color_2_oscuro: colores.color2Oscuro,
    modo_color: colores.modoColor,
  });

  if (error) {
    if (escudoRuta) {
      await supabase.storage.from(BUCKET_ESCUDOS).remove([escudoRuta]);
    }
    if (error.code === "23505") {
      const detalle = `${error.message} ${error.details ?? ""}`.toLowerCase();
      if (detalle.includes("dominio_base")) {
        return {
          ok: false,
          error: "Ya hay un club con ese dominio. Probá uno distinto.",
        };
      }
      return {
        ok: false,
        error: "Ya hay un club con ese identificador. Probá uno distinto.",
      };
    }
    return { ok: false, error: "No se pudo crear el club. Probá de nuevo." };
  }

  const deporteIds = formData
    .getAll("deporteId")
    .filter((valor): valor is string => typeof valor === "string" && valor.length > 0);
  if (deporteIds.length > 0) {
    const { error: errorDeportes } = await supabase.from("club_deporte").insert(
      deporteIds.map((deporteId) => ({ club_id: id, deporte_id: deporteId })),
    );
    if (errorDeportes) {
      return {
        ok: false,
        error: "El club se creó, pero no se pudieron habilitar los deportes. Entrá al club y habilitalos.",
      };
    }
  }

  revalidatePath("/super-admin/clubes");
  return { ok: true, slug: slugLimpio };
}

/** El contacto que manda el formulario del club, ya validado; null si no lo manda. */
function contactoDelFormulario(
  formData: FormData,
): { ok: true; contacto: ContactoInput | null } | { ok: false; error: string } {
  if (!formData.has("redes")) return { ok: true, contacto: null };
  const redes = redesDesdeTexto(textoForm(formData, "redes"));
  if (redes === null) {
    return { ok: false, error: "No se pudieron leer las redes. Recargá la página y probá de nuevo." };
  }
  const contacto = {
    telefono: textoForm(formData, "telefono"),
    email: textoForm(formData, "email"),
    direccion: textoForm(formData, "direccion"),
    web: textoForm(formData, "web"),
    redes,
  };
  const errores = validarContacto(contacto);
  const mensaje = errores.email ?? errores.web ?? errores.redes;
  return mensaje ? { ok: false, error: mensaje } : { ok: true, contacto };
}

/** Los datos del club, su estética y, si vienen, el contacto y las redes. */
export async function actualizarClub(
  clubId: string,
  formData: FormData,
): Promise<ResultadoCrearClub> {
  const nombre = textoForm(formData, "nombre");
  const colorPrincipal = textoForm(formData, "colorPrincipal");
  const color2 = textoForm(formData, "color2");
  const mismosColores = textoForm(formData, "mismosColores") !== "0";
  const colorPrincipalOscuro = textoForm(formData, "colorPrincipalOscuro");
  const color2Oscuro = textoForm(formData, "color2Oscuro");
  const modoColor = textoForm(formData, "modoColor") || "libre";
  const dominioBase = textoForm(formData, "dominioBase");
  const escudoCrudo = formData.get("escudo");
  const escudo =
    escudoCrudo instanceof File && escudoCrudo.size > 0 ? escudoCrudo : null;

  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "club.editar",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const supabase = await supabaseServidor();
  const { data: club, error: errorClub } = await supabase
    .from("club")
    .select("id, slug, escudo_ruta, dominio_base")
    .eq("id", clubId)
    .maybeSingle();
  if (errorClub || !club) {
    return { ok: false, error: "No encontramos ese club." };
  }

  const editaRutas = puedeEditarRutasDelClub(sesion);
  const dominioParaValidar = editaRutas ? dominioBase : (club.dominio_base ?? "");

  const errores = validarDatosNuevoClub({
    nombre,
    slug: club.slug,
    slugManual: true,
    marca: colorPrincipal,
    secundario: color2,
    dominioBase: dominioParaValidar,
    modoColor,
    mismosColores,
    marcaOscuro: colorPrincipalOscuro,
    secundarioOscuro: color2Oscuro,
  });
  const mensaje = primerError(errores);
  if (mensaje) {
    return { ok: false, error: mensaje };
  }

  const leido = contactoDelFormulario(formData);
  if (!leido.ok) return leido;

  if (escudo) {
    const errorEscudo = validarArchivoEscudo(escudo.type, escudo.size);
    if (errorEscudo) {
      return { ok: false, error: errorEscudo };
    }
  }

  const colores = coloresParaGuardar(colorPrincipal, color2, {
    mismosColores,
    marcaOscuro: colorPrincipalOscuro,
    secundarioOscuro: color2Oscuro,
    modoColor,
  });
  const dominio = editaRutas
    ? (dominioBase.trim() ? dominioBase.trim().toLowerCase() : null)
    : club.dominio_base;

  if (editaRutas && dominio) {
    const { data: dominioExistente } = await supabase
      .from("club")
      .select("id")
      .eq("dominio_base", dominio)
      .neq("id", clubId)
      .maybeSingle();
    if (dominioExistente) {
      return {
        ok: false,
        error: "Ya hay un club con ese dominio. Probá uno distinto.",
      };
    }
  }

  const quitarEscudo = !escudo && textoForm(formData, "quitarEscudo") === "si";
  let escudoRuta = quitarEscudo ? null : club.escudo_ruta;
  let rutaSubida: string | null = null;

  if (escudo) {
    const rutaNueva = rutaEscudo(club.id, escudo.type);
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_ESCUDOS)
      .upload(rutaNueva, escudo, {
        contentType: escudo.type,
        upsert: true,
      });
    if (errorSubida) {
      return { ok: false, error: "No se pudo subir el escudo. Probá de nuevo." };
    }
    rutaSubida = rutaNueva;
    escudoRuta = rutaNueva;
  }

  const { error } = await supabase
    .from("club")
    .update(
      editaRutas
        ? {
            nombre: nombre.trim(),
            dominio_base: dominio,
            escudo_ruta: escudoRuta,
            color_principal: colores.colorPrincipal,
            color_2: colores.color2,
            color_principal_oscuro: colores.colorPrincipalOscuro,
            color_2_oscuro: colores.color2Oscuro,
            modo_color: colores.modoColor,
          }
        : {
            nombre: nombre.trim(),
            escudo_ruta: escudoRuta,
            color_principal: colores.colorPrincipal,
            color_2: colores.color2,
            color_principal_oscuro: colores.colorPrincipalOscuro,
            color_2_oscuro: colores.color2Oscuro,
            modo_color: colores.modoColor,
          },
    )
    .eq("id", clubId);

  if (error) {
    if (rutaSubida && rutaSubida !== club.escudo_ruta) {
      await supabase.storage.from(BUCKET_ESCUDOS).remove([rutaSubida]);
    }
    if (error.code === "23505") {
      return {
        ok: false,
        error: "Ya hay un club con ese dominio. Probá uno distinto.",
      };
    }
    return { ok: false, error: "No se pudo guardar el club. Probá de nuevo." };
  }

  const rutaVieja = rutaSubida
    ? rutaEscudoObsoleta(club.escudo_ruta, rutaSubida)
    : quitarEscudo
      ? club.escudo_ruta
      : null;
  if (rutaVieja) {
    await supabase.storage.from(BUCKET_ESCUDOS).remove([rutaVieja]);
  }

  let errorContacto: unknown = null;
  if (leido.contacto) {
    const contacto = contactoParaGuardar(leido.contacto);
    // Una sola transacción: si algo falla, no se pierden las redes anteriores.
    const resultado = await supabase.rpc("guardar_contacto_club", {
      p_club_id: clubId,
      p_telefono: contacto.telefono,
      p_email: contacto.email,
      p_direccion: contacto.direccion,
      p_web: contacto.web,
      p_redes: contacto.redes,
    });
    errorContacto = resultado.error;
  }

  revalidatePath("/super-admin/clubes");
  revalidatePath(`/super-admin/clubes/${club.slug}`);
  revalidatePath(`/c/${club.slug}`);
  revalidatePath(`/c/${club.slug}/club/general`);
  revalidatePath(`/c/${club.slug}/club/accesos`);
  if (errorContacto) {
    return {
      ok: false,
      error: "Los datos del club se guardaron, pero el contacto y las redes no. Probá de nuevo.",
    };
  }
  return { ok: true, slug: club.slug };
}

export type ResultadoInvitar =
  | {
      ok: true;
      aceptadaDeInmediato: boolean;
      linkEnviado: boolean;
      errorLink?: string;
    }
  | { ok: false; error: string };

async function enviarLinkInvitacion(
  email: string,
  slug: string,
): Promise<{ linkEnviado: boolean; errorLink?: string }> {
  const origen = await origenDePeticion();
  if (!origen) {
    return {
      linkEnviado: false,
      errorLink: "No se pudo enviar el link. Probá de nuevo con «Reenviar link».",
    };
  }
  const envio = await enviarMagicLinkIngreso(email, {
    origen,
    siguiente: `/c/${slug}`,
  });
  if (!envio.ok) {
    return { linkEnviado: false, errorLink: envio.error };
  }
  return { linkEnviado: true };
}

export async function invitarAdminClub(
  clubId: string,
  emailCrudo: string,
): Promise<ResultadoInvitar> {
  const email = normalizarEmail(emailCrudo);
  if (!emailValido(email)) {
    return { ok: false, error: "Ese email no se ve válido." };
  }

  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.habilitar_acceso",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const supabase = await supabaseServidor();

  const { data: club } = await supabase
    .from("club")
    .select("id, slug")
    .eq("id", clubId)
    .maybeSingle();
  if (!club) {
    return { ok: false, error: "No encontramos ese club." };
  }

  const { data: yaMiembro } = await supabase
    .from("club_miembro")
    .select("id, usuario:usuario_id (email)")
    .eq("club_id", clubId);

  if (
    (yaMiembro ?? []).some((fila) => {
      const usuario = fila.usuario;
      return usuario && !Array.isArray(usuario) && usuario.email === email;
    })
  ) {
    return { ok: false, error: "Ese email ya es Admin de este club." };
  }

  const { data, error } = await supabase
    .from("club_invitacion")
    .insert({ club_id: clubId, email, rol: "admin" })
    .select("id, aceptada_en")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: "Ese email ya tiene una invitación pendiente.",
      };
    }
    return { ok: false, error: "No se pudo agregar. Probá de nuevo." };
  }

  revalidatePath(`/c/${club.slug}/club/accesos`);
  revalidatePath(`/c/${club.slug}`);

  const envio = await enviarLinkInvitacion(email, club.slug);
  return {
    ok: true,
    aceptadaDeInmediato: Boolean(data?.aceptada_en),
    ...envio,
  };
}

export async function reenviarLinkInvitacionClub(
  clubId: string,
  invitacionId: string,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.habilitar_acceso",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const supabase = await supabaseServidor();
  const { data: club } = await supabase
    .from("club")
    .select("id, slug")
    .eq("id", clubId)
    .maybeSingle();
  if (!club) {
    return { ok: false, error: "No encontramos ese club." };
  }

  const { data: invitacion } = await supabase
    .from("club_invitacion")
    .select("id, email")
    .eq("id", invitacionId)
    .eq("club_id", clubId)
    .is("aceptada_en", null)
    .maybeSingle();
  if (!invitacion) {
    return { ok: false, error: "No encontramos esa invitación pendiente." };
  }

  const envio = await enviarLinkInvitacion(invitacion.email, club.slug);
  if (!envio.linkEnviado) {
    return {
      ok: false,
      error: envio.errorLink ?? "No se pudo enviar el link. Probá de nuevo con «Reenviar link».",
    };
  }
  return { ok: true };
}

export async function quitarAdminClub(
  clubId: string,
  usuarioId: string,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.habilitar_acceso",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const supabase = await supabaseServidor();
  const { data: club } = await supabase
    .from("club")
    .select("id, slug")
    .eq("id", clubId)
    .maybeSingle();
  if (!club) {
    return { ok: false, error: "No encontramos ese club." };
  }

  const noSePuede = errorAlQuitarAdmin({
    actorUsuarioId: sesion.usuarioId,
    objetivoUsuarioId: usuarioId,
    esSuperAdmin: sesion.esSuperAdmin,
  });
  if (noSePuede) {
    return { ok: false, error: noSePuede };
  }

  const { data: borrados, error } = await supabase
    .from("club_miembro")
    .delete()
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .select("id");

  if (error) {
    if (error.code === "P0001") {
      // La base tampoco deja que un Admin se quite a sí mismo.
      return { ok: false, error: MENSAJE_NO_QUITARSE };
    }
    return { ok: false, error: "No se pudo quitar. Probá de nuevo." };
  }
  if (!borrados || borrados.length === 0) {
    return { ok: false, error: "Esa persona ya no es Admin de este club." };
  }

  revalidatePath(`/c/${club.slug}/club/accesos`);
  revalidatePath(`/c/${club.slug}`);
  return { ok: true };
}

export async function cancelarInvitacionClub(
  clubId: string,
  invitacionId: string,
): Promise<ResultadoSimple> {
  const sesion = await cargarSesion();
  if (!sesion) {
    return { ok: false, error: "Tenés que ingresar de nuevo." };
  }
  const { error: permiso } = await errorSiFaltaPermiso({
    clubId,
    codigo: "roles.habilitar_acceso",
  });
  if (permiso) {
    return { ok: false, error: permiso };
  }

  const supabase = await supabaseServidor();
  const { data: club } = await supabase
    .from("club")
    .select("id, slug")
    .eq("id", clubId)
    .maybeSingle();
  if (!club) {
    return { ok: false, error: "No encontramos ese club." };
  }

  const { data: borradas, error } = await supabase
    .from("club_invitacion")
    .delete()
    .eq("id", invitacionId)
    .eq("club_id", clubId)
    .is("aceptada_en", null)
    .select("id");

  if (error) {
    return { ok: false, error: "No se pudo cancelar. Probá de nuevo." };
  }
  if (!borradas || borradas.length === 0) {
    return { ok: false, error: "No encontramos esa invitación pendiente." };
  }

  revalidatePath(`/c/${club.slug}/club/accesos`);
  return { ok: true };
}

/** Soft delete: el club queda, marcado como eliminado. Solo el Super Admin. */
export async function eliminarClub(clubId: string): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeEliminarClub(await cargarSesion());
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club")
    .update({ borrado_en: new Date().toISOString() })
    .eq("id", clubId)
    .is("borrado_en", null)
    .select("slug");
  if (error) return { ok: false, error: "No se pudo eliminar el club. Probá de nuevo." };
  if (!data?.length) return { ok: false, error: "Ese club ya estaba eliminado." };

  revalidarClub(data[0].slug);
  return { ok: true };
}

/** Deshace la eliminación: el club vuelve a estar activo. Solo el Super Admin. */
export async function restaurarClub(clubId: string): Promise<ResultadoSimple> {
  const permiso = errorSiNoPuedeEliminarClub(await cargarSesion());
  if (permiso) return { ok: false, error: permiso };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club")
    .update({ borrado_en: null })
    .eq("id", clubId)
    .not("borrado_en", "is", null)
    .select("slug");
  if (error) return { ok: false, error: "No se pudo restaurar el club. Probá de nuevo." };
  if (!data?.length) return { ok: false, error: "Ese club ya estaba activo." };

  revalidarClub(data[0].slug);
  return { ok: true };
}

function revalidarClub(slug: string) {
  revalidatePath("/super-admin/clubes");
  revalidatePath(`/c/${slug}`, "layout");
}
