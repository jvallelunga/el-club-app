import { notFound, redirect } from "next/navigation";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioNuevoClubReal } from "@/ui/features/admin/formulario-nuevo-club";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { DeportesDelClub } from "@/ui/features/deportes/deportes-del-club";
import { actualizarClub, eliminarClub } from "@/datos/comandos/clubes";
import {
  quitarDeporteDelClub,
  sumarDeporteAlClub,
} from "@/datos/comandos/deportes-del-club";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { cantidadActividadesPorDeporte } from "@/datos/consultas/actividades";
import { cantidadDivisionesPorDeporte } from "@/datos/consultas/divisiones";
import { plantelPorClub } from "@/datos/consultas/historial";
import { participacionesEnPlantelDelClub } from "@/datos/consultas/jugadores";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { modoColorClubOLibre } from "@/dominio/estetica-club";
import { deportesParaHabilitar } from "@/dominio/deportes";
import { cantidadJugadoresPorDeporteEnElAnio } from "@/dominio/jugadores";

export const dynamic = "force-dynamic";

export default async function PaginaEditarClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sesion = await superAdminRequerido(`/super-admin/clubes/${slug}`);
  const paneles = await panelesDeLaSesion(sesion);
  const club = await clubPorSlug(slug);
  if (!club) notFound();

  const clubId = club.id;
  const anioEnCurso = new Date().getFullYear();
  const [catalogo, elegidos, participaciones, divisionesPorDeporte, actividadesPorDeporte, plantel] =
    await Promise.all([
      listarDeportes(),
      deportesElegidosPorElClub(club.id),
      participacionesEnPlantelDelClub(club.id),
      cantidadDivisionesPorDeporte(club.id),
      cantidadActividadesPorDeporte(club.id),
      plantelPorClub(club.id),
    ]);

  async function guardar(formData: FormData) {
    "use server";
    return actualizarClub(clubId, formData);
  }

  async function eliminar() {
    "use server";
    const resultado = await eliminarClub(clubId);
    if (!resultado.ok) return resultado;
    redirect("/super-admin/clubes");
  }

  return (
    <ShellAdmin
      titulo="Editar club"
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/clubes", etiqueta: "Volver a clubes" }}
      paneles={paneles}
      activo="clubes"
    >
      <div className="flex w-full flex-col gap-6">
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Podés cambiar el nombre, el escudo, el modo de color, la paleta por
          modo y el dominio del sitio web. El identificador no se modifica. Si
          no cargás un escudo nuevo, se mantiene el actual.
        </p>
        <FormularioNuevoClubReal
          modo="editar"
          crear={guardar}
          cancelarHref="/super-admin/clubes"
          inicial={{
            nombre: club.nombre,
            slug: club.slug,
            escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
            colorPrincipal: club.color_principal,
            color2: club.color_2,
            colorPrincipalOscuro: club.color_principal_oscuro,
            color2Oscuro: club.color_2_oscuro,
            modoColor: modoColorClubOLibre(club.modo_color),
            dominioBase: club.dominio_base,
          }}
          despuesDeGuardar="/super-admin/clubes"
          accionEliminar={
            <BotonEliminar
              etiqueta="Eliminar club"
              titulo={`¿Eliminar ${club.nombre}?`}
              eliminar={eliminar}
            >
              <p>
                Sus Admins dejan de verlo y de administrarlo, y su sitio deja de estar a la vista.
                Sus datos quedan guardados.
              </p>
              <p>Lo podés restaurar desde «Ver eliminados», en Clubes.</p>
            </BotonEliminar>
          }
          deportesDelClub={
            <section className="flex flex-col gap-2">
              <h2 className="text-sm font-medium">Deportes habilitados</h2>
              <DeportesDelClub
                nombreClub={club.nombre}
                slugClub={club.slug}
                deportes={deportesParaHabilitar(catalogo, elegidos)}
                jugadoresPorDeporte={cantidadJugadoresPorDeporteEnElAnio(
                  participaciones,
                  anioEnCurso,
                )}
                divisionesPorDeporte={divisionesPorDeporte}
                actividadesPorDeporte={actividadesPorDeporte}
                vinculosJugador={participaciones}
                deportesConPlantel={plantel.deporteIds}
                puedeHabilitar
                enPanelSuperAdmin
                sumar={sumarDeporteAlClub.bind(null, club.id)}
                quitar={quitarDeporteDelClub.bind(null, club.id)}
              />
            </section>
          }
        />
      </div>
    </ShellAdmin>
  );
}
