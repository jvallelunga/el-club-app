import Link from "next/link";
import { notFound } from "next/navigation";
import { LandPlot, Plus } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioSede } from "@/ui/features/sedes/formulario-sede";
import {
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { BloquePredio } from "@/ui/features/predio/bloque-predio";
import { SeccionPredio } from "@/ui/features/predio/seccion-predio";
import { actualizarSede } from "@/datos/comandos/sedes";
import { guardarPredio } from "@/datos/comandos/predio";
import { elementosPersonalizadosDelClub } from "@/datos/consultas/elementos-personalizados";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { predioEnVisorDeSede, predioParaEditor } from "@/datos/consultas/predio";
import { sedePorId } from "@/datos/consultas/sedes";
import { tiposPorInstalacion, type DatosPredio } from "@/dominio/predio";
import { predioParaVisor } from "@/dominio/predio-3d";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaSede({
  params,
}: {
  params: Promise<{ slug: string; sedeId: string }>;
}) {
  const { slug, sedeId } = await params;
  const { club, sesion, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club/sedes/${sedeId}`,
    permiso: { codigos: ["club.ver", "club.editar"], seccion: "Sedes e instalaciones" },
  });
  const sede = await sedePorId(club.id, sedeId);
  if (!sede) notFound();

  const clubId = club.id;
  const slugClub = club.slug;

  async function guardar(formData: FormData) {
    "use server";
    return actualizarSede(clubId, sedeId, formData);
  }

  async function guardarElPredio(datos: DatosPredio) {
    "use server";
    return guardarPredio(clubId, sedeId, datos);
  }

  // El Super Admin edita el predio y además lo ve como los Admins; los
  // Admins solo ven el visor 3D, si el predio está armado.
  const instalaciones = sede.instalaciones.map(({ id, nombre, tipo }) => ({ id, nombre, tipo }));
  const predio = sesion.esSuperAdmin
    ? await predioParaEditor({
        sedeId,
        tiposDeLaSede: tiposPorInstalacion(instalaciones),
        mapsUrlSede: sede.maps_url,
        direccionClub: club.direccion,
      })
    : null;
  const elementos = predio ? await elementosPersonalizadosDelClub(clubId) : [];
  const visor = predio
    ? predioParaVisor(predio.guardado, instalaciones, elementos)
    : await predioEnVisorDeSede(clubId, { id: sedeId, instalaciones });

  const agregarInstalacion = (
    <Button asChild>
      <Link href={`/c/${club.slug}/club/sedes/${sede.id}/instalaciones/nueva`}>
        <Plus className="size-4" />
        Agregar instalación
      </Link>
    </Button>
  );

  return (
    <ShellAdmin
      titulo={sede.nombre}
      subtitulo={subtitulo}
      atras={{
        href: `/c/${club.slug}/club/sedes`,
        etiqueta: "Volver a sedes",
      }}
      camino={[{ etiqueta: "Sedes", href: `/c/${club.slug}/club/sedes` }]}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="club"
      accion={agregarInstalacion}
      accionEnSeccion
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
      <SeccionDePanel>
        <FormularioSede
          inicial={{
            nombre: sede.nombre,
            direccion: sede.direccion ?? "",
            mapsUrl: sede.maps_url ?? "",
          }}
          destino={`/c/${slugClub}/club/sedes/${sedeId}`}
          cancelarHref={`/c/${slugClub}/club/sedes`}
          guardar={guardar}
        />

        <section className="flex flex-col gap-4 border-t border-border pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl uppercase tracking-tight">
                Instalaciones
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Canchas, house, pileta, vestuarios y más. Cada una tiene un
                tipo, un nombre (por ejemplo «Cancha 1») y notas opcionales.
              </p>
            </div>
            <div className="lg:hidden">{agregarInstalacion}</div>
          </div>

          {sede.instalaciones.length === 0 ? (
            <VacioDeLista>Esta sede todavía no tiene instalaciones.</VacioDeLista>
          ) : (
            <GrillaDeLista>
              {sede.instalaciones.map((item) => (
                <TarjetaDeLista
                  key={item.id}
                  href={`/c/${club.slug}/club/sedes/${sede.id}/instalaciones/${item.id}`}
                  media={
                    <IconoDeLista>
                      <LandPlot aria-hidden />
                    </IconoDeLista>
                  }
                  titulo={item.nombre}
                >
                  <p className="text-xs text-muted-foreground">{item.tipoNombre}</p>
                  {item.notas ? (
                    <p className="truncate text-xs text-muted-foreground">{item.notas}</p>
                  ) : null}
                </TarjetaDeLista>
              ))}
            </GrillaDeLista>
          )}
        </section>

        {predio ? (
          <SeccionPredio
            sedeNombre={sede.nombre}
            instalaciones={instalaciones}
            elementos={elementos}
            guardado={predio.guardado}
            visor={visor}
            origenInicial={predio.origen}
            guardar={guardarElPredio}
          />
        ) : visor ? (
          <BloquePredio
            predio={visor}
            sedeNombre={sede.nombre}
            className="border-t border-border pt-6"
          />
        ) : null}
      </SeccionDePanel>
    </ShellAdmin>
  );
}
