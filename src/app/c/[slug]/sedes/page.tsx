import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { listarSedes } from "@/datos/consultas/sedes";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaSedes({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, efectivos, paneles, secciones, clubShell, simulacion } =
    await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/sedes`,
      permiso: { codigo: "club.ver", seccion: "Sedes e instalaciones" },
    });
  const sedes = await listarSedes(club.id);
  const puedeEditar = tienePermiso(efectivos, "club.editar");

  return (
    <ShellAdmin
      titulo="Sedes"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="sedes"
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
      accion={
        puedeEditar ? (
          <Button asChild className="h-11 rounded-xl px-4">
            <Link href={`/c/${club.slug}/sedes/nueva`}>
              <Plus className="size-4" />
              Nueva sede
            </Link>
          </Button>
        ) : undefined
      }
    >
      <div className="flex w-full flex-col gap-6">
        <div className="flex items-start justify-between gap-3 md:hidden">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Un club puede tener varias sedes. En cada una se cargan la
            dirección, un link de Google Maps y las instalaciones.
          </p>
        </div>
        <div className="hidden md:block">
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            Club
          </p>
          <h2 className="mt-2 font-display text-4xl uppercase tracking-tight">
            Sedes
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Un club puede tener varias sedes. En cada una se cargan la dirección,
            un link de Google Maps (con una vista previa del pin) y las
            instalaciones: canchas, house, pileta, vestuarios y lo que el club
            sume.
          </p>
        </div>

        {sedes.length === 0 ? (
          <div className="flex flex-col items-start gap-4 rounded-md border border-dashed border-border px-5 py-10">
            <MapPin className="size-6 text-muted-foreground" />
            <div className="max-w-md">
              <h2 className="text-base font-medium">Todavía no hay sedes</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Agregá la primera sede del club: un campo de deportes, una sede
                social o el lugar que usen.
              </p>
            </div>
            {puedeEditar ? (
              <Button asChild className="h-11 rounded-xl px-4">
                <Link href={`/c/${club.slug}/sedes/nueva`}>
                  <Plus className="size-4" />
                  Nueva sede
                </Link>
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {sedes.map((sede) => (
              <li key={sede.id}>
                <Link
                  href={`/c/${club.slug}/sedes/${sede.id}`}
                  className="flex h-full flex-col gap-3 rounded-md border border-border bg-card p-5 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-medium tracking-tight">
                        {sede.nombre}
                      </h2>
                      {sede.direccion ? (
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {sede.direccion}
                        </p>
                      ) : null}
                    </div>
                    <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {sede.cantidadInstalaciones === 1
                      ? "1 instalación"
                      : `${sede.cantidadInstalaciones} instalaciones`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ShellAdmin>
  );
}
