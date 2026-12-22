import Link from "next/link";
import { Plus } from "lucide-react";
import { AccionesEnFila, ShellAdmin } from "@/ui/compartidos/shell-admin";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { DESCRIPCION_CLUBES } from "@/ui/compartidos/descripciones-panel";
import { Button } from "@/ui/nativos/button";
import type { ClubAfiliadoEnLista } from "@/dominio/filtro-clubes-super-admin";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import {
  cantidadAdminsPorClub,
  listarClubes,
  listarClubesEliminados,
} from "@/datos/consultas/clubes";
import { listarRivalesExternos } from "@/datos/consultas/rivales-externos";
import { eliminarClub, restaurarClub } from "@/datos/comandos/clubes";
import type { Club } from "@/datos/tipos";
import { ListaClubesSuperAdmin } from "@/ui/features/admin/lista-clubes-super-admin";

export const dynamic = "force-dynamic";

function textoAdmins(cantidad: number): string {
  if (cantidad === 0) return "Sin Admins";
  if (cantidad === 1) return "1 Admin";
  return `${cantidad} Admins`;
}

const botonCrear = (
  <AccionesEnFila
    secundaria={
      <Button asChild variant="outline">
        <Link href="/super-admin/clubes/nuevo-no-afiliado">
          <Plus className="size-4" />
          Club no afiliado
        </Link>
      </Button>
    }
    principal={
      <Button asChild>
        <Link href="/super-admin/clubes/nuevo">
          <Plus className="size-4" />
          Crear club
        </Link>
      </Button>
    }
  />
);

export default async function PaginaClubes() {
  const sesion = await superAdminRequerido("/super-admin/clubes");
  const paneles = await panelesDeLaSesion(sesion);
  const [clubes, eliminados, noAfiliados] = await Promise.all([
    listarClubes(),
    listarClubesEliminados(),
    listarRivalesExternos(),
  ]);
  const conteo = await cantidadAdminsPorClub(clubes.map((club) => club.id));
  const supabaseUrl = urlYClaveAnon().url;
  const clubDeLaLista = (club: Club): ClubAfiliadoEnLista => ({
    id: club.id,
    slug: club.slug,
    nombre: club.nombre,
    escudo: urlEscudoPublico(supabaseUrl, club.escudo_ruta),
    colorPrincipal: club.color_principal,
    color2: club.color_2,
    textoAdmins: textoAdmins(conteo[club.id] ?? 0),
  });

  return (
    <ShellAdmin
      titulo="Clubes"
      subtitulo="Super Admin"
      paneles={paneles}
      activo="clubes"
      accion={botonCrear}
    >
      <div className="flex flex-col gap-6">
        <EncabezadoPanel>{DESCRIPCION_CLUBES}</EncabezadoPanel>

        <ListaClubesSuperAdmin
          afiliados={clubes.map(clubDeLaLista)}
          eliminados={eliminados.map(clubDeLaLista)}
          noAfiliados={noAfiliados}
          eliminar={eliminarClub}
          restaurar={restaurarClub}
        />
      </div>
    </ShellAdmin>
  );
}
