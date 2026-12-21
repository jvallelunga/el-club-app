import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { crearTorneoExterno } from "@/datos/comandos/torneos";
import { deportesParaTorneoExterno } from "@/datos/consultas/torneos";
import { FormularioTorneo } from "@/ui/features/torneos/formulario-torneo";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoTorneoExterno() {
  const sesion = await superAdminRequerido("/super-admin/torneos/nuevo");
  const paneles = await panelesDeLaSesion(sesion);
  const deportes = await deportesParaTorneoExterno();
  const anioEnCurso = new Date().getFullYear();

  return (
    <ShellAdmin
      titulo="Nuevo torneo"
      subtitulo="Super Admin · entidad externa"
      tituloMobile="Nuevo torneo"
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="torneos"
      atras={{ href: "/super-admin/torneos", etiqueta: "Volver a torneos" }}
    >
      <div className="flex w-full flex-col gap-4">
        <EncabezadoPanel etiqueta="Super Admin" titulo="Nuevo torneo" />
        {deportes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Hace falta un deporte del catálogo.</p>
        ) : (
          <FormularioTorneo
            deportes={deportes}
            anioEnCurso={anioEnCurso}
            soloLectura={false}
            deporteYAnioFijos={false}
            puedeBorrar={false}
            volverHref="/super-admin/torneos"
            guardar={crearTorneoExterno}
          />
        )}
      </div>
    </ShellAdmin>
  );
}
