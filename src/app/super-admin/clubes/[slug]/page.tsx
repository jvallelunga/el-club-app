import { notFound, redirect } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { FormularioNuevoClubReal } from "@/ui/features/admin/formulario-nuevo-club";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { PestanasDeSeccion } from "@/ui/compartidos/pestanas-de-seccion";
import { DeportesDelClub } from "@/ui/features/deportes/deportes-del-club";
import { actualizarClub, eliminarClub } from "@/datos/comandos/clubes";
import {
  quitarDeporteDelClub,
  sumarDeporteAlClub,
} from "@/datos/comandos/deportes-del-club";
import { actualizarContactoClub } from "@/datos/comandos/sedes";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { cantidadActividadesPorDeporte } from "@/datos/consultas/actividades";
import { cantidadDivisionesPorDeporte } from "@/datos/consultas/divisiones";
import { plantelPorClub } from "@/datos/consultas/historial";
import { participacionesEnPlantelDelClub } from "@/datos/consultas/jugadores";
import { contactoDelClub } from "@/datos/consultas/sedes";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { modoColorClubOLibre } from "@/dominio/estetica-club";
import { deportesParaHabilitar } from "@/dominio/deportes";
import { cantidadJugadoresPorDeporteEnElAnio } from "@/dominio/jugadores";
import {
  PESTANAS_DE_LA_FICHA_DEL_CLUB,
  pestanaPedida,
  pestanasConLink,
} from "@/dominio/pestanas-de-detalle";
import { SeccionContactoClub } from "@/ui/features/sedes/seccion-contacto-club";

export const dynamic = "force-dynamic";

export default async function PaginaEditarClub({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ pestana?: string | string[] }>;
}) {
  const { slug } = await params;
  const pestana = pestanaPedida(PESTANAS_DE_LA_FICHA_DEL_CLUB, (await searchParams).pestana);
  const sesion = await superAdminRequerido(`/super-admin/clubes/${slug}`);
  const paneles = await panelesDeLaSesion(sesion);
  const club = await clubPorSlug(slug);
  if (!club) notFound();

  return (
    <ShellAdmin
      titulo="Editar club"
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/clubes", etiqueta: "Volver a clubes" }}
      paneles={paneles}
      activo="clubes"
    >
      <SeccionDePanel
        pestanas={
          <PestanasDeSeccion
            etiqueta={club.nombre}
            pestanas={pestanasConLink(
              PESTANAS_DE_LA_FICHA_DEL_CLUB,
              `/super-admin/clubes/${club.slug}`,
            )}
            activa={pestana}
          />
        }
        descripcion={
          pestana === "general"
            ? "Podés cambiar el nombre, el escudo, el modo de color, la paleta por modo y el dominio del sitio web. El identificador no se modifica. Si no cargás un escudo nuevo, se mantiene el actual."
            : undefined
        }
      >
        {pestana === "general" ? <General club={club} /> : <Deportes club={club} />}
      </SeccionDePanel>
    </ShellAdmin>
  );
}

type Club = NonNullable<Awaited<ReturnType<typeof clubPorSlug>>>;

async function General({ club }: { club: Club }) {
  const clubId = club.id;
  const contacto = await contactoDelClub(clubId);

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
    <>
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
              Sus Admins dejan de verlo y de administrarlo, y su sitio deja de estar a la vista. Sus
              datos quedan guardados.
            </p>
            <p>Lo podés restaurar desde «Ver eliminados», en Clubes.</p>
          </BotonEliminar>
        }
      />
      <SeccionContactoClub
        contacto={contacto}
        guardar={actualizarContactoClub.bind(null, clubId)}
      />
    </>
  );
}

async function Deportes({ club }: { club: Club }) {
  const [catalogo, elegidos, participaciones, divisionesPorDeporte, actividadesPorDeporte, plantel] =
    await Promise.all([
      listarDeportes(),
      deportesElegidosPorElClub(club.id),
      participacionesEnPlantelDelClub(club.id),
      cantidadDivisionesPorDeporte(club.id),
      cantidadActividadesPorDeporte(club.id),
      plantelPorClub(club.id),
    ]);

  return (
    <DeportesDelClub
      nombreClub={club.nombre}
      slugClub={club.slug}
      deportes={deportesParaHabilitar(catalogo, elegidos)}
      jugadoresPorDeporte={cantidadJugadoresPorDeporteEnElAnio(
        participaciones,
        new Date().getFullYear(),
      )}
      divisionesPorDeporte={divisionesPorDeporte}
      actividadesPorDeporte={actividadesPorDeporte}
      vinculosJugador={participaciones}
      deportesConPlantel={plantel.deporteIds}
      puedeHabilitar
      veTodasLasPersonas
      enPanelSuperAdmin
      sumar={sumarDeporteAlClub.bind(null, club.id)}
      quitar={quitarDeporteDelClub.bind(null, club.id)}
    />
  );
}
