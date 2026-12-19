import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioSede } from "@/ui/features/sedes/formulario-sede";
import { BotonEliminarInstalacion } from "@/ui/features/sedes/boton-eliminar-instalacion";
import { BloquePredio } from "@/ui/features/predio/bloque-predio";
import { SeccionPredio } from "@/ui/features/predio/seccion-predio";
import { actualizarSede, eliminarInstalacion } from "@/datos/comandos/sedes";
import { guardarPredio } from "@/datos/comandos/predio";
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
  const { club, sesion, paneles, secciones, clubShell, simulacion} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/sedes/${sedeId}`,
    permiso: { codigo: "club.ver", seccion: "Sedes e instalaciones" },
  });
  const sede = await sedePorId(club.id, sedeId);
  if (!sede) notFound();

  const clubId = club.id;
  const slugClub = club.slug;

  async function guardar(formData: FormData) {
    "use server";
    return actualizarSede(clubId, sedeId, formData);
  }

  async function eliminar(instalacionId: string) {
    "use server";
    return eliminarInstalacion(clubId, sedeId, instalacionId);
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
  const visor = predio
    ? predioParaVisor(predio.guardado, instalaciones)
    : await predioEnVisorDeSede({ id: sedeId, instalaciones });

  return (
    <ShellAdmin
      titulo={sede.nombre}
      subtitulo="Sede"
      atras={{
        href: `/c/${club.slug}/sedes`,
        etiqueta: "Volver a sedes",
      }}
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
    >
      <div className="flex w-full flex-col gap-10">
        <EncabezadoPanel etiqueta="Sede" titulo={sede.nombre} />
        <FormularioSede
          inicial={{
            nombre: sede.nombre,
            direccion: sede.direccion ?? "",
            mapsUrl: sede.maps_url ?? "",
          }}
          destino={`/c/${slugClub}/sedes/${sedeId}`}
          guardar={guardar}
        />

        <section className="flex flex-col gap-4 border-t border-border pt-8">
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
            <Button asChild className="h-11 shrink-0 rounded-xl px-4">
              <Link
                href={`/c/${club.slug}/sedes/${sede.id}/instalaciones/nueva`}
              >
                <Plus className="size-4" />
                Agregar instalación
              </Link>
            </Button>
          </div>

          {sede.instalaciones.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
              Esta sede todavía no tiene instalaciones.
            </p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
              {sede.instalaciones.map((item) => {
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{item.nombre}</p>
                      <p className="text-sm text-muted-foreground">
                        {item.tipoNombre}
                      </p>
                      {item.notas ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {item.notas}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button asChild variant="ghost" className="h-10">
                        <Link
                          href={`/c/${club.slug}/sedes/${sede.id}/instalaciones/${item.id}`}
                        >
                          Editar
                        </Link>
                      </Button>
                      <BotonEliminarInstalacion
                        nombre={item.nombre}
                        eliminar={eliminar.bind(null, item.id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {predio ? (
          <SeccionPredio
            sedeNombre={sede.nombre}
            instalaciones={instalaciones}
            guardado={predio.guardado}
            visor={visor}
            origenInicial={predio.origen}
            guardar={guardarElPredio}
          />
        ) : visor ? (
          <BloquePredio
            predio={visor}
            sedeNombre={sede.nombre}
            className="border-t border-border pt-8"
          />
        ) : null}
      </div>
    </ShellAdmin>
  );
}
