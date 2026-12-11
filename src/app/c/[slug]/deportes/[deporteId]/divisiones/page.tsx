import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { DivisionesDelDeporte } from "@/ui/features/deportes/divisiones-del-deporte";
import {
  borrarDivision,
  crearDivision,
  editarDivision,
  reordenarDivision,
} from "@/datos/comandos/divisiones";
import { aplicarSalidaAutomatica } from "@/datos/comandos/jugadores";
import {
  asignarStaffADivision,
  editarFichaStaff as guardarFichaStaff,
  quitarStaffDeDivision,
} from "@/datos/comandos/staff";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { jugadoresDelDeporte } from "@/datos/consultas/jugadores";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import {
  fichasStaffDelClub,
  sociosParaStaff,
  staffPorDivisionDelDeporte,
} from "@/datos/consultas/staff";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { condicionEfectiva, type Condicion } from "@/dominio/condicion";
import { deportesDelClub } from "@/dominio/deportes";
import { jugadoresPorDivisiones } from "@/dominio/divisiones";
import { motivoNoPuedeAnotar, personaDelSocio } from "@/dominio/jugadores";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

export default async function PaginaDivisionesDelDeporte({
  params,
}: {
  params: Promise<{ slug: string; deporteId: string }>;
}) {
  const { slug, deporteId } = await params;
  const ruta = `/c/${slug}/deportes/${deporteId}/divisiones`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);

  // Quienes ya no cumplen la efectiva salen del deporte (y de las divisiones) (#110/#112).
  await aplicarSalidaAutomatica(club.id, deporteId);

  const anioActual = new Date().getFullYear();
  const [
    catalogo,
    elegidos,
    divisiones,
    sociosJugadores,
    paneles,
    staffPorDivision,
    socios,
    fichas,
  ] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    divisionesDelDeporte(club.id, deporteId),
    jugadoresDelDeporte(club.id, deporteId),
    panelesDeLaSesion(sesion),
    staffPorDivisionDelDeporte(club.id, deporteId),
    sociosParaStaff(club.id),
    fichasStaffDelClub(club.id),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  if (!deporte) notFound();

  const efectiva = condicionEfectiva(deporte.condicion, deporte.condicionClub);
  const sociosQueSiguen = sociosJugadores.filter(
    (socio) =>
      motivoNoPuedeAnotar(efectiva, personaDelSocio(socio), anioActual) === null,
  );
  const { porDivision, sinDivision } = jugadoresPorDivisiones(
    divisiones,
    sociosQueSiguen,
    anioActual,
  );

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  return (
    <ShellAdmin
      titulo={deporte.nombre}
      subtitulo="Divisiones"
      atras={{ href: `/c/${club.slug}/deportes`, etiqueta: "Volver a Deportes" }}
      club={clubShell}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      <DivisionesDelDeporte
        nombreDeporte={deporte.nombre}
        icono={deporte.icono}
        anioActual={anioActual}
        porDivision={porDivision}
        sinDivision={sinDivision}
        crear={(input: { nombre: string; condicion: Condicion }) =>
          crearDivision(club.id, deporteId, input)
        }
        editar={(divisionId, input) => editarDivision(club.id, deporteId, divisionId, input)}
        borrar={(divisionId) => borrarDivision(club.id, deporteId, divisionId)}
        reordenar={(divisionId, delta) =>
          reordenarDivision(club.id, deporteId, divisionId, delta)
        }
        staffPorDivision={staffPorDivision}
        sociosParaStaff={socios}
        documentosStaff={fichas.map((ficha) => ficha.documento)}
        asignarStaff={(divisionId, formData) =>
          asignarStaffADivision(club.id, deporteId, divisionId, formData)
        }
        quitarStaff={(divisionId, asignacionId) =>
          quitarStaffDeDivision(club.id, deporteId, divisionId, asignacionId)
        }
        editarFichaStaff={(staffPersonaId, formData) =>
          guardarFichaStaff(club.id, deporteId, staffPersonaId, formData)
        }
      />
    </ShellAdmin>
  );
}
