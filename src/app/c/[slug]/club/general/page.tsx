import { PestanasDeSeccion } from "@/ui/compartidos/pestanas-de-seccion";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { FormularioNuevoClubReal } from "@/ui/features/admin/formulario-nuevo-club";
import { actualizarClub } from "@/datos/comandos/clubes";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { modoColorClubOLibre } from "@/dominio/estetica-club";
import { puedeEditarRutasDelClub } from "@/dominio/permisos";
import { pestanasDelClub } from "@/dominio/secciones-del-club";
import { FormularioContactoClub } from "@/ui/features/sedes/formulario-contacto-club";
import { actualizarContactoClub } from "@/datos/comandos/sedes";
import { contactoDelClub } from "@/datos/consultas/sedes";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaDatosDelClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const {
    club,
    sesion,
    efectivos,
    administraRoles,
    paneles,
    secciones,
    clubShell,
    simulacion,
    subtitulo,
  } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club/general`,
    permiso: { codigos: ["club.ver", "club.editar"], seccion: "Datos del club" },
  });

  const clubId = club.id;
  const contacto = await contactoDelClub(clubId);
  const editaRutas = puedeEditarRutasDelClub(sesion);
  const destino = `/c/${club.slug}/club/general`;

  async function guardar(formData: FormData) {
    "use server";
    return actualizarClub(clubId, formData);
  }

  async function guardarContacto(formData: FormData) {
    "use server";
    return actualizarContactoClub(clubId, formData);
  }

  return (
    <ShellAdmin
      titulo="Club"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="club"
      barraSuperior={
        simulacion ? (
          <BarraSimulacion
            datos={simulacion}
            acciones={{
              simularPersona: simularPersonaDelClub,
              simularRoles: simularCombinacionDeRoles,
              salir: salirDeSimulacionDelClub,
            }}
          />
        ) : null
      }
    >
      <SeccionDePanel
        pestanas={
          <PestanasDeSeccion
            etiqueta="Club"
            pestanas={pestanasDelClub(club.slug, efectivos, administraRoles)}
            activa="general"
          />
        }
        descripcion={
          editaRutas
            ? "El Admin elige si las personas pueden usar claro, oscuro o sistema, o fija un modo. También puede cargar colores distintos por modo y el dominio del sitio web. El identificador no se modifica."
            : "Podés cambiar el nombre, el escudo, el modo de color y la paleta de tu club. El identificador y el dominio no se modifican acá: solo el Super Admin puede cambiarlos."
        }
      >
        <FormularioNuevoClubReal
          modo="editar"
          crear={guardar}
          puedeEditarRutas={editaRutas}
          despuesDeGuardar={destino}
          cancelarHref={`/c/${club.slug}`}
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
        />

        <section
          id="contacto"
          className="flex flex-col gap-4 border-t border-border pt-6 scroll-mt-28"
        >
          <div className="max-w-2xl">
            <h2 className="text-lg font-medium tracking-tight">
              Contacto y redes
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Todos los campos son opcionales. Los puede editar un Admin del
              club o un Super Admin. Las redes se eligen de una lista (y se
              puede agregar otra) y se reordenan.
            </p>
          </div>
          <FormularioContactoClub
            inicial={{
              telefono: contacto.telefono,
              email: contacto.email,
              direccion: contacto.direccion,
              web: contacto.web,
              redes: contacto.redes.map((red) => ({
                id: red.id,
                red: red.red,
                etiqueta: red.etiqueta ?? undefined,
                valor: red.valor,
              })),
            }}
            guardar={guardarContacto}
          />
        </section>
      </SeccionDePanel>
    </ShellAdmin>
  );
}
