import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioNuevoClubReal } from "@/ui/features/admin/formulario-nuevo-club";
import { actualizarClub } from "@/datos/comandos/clubes";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { modoColorClubOLibre } from "@/dominio/estetica-club";
import { puedeEditarRutasDelClub } from "@/dominio/permisos";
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
  const { club, sesion, paneles, secciones, clubShell, simulacion} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club`,
    permiso: { codigo: "club.ver", seccion: "Datos del club" },
  });

  const clubId = club.id;
  const contacto = await contactoDelClub(clubId);
  const editaRutas = puedeEditarRutasDelClub(sesion);
  const destino = `/c/${club.slug}/club`;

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
      titulo="Club y estética"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="club"
      salirEnMobile={false}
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
      <div className="flex w-full flex-col gap-6">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            Estética
          </p>
          <h2 className="mt-2 font-display text-4xl uppercase tracking-tight">
            Club y estética
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {editaRutas ? (
              <>
                El Admin elige si las personas pueden usar claro, oscuro o
                sistema, o fija un modo. También puede cargar colores distintos
                por modo y el dominio del sitio web. El identificador no se
                modifica.
              </>
            ) : (
              <>
                Podés cambiar el nombre, el escudo, el modo de color y la paleta
                de tu club. El identificador y el dominio no se modifican acá:
                solo el Super Admin puede cambiarlos.
              </>
            )}
          </p>
        </div>
        <FormularioNuevoClubReal
          modo="editar"
          crear={guardar}
          puedeEditarRutas={editaRutas}
          despuesDeGuardar={destino}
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
          className="flex flex-col gap-4 border-t border-border pt-8 scroll-mt-28"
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
      </div>
    </ShellAdmin>
  );
}
