import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { DivisionAnio } from "@/ui/features/deportes/division-anio";
import { StaffDeLaDivision } from "@/ui/features/deportes/staff-de-la-division";
import {
  abrirDivisionAnioDelClub,
  agregarAlPlantelDeLaDivision,
  quitarDelPlantelDeLaDivision,
  traerJugadoresDeDivisionAnio,
} from "@/datos/comandos/division-anio";
import {
  excluirDelPlantelDeLaDivision,
  reincorporarAlPlantelDeLaDivision,
} from "@/datos/comandos/exclusion";
import {
  asignarStaffADivisionAnio,
  quitarStaffDeDivisionAnio,
  traerStaffDeDivisionAnio,
} from "@/datos/comandos/staff-anio";
import { editarFichaStaff } from "@/datos/comandos/staff";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { staffDeDivisionAnio } from "@/datos/consultas/staff";
import { fichasStaffDelClub, sociosParaStaff } from "@/datos/consultas/staff-referencias";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA, sePuedeArmarElAnio } from "@/dominio/archivado";
import { anioPedido } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

const ERRORES_AUSENTE = new Set([
  "Esa división ya no está en el deporte.",
  "Ese deporte no está en el club.",
]);

export default async function PaginaDivisionAnio({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; deporteId: string; divisionId: string }>;
  searchParams: Promise<{ anio?: string }>;
}) {
  const { slug, deporteId, divisionId } = await params;
  const { anio: anioEnLaUrl } = await searchParams;
  const ruta = `/c/${slug}/deportes/${deporteId}/divisiones/${divisionId}`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);

  const anioEnCurso = new Date().getFullYear();
  const anio = anioPedido(anioEnLaUrl, anioEnCurso);

  const [catalogo, elegidos, divisiones, paneles] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    divisionesDelDeporte(club.id, deporteId),
    panelesDeLaSesion(sesion),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  const division = divisiones.find((item) => item.id === divisionId);
  if (!deporte || !division) notFound();

  const [abierta, socios, fichas] = await Promise.all([
    abrirDivisionAnioDelClub(club.id, deporteId, divisionId, anio),
    sociosParaStaff(club.id),
    fichasStaffDelClub(club.id),
  ]);
  if (!abierta.ok && ERRORES_AUSENTE.has(abierta.error)) notFound();
  const staff =
    abierta.ok && abierta.divisionAnio.id
      ? await staffDeDivisionAnio(club.id, abierta.divisionAnio.id, division.id)
      : [];

  const archivado = division.archivada === true || deporte.archivado;
  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  return (
    <ShellAdmin
      titulo={division.nombre}
      subtitulo={deporte.nombre}
      atras={{
        href: `/c/${club.slug}/deportes/${deporteId}/divisiones`,
        etiqueta: "Volver a divisiones",
      }}
      club={clubShell}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      {abierta.ok ? (
        <>
          <DivisionAnio
            anio={abierta.vista.anio}
            anios={abierta.vista.anios}
            soloLectura={
              !sePuedeArmarElAnio({
                anio: abierta.vista.anio,
                anioEnCurso,
                archivado,
              })
            }
            avisoSoloLectura={
              archivado ? MENSAJE_ARCHIVADO_SOLO_LECTURA : "Año pasado: solo lectura."
            }
            plantel={abierta.vista.plantel}
            excluidos={abierta.vista.excluidos}
            candidatos={abierta.vista.candidatos}
            cumplen={abierta.vista.cumplen}
            paraAgregar={abierta.vista.paraAgregar}
            baseRuta={ruta}
            agregar={agregarAlPlantelDeLaDivision.bind(
              null,
              club.id,
              deporteId,
              divisionId,
              anio,
            )}
            quitar={quitarDelPlantelDeLaDivision.bind(
              null,
              club.id,
              deporteId,
              divisionId,
              anio,
            )}
            excluir={excluirDelPlantelDeLaDivision.bind(
              null,
              club.id,
              deporteId,
              divisionId,
              anio,
            )}
            reincorporar={reincorporarAlPlantelDeLaDivision.bind(
              null,
              club.id,
              deporteId,
              divisionId,
              anio,
            )}
            traer={traerJugadoresDeDivisionAnio.bind(
              null,
              club.id,
              deporteId,
              divisionId,
              anio,
            )}
          />
          <section className="mx-auto mt-6 w-full max-w-3xl rounded-xl border border-border bg-card px-4 pb-4">
            <StaffDeLaDivision
              nombreDivision={division.nombre}
              anio={abierta.vista.anio}
              anioEnCurso={anioEnCurso}
              archivado={archivado}
              integrantes={staff}
              socios={socios}
              documentosStaff={fichas.map((ficha) => ficha.documento)}
              asignar={asignarStaffADivisionAnio.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                abierta.vista.anio,
              )}
              quitar={quitarStaffDeDivisionAnio.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                abierta.vista.anio,
              )}
              editarFicha={editarFichaStaff.bind(null, club.id, deporteId)}
              traerStaff={traerStaffDeDivisionAnio.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                abierta.vista.anio,
              )}
            />
          </section>
        </>
      ) : (
        <p className="text-sm text-destructive" role="alert">
          {abierta.error}
        </p>
      )}
    </ShellAdmin>
  );
}
