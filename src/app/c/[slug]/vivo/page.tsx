import {
  Contenido,
  MarcoPagina,
  Cabecera,
} from "@/ui/compartidos/marco";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { SelectorTemaSiCorresponde } from "@/ui/fundamentos/selector-tema-club";

export const dynamic = "force-dynamic";

export default async function PaginaVivoClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/vivo`,
  });

  const hostVivo = club.dominio_base ? `vivo.${club.dominio_base}` : null;

  return (
    <MarcoPagina
      cabecera={
        <Cabecera
          titulo={club.nombre}
          subtitulo="En vivo"
          huecoSelector={false}
          accion={<SelectorTemaSiCorresponde />}
        />
      }
    >
      <Contenido className="w-full justify-center gap-4 py-16">
        <h1 className="font-display text-4xl uppercase tracking-tight">En vivo</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Acá va a estar el tablero de partidos en vivo de {club.nombre}.
          Todavía no está disponible.
        </p>
        {hostVivo ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Cuando el dominio esté configurado, esta superficie también va a
            estar en{" "}
            <span className="font-medium text-foreground">{hostVivo}</span>.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            El acceso, hasta que el club tenga un dominio propio, es{" "}
            <span className="font-medium text-foreground">
              /c/{club.slug}/vivo
            </span>
            .
          </p>
        )}
      </Contenido>
    </MarcoPagina>
  );
}
