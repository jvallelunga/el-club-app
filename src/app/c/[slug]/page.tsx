import Link from "next/link";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { Etiqueta, Titular } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { predioDeLaUnicaSede } from "@/datos/consultas/predio";
import { BloquePredio } from "@/ui/features/predio/bloque-predio";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, sesion, efectivos, paneles, secciones, clubShell, simulacion } =
    await cargarPanelClub({ slug, siguiente: `/c/${slug}` });

  const predioDeLaSede = tienePermiso(efectivos, "club.ver")
    ? await predioDeLaUnicaSede(club.id)
    : null;

  const hostAdmin = club.dominio_base
    ? `admin.${club.dominio_base}`
    : null;

  return (
    <ShellAdmin
      titulo={club.nombre}
      subtitulo="Inicio"
      tituloMobile={club.nombre}
      subtituloMobile="Inicio"
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="inicio"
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
        <div className="flex items-center gap-3">
          <EscudoClub club={clubShell} tamano="lg" />
          <div className="min-w-0">
            <Etiqueta>
              {sesion.esSuperAdmin ? "Entraste como Super Admin" : "Panel del club"}
            </Etiqueta>
            <Titular className="mt-2 truncate text-4xl md:text-5xl">
              {club.nombre}
            </Titular>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Este es el inicio del panel del club. Acá van a vivir las herramientas
          del día a día.
        </p>

        {hostAdmin ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Cuando el dominio esté configurado, el admin también va a estar en{" "}
            <span className="font-medium text-foreground">{hostAdmin}</span>.
            Por ahora se entra por esta URL.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            El acceso de este club, hasta que tenga un dominio propio, es{" "}
            <span className="font-medium text-foreground">
              /c/{club.slug}
            </span>
            . El dominio raíz del club queda para el sitio web; la app usa
            subdominios (admin, vivo).
          </p>
        )}

        <p className="flex flex-col gap-2 text-sm sm:flex-row sm:gap-4">
          {tienePermiso(efectivos, "club.ver") ? (
            <Link
              href={`/c/${club.slug}/club`}
              className="underline-offset-4 hover:underline"
            >
              Datos del club
            </Link>
          ) : null}
          {tienePermiso(efectivos, "roles.ver") ? (
            <Link
              href={`/c/${club.slug}/admins`}
              className="underline-offset-4 hover:underline"
            >
              Administrar Admins
            </Link>
          ) : null}
        </p>

        {predioDeLaSede ? (
          <BloquePredio
            predio={predioDeLaSede.predio}
            sedeNombre={predioDeLaSede.sede.nombre}
            hrefSede={`/c/${club.slug}/sedes/${predioDeLaSede.sede.id}`}
            className="border-t border-border pt-6"
          />
        ) : null}
      </div>
    </ShellAdmin>
  );
}
