import { notFound } from "next/navigation";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { borrarTorneoExterno, editarTorneoExterno } from "@/datos/comandos/torneos";
import { deportesParaTorneoExterno, torneoExterno } from "@/datos/consultas/torneos";
import { FormularioTorneo } from "@/ui/features/torneos/formulario-torneo";

export const dynamic = "force-dynamic";

export default async function PaginaTorneoExterno({
  params,
}: {
  params: Promise<{ torneoId: string }>;
}) {
  const { torneoId } = await params;
  const sesion = await superAdminRequerido(`/super-admin/torneos/${torneoId}`);
  const paneles = await panelesDeLaSesion(sesion);
  const anioEnCurso = new Date().getFullYear();
  const torneo = await torneoExterno(torneoId, anioEnCurso);
  if (!torneo) notFound();
  const deportes = await deportesParaTorneoExterno();

  return (
    <ShellAdmin
      titulo={torneo.nombre}
      subtitulo="Super Admin · entidad externa"
      tituloMobile={torneo.nombre}
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="torneos"
      atras={{ href: "/super-admin/torneos", etiqueta: "Volver a torneos" }}
    >
      <div className="flex w-full flex-col gap-4">
        <EncabezadoPanel etiqueta="Super Admin" titulo={torneo.nombre} />
        <FormularioTorneo
          deportes={deportes}
          anioEnCurso={anioEnCurso}
          inicial={torneo}
          soloLectura={torneo.soloLectura}
          deporteYAnioFijos={torneo.deporteYAnioFijos}
          puedeBorrar={torneo.puedeBorrar}
          volverHref="/super-admin/torneos"
          guardar={editarTorneoExterno.bind(null, torneo.id)}
          borrar={borrarTorneoExterno.bind(null, torneo.id)}
        />
      </div>
    </ShellAdmin>
  );
}
