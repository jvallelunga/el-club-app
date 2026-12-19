import type { ContenidoEnLista } from "@/dominio/contenidos";
import { urlEmbedDeContenido } from "@/dominio/contenidos";
import { Badge } from "@/ui/nativos/badge";
import { IconoPlataforma } from "./icono-plataforma";

/** Tarjeta vertical de un contenido: embed o link, ícono de origen, tags y quién lo subió. */
export function TarjetaContenido({ contenido }: { contenido: ContenidoEnLista }) {
  const embed = urlEmbedDeContenido(contenido.link);
  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-border bg-card">
      <div className="relative aspect-[9/16] w-full bg-muted">
        {embed ? (
          <iframe
            src={embed}
            title={contenido.titulo}
            className="absolute inset-0 h-full w-full border-0"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <a
            href={contenido.link}
            target="_blank"
            rel="noreferrer"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground hover:text-foreground"
          >
            <IconoPlataforma plataforma={contenido.plataforma} className="size-8" />
            Abrir el link
          </a>
        )}
        <span className="pointer-events-none absolute top-2 right-2 z-10 rounded-md border border-border bg-background/90 p-1.5">
          <IconoPlataforma plataforma={contenido.plataforma} />
        </span>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <h2 className="font-medium leading-snug">{contenido.titulo}</h2>
        {contenido.descripcion ? (
          <p className="text-sm text-muted-foreground">{contenido.descripcion}</p>
        ) : null}
        {contenido.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {contenido.tags.map((tag) => (
              <Badge key={tag} variant="outline">
                {tag}
              </Badge>
            ))}
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">Subió {contenido.subidoPorNombre}</p>
      </div>
    </article>
  );
}
