import { redirect } from "next/navigation";
import { irAAccesoRestringido } from "@/datos/consultas/acceso";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { pestanasDeEntrenamiento } from "@/dominio/secciones-del-club";

export const dynamic = "force-dynamic";

/** La sección abre en la primera pestaña que permiten los permisos. */
export default async function PaginaEntrenamiento({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club, efectivos } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/entrenamiento`,
  });
  const [primera] = pestanasDeEntrenamiento(club.slug, efectivos);
  if (!primera) irAAccesoRestringido(club.slug, "Entrenamiento");
  redirect(primera.href);
}
