import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { FormularioDeporte } from "@/ui/features/deportes/formulario-deporte";
import { crearDeporte } from "@/datos/comandos/deportes";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoDeporte() {
  const sesion = await superAdminRequerido("/super-admin/deportes/nuevo");
  const paneles = await panelesDeLaSesion(sesion);

  return (
    <ShellAdmin
      titulo="Nuevo deporte"
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/deportes", etiqueta: "Volver a deportes" }}
      paneles={paneles}
      activo="deportes"
    >
      <div className="flex w-full flex-col gap-6">
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Lo ven todos los clubes. El deporte no tiene condición: la tienen la
          actividad y la división. Los formatos y las posiciones de juego se
          cargan después de guardarlo.
        </p>
        <FormularioDeporte
          guardar={crearDeporte}
          rutaDeportes="/super-admin/deportes"
          cancelarHref="/super-admin/deportes"
        />
      </div>
    </ShellAdmin>
  );
}
