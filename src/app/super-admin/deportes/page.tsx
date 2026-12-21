import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { CatalogoDeportes } from "@/ui/features/deportes/catalogo-deportes";
import { borrarDeporte, crearDeporte, editarDeporte } from "@/datos/comandos/deportes";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { listarDeportes } from "@/datos/consultas/deportes";
import { clubesPorDeporte } from "@/datos/consultas/deportes-del-club";
import { jugadoresPorDeporte } from "@/datos/consultas/jugadores";
import { posicionesPorDeporte } from "@/datos/consultas/posiciones-de-juego";
import { formatosPorDeporte } from "@/datos/consultas/formatos";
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

export const dynamic = "force-dynamic";

export default async function PaginaDeportes() {
  const sesion = await superAdminRequerido("/super-admin/deportes");
  const paneles = await panelesDeLaSesion(sesion);
  const [deportes, clubes, jugadores, posiciones, formatos] = await Promise.all([
    listarDeportes(),
    clubesPorDeporte(),
    jugadoresPorDeporte(),
    posicionesPorDeporte(),
    formatosPorDeporte(),
  ]);

  return (
    <ShellAdmin
      titulo="Deportes"
      subtitulo="Super Admin · catálogo"
      tituloMobile="Deportes"
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="deportes"
    >
      <CatalogoDeportes
        deportes={deportes}
        clubesPorDeporte={clubes}
        jugadoresPorDeporte={jugadores}
        crear={crearDeporte}
        editar={editarDeporte}
        borrar={borrarDeporte}
        posicionesPorDeporte={posiciones}
        formatosPorDeporte={formatos}
        crearFormato={crearFormato}
        editarFormato={editarFormato}
        borrarFormato={borrarFormato}
        crearPosicion={crearPosicionDeJuego}
        renombrarPosicion={renombrarPosicionDeJuego}
        reordenarPosicion={reordenarPosicionDeJuego}
        ofrecerPosicion={ofrecerPosicionDeJuego}
        borrarPosicion={borrarPosicionDeJuego}
      />
    </ShellAdmin>
  );
}
