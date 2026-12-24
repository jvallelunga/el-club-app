import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { FormularioDeporte } from "@/ui/features/deportes/formulario-deporte";
import { ListaPosicionesDeJuego } from "@/ui/features/deportes/lista-posiciones-de-juego";
import { borrarDeporte, editarDeporte } from "@/datos/comandos/deportes";
import { clubesPorDeporte } from "@/datos/consultas/deportes-del-club";
import { jugadoresPorDeporte } from "@/datos/consultas/jugadores";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { PestanasDeSeccion } from "@/ui/compartidos/pestanas-de-seccion";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import {
  borrarPosicionDeJuego,
  crearPosicionDeJuego,
  renombrarPosicionDeJuego,
  reordenarPosicionDeJuego,
} from "@/datos/comandos/posiciones-de-juego";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { listarDeportes } from "@/datos/consultas/deportes";
import { posicionesPorDeporte } from "@/datos/consultas/posiciones-de-juego";
import { deporteEditable, textoUso, type Deporte } from "@/dominio/deportes";
import {
  PESTANAS_DEL_DEPORTE,
  pestanaPedida,
  pestanasConLink,
} from "@/dominio/pestanas-de-detalle";
import { posicionesVigentes } from "@/dominio/posiciones-de-juego";

export const dynamic = "force-dynamic";

export default async function PaginaDeporte({
  params,
  searchParams,
}: {
  params: Promise<{ deporteId: string }>;
  searchParams: Promise<{ pestana?: string | string[] }>;
}) {
  const { deporteId } = await params;
  const pestana = pestanaPedida(PESTANAS_DEL_DEPORTE, (await searchParams).pestana);
  const sesion = await superAdminRequerido(`/super-admin/deportes/${deporteId}`);
  const paneles = await panelesDeLaSesion(sesion);
  const deporte = deporteEditable(await listarDeportes(), deporteId);
  if (!deporte) notFound();

  return (
    <ShellAdmin
      titulo={deporte.nombre}
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/deportes", etiqueta: "Volver a deportes" }}
      paneles={paneles}
      activo="deportes"
    >
      <SeccionDePanel
        pestanas={
          <PestanasDeSeccion
            etiqueta={deporte.nombre}
            pestanas={pestanasConLink(PESTANAS_DEL_DEPORTE, `/super-admin/deportes/${deporte.id}`)}
            activa={pestana}
          />
        }
      >
        {pestana === "general" ? <General deporte={deporte} /> : <Posiciones deporte={deporte} />}
      </SeccionDePanel>
    </ShellAdmin>
  );
}

async function General({ deporte }: { deporte: Deporte }) {
  const [clubes, jugadores] = await Promise.all([clubesPorDeporte(), jugadoresPorDeporte()]);
  return (
    <FormularioDeporte
      inicial={deporte}
      guardar={editarDeporte.bind(null, deporte.id)}
      cancelarHref="/super-admin/deportes"
      accionEliminar={
        <BotonEliminar
          etiqueta="Eliminar deporte"
          titulo={`¿Eliminar «${deporte.nombre}» del catálogo?`}
          eliminar={borrarDeporte.bind(null, deporte.id)}
          volverHref="/super-admin/deportes"
        >
          <p>{textoUso(clubes[deporte.id] ?? 0, jugadores[deporte.id] ?? 0)}</p>
          <p>
            Los clubes ya no lo van a poder elegir, y los que lo tienen lo ven marcado como borrado.
            Los vínculos con clubes y jugadores no se cortan. Queda en «Ver borrados» y ya no se
            puede editar.
          </p>
        </BotonEliminar>
      }
    />
  );
}

async function Posiciones({ deporte }: { deporte: Deporte }) {
  const posiciones = await posicionesPorDeporte();
  return (
    <ListaPosicionesDeJuego
      deporteId={deporte.id}
      nombreDeporte={deporte.nombre}
      posiciones={posicionesVigentes(posiciones[deporte.id] ?? [])}
      crear={crearPosicionDeJuego}
      renombrar={renombrarPosicionDeJuego}
      reordenar={reordenarPosicionDeJuego}
      borrar={borrarPosicionDeJuego}
    />
  );
}
