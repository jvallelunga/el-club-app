import { redirect } from "next/navigation";
import { irAAccesoRestringido } from "@/datos/consultas/acceso";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { pestanasDelClub } from "@/dominio/secciones-del-club";

export const dynamic = "force-dynamic";

/** La sección abre en la primera pestaña que permiten los permisos. */
export default async function PaginaDelClub({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club, efectivos, administraRoles } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club`,
  });
  const [primera] = pestanasDelClub(club.slug, efectivos, administraRoles);
  if (!primera) irAAccesoRestringido(club.slug, "Club");
  redirect(primera.href);
}
