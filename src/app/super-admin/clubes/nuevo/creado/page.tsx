import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { BotonPrincipal } from "@/ui/compartidos/marco";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { VistaPreviaClub } from "@/ui/features/club/vista-previa-club";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { paletasDelClub } from "@/dominio/estetica-club";
import { urlEscudoPublico } from "@/dominio/nuevo-club";

export const dynamic = "force-dynamic";

export default async function PaginaClubCreado({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const sesion = await superAdminRequerido("/super-admin");
  const paneles = await panelesDeLaSesion(sesion);
  const params = await searchParams;
  const slug = params.slug ?? "";
  if (!slug) redirect("/super-admin/clubes");

  const club = await clubPorSlug(slug);
  if (!club) redirect("/super-admin/clubes");

  const paletas = paletasDelClub(club);
  const escudo = urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta);

  return (
    <ShellAdmin
      titulo="Club creado"
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/clubes", etiqueta: "Volver a clubes" }}
      paneles={paneles}
      activo="clubes"
    >
      <SeccionDePanel>
        <div className="flex w-full flex-col gap-6 md:flex-row md:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            <div className="flex size-14 items-center justify-center rounded-md border border-border bg-muted">
              <CircleCheck className="size-6" />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {club.nombre} ya está creado. Identificador:{" "}
                <span className="font-medium text-foreground">{club.slug}</span>.
              </p>
              {club.dominio_base ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Dominio del sitio web:{" "}
                  <span className="font-medium text-foreground">
                    {club.dominio_base}
                  </span>
                  . La app usa{" "}
                  <span className="font-medium text-foreground">
                    admin.{club.dominio_base}
                  </span>{" "}
                  y{" "}
                  <span className="font-medium text-foreground">
                    vivo.{club.dominio_base}
                  </span>
                  .
                </p>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Todavía no tiene dominio propio. Se entra por{" "}
                  <span className="font-medium text-foreground">
                    /c/{club.slug}
                  </span>
                  .
                </p>
              )}
              <p className="text-sm leading-relaxed text-muted-foreground">
                Ahora podés nombrar a sus Admins, o volver a la lista de clubes.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:max-w-sm">
              <BotonPrincipal asChild className="tracking-wide uppercase">
                <Link href={`/c/${club.slug}/club/accesos`}>
                  Agregar Admins
                </Link>
              </BotonPrincipal>
              <Button
                asChild
                variant="outline"
                className="h-12 w-full text-base tracking-wide uppercase"
              >
                <Link href="/super-admin/clubes">Ir a clubes</Link>
              </Button>
            </div>
          </div>
          <div className="w-full md:w-80 lg:w-[22rem] md:shrink-0">
            <VistaPreviaClub
              nombre={club.nombre}
              slug={club.slug}
              escudo={escudo}
              colorPrincipal={club.color_principal}
              color2={club.color_2}
              paleta={paletas.claro}
              paletaOscuro={paletas.oscuro}
              dominioBase={club.dominio_base ?? ""}
            />
          </div>
        </div>
      </SeccionDePanel>
    </ShellAdmin>
  );
}
