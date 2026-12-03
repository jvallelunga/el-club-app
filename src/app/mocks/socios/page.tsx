/**
 * PROTOTIPO (#55): tres variantes de Socios del club, en el Panel del club.
 * Pregunta: ¿cómo se ve la pantalla donde el Admin carga y borra los socios?
 * Aprobada (3/12/2026): B, la planilla. El alta es la primera fila y el
 * borrado se confirma ahí. Se cambia con ?variant=A|B|C. Datos de ejemplo,
 * nada se guarda.
 */

import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ShellAdmin, RUTAS_SHELL_APP } from "@/ui/compartidos/shell-admin";
import { PrototipoSocios } from "@/ui/features/socios-prototipo/prototipo";

const CLUB = {
  slug: "los-cardos",
  nombre: "Los Cardos Rugby Club",
  iniciales: "LC",
  escudo: null,
};

const PANELES = {
  esSuperAdmin: false,
  clubes: [CLUB],
};

export default async function MockSocios({
  searchParams,
}: {
  searchParams: Promise<{ variant?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { variant } = await searchParams;
  const variante = variant === "B" || variant === "C" ? variant : "A";

  return (
    <ShellAdmin
      titulo="Socios"
      subtitulo="Los Cardos Rugby Club"
      club={CLUB}
      paneles={PANELES}
      activo="socios"
      salirEnMobile={false}
      rutas={{ ...RUTAS_SHELL_APP, socios: () => "/mocks/socios" }}
    >
      <Suspense>
        <PrototipoSocios variante={variante} />
      </Suspense>
    </ShellAdmin>
  );
}
