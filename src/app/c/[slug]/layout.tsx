import { paletasDelClub } from "@/dominio/estetica-club";
import { marcaPublicaDelClub } from "@/datos/consultas/marca-club";
import { ProveedorPaleta } from "@/ui/fundamentos/proveedor-paleta";

export default async function LayoutClub({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const club = await marcaPublicaDelClub({ slug });
  if (!club) return children;

  const paletas = paletasDelClub(club);
  return (
    <ProveedorPaleta paleta={paletas.claro} paletaOscuro={paletas.oscuro}>
      {children}
    </ProveedorPaleta>
  );
}
