import type { ReactNode } from "react";
import type { PlataformaContenido } from "@/dominio/contenidos";
import { ETIQUETAS_PLATAFORMA } from "@/dominio/contenidos";
import { Link2 } from "lucide-react";

function SvgIcono({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={className}
      fill="currentColor"
    >
      {children}
    </svg>
  );
}

/** Ícono de la plataforma de origen, para la tarjeta vertical. */
export function IconoPlataforma({
  plataforma,
  className = "size-4",
}: {
  plataforma: PlataformaContenido;
  className?: string;
}) {
  const etiqueta = ETIQUETAS_PLATAFORMA[plataforma];
  if (plataforma === "instagram") {
    return (
      <span title={etiqueta} className="inline-flex text-foreground">
        <SvgIcono className={className}>
          <path d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm0 2a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H7zm5 3.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2zm0 2A1.8 1.8 0 1 0 13.8 12 1.8 1.8 0 0 0 12 10.2zM17.2 6.3a.9.9 0 1 1-.9.9.9.9 0 0 1 .9-.9z" />
        </SvgIcono>
        <span className="sr-only">{etiqueta}</span>
      </span>
    );
  }
  if (plataforma === "tiktok") {
    return (
      <span title={etiqueta} className="inline-flex text-foreground">
        <SvgIcono className={className}>
          <path d="M14.5 3h2.1c.2 1.7 1.3 3.2 3 3.8v2.2a6.4 6.4 0 0 1-3-1v6.7A5.7 5.7 0 1 1 9.2 9.1v2.3a3.4 3.4 0 1 0 2.4 3.3V3z" />
        </SvgIcono>
        <span className="sr-only">{etiqueta}</span>
      </span>
    );
  }
  if (plataforma === "youtube") {
    return (
      <span title={etiqueta} className="inline-flex text-foreground">
        <SvgIcono className={className}>
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 5 12 5 12 5s-6 0-7.7.3A2.7 2.7 0 0 0 2.4 7.2 28 28 0 0 0 2 12a28 28 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9C6 19 12 19 12 19s6 0 7.7-.3a2.7 2.7 0 0 0 1.9-1.9A28 28 0 0 0 22 12a28 28 0 0 0-.4-4.8zM10 15.2V8.8L15.5 12 10 15.2z" />
        </SvgIcono>
        <span className="sr-only">{etiqueta}</span>
      </span>
    );
  }
  return (
    <span title={etiqueta} className="inline-flex text-foreground">
      <Link2 className={className} aria-hidden />
      <span className="sr-only">{etiqueta}</span>
    </span>
  );
}
