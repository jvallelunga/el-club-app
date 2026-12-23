import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { FormularioDeporte } from "@/ui/features/deportes/formulario-deporte";
import { ListaFormatosDeDeporte } from "@/ui/features/deportes/lista-formatos-de-deporte";
import { ListaPosicionesDeJuego } from "@/ui/features/deportes/lista-posiciones-de-juego";
import { borrarDeporte, editarDeporte } from "@/datos/comandos/deportes";
import { clubesPorDeporte } from "@/datos/consultas/deportes-del-club";
import { jugadoresPorDeporte } from "@/datos/consultas/jugadores";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import {
  borrarFormato,
  crearFormato,
  editarFormato,
} from "@/datos/comandos/formatos";
import {
  borrarPosicionDeJuego,
  crearPosicionDeJuego,
  ofrecerPosicionDeJuego,
  renombrarPosicionDeJuego,
  reordenarPosicionDeJuego,
} from "@/datos/comandos/posiciones-de-juego";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { listarDeportes } from "@/datos/consultas/deportes";
import { formatosDelDeporte } from "@/datos/consultas/formatos";
import { posicionesPorDeporte } from "@/datos/consultas/posiciones-de-juego";
import { deporteEditable, textoUso } from "@/dominio/deportes";

export const dynamic = "force-dynamic";

export default async function PaginaDeporte({
  params,
}: {
  params: Promise<{ deporteId: string }>;
}) {
  const { deporteId } = await params;
  const sesion = await superAdminRequerido(`/super-admin/deportes/${deporteId}`);
  const paneles = await panelesDeLaSesion(sesion);
  const deporte = deporteEditable(await listarDeportes(), deporteId);
  if (!deporte) notFound();
  const [formatos, posiciones, clubes, jugadores] = await Promise.all([
    formatosDelDeporte(deporte.id),
    posicionesPorDeporte(),
    clubesPorDeporte(),
    jugadoresPorDeporte(),
  ]);

  return (
    <ShellAdmin
      titulo={deporte.nombre}
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/deportes", etiqueta: "Volver a deportes" }}
      paneles={paneles}
      activo="deportes"
    >
      <SeccionDePanel>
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
                Los clubes ya no lo van a poder elegir, y los que lo tienen lo ven marcado como
                borrado. Los vínculos con clubes y jugadores no se cortan. Queda en «Ver borrados»
                y ya no se puede editar.
              </p>
            </BotonEliminar>
          }
        />
        <ListaFormatosDeDeporte
          deporteId={deporte.id}
          nombreDeporte={deporte.nombre}
          tipoCanchaDeporte={deporte.tipoCancha}
          formatos={formatos}
          crear={crearFormato}
          editar={editarFormato}
          borrar={borrarFormato}
        />
        <ListaPosicionesDeJuego
          deporteId={deporte.id}
          nombreDeporte={deporte.nombre}
          posiciones={posiciones[deporte.id] ?? []}
          crear={crearPosicionDeJuego}
          renombrar={renombrarPosicionDeJuego}
          reordenar={reordenarPosicionDeJuego}
          ofrecer={ofrecerPosicionDeJuego}
          borrar={borrarPosicionDeJuego}
        />
      </SeccionDePanel>
    </ShellAdmin>
  );
}
