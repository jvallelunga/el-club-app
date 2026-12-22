import { cn } from "@/lib/utils";
import { avatarDeClub, type ClubConAvatar } from "@/dominio/avatar-club";
import { CLASE_FOTO_COLOR } from "@/ui/fundamentos/imagenes";

const TAMANOS = {
  xs: "size-7 text-[10px]",
  sm: "size-10 text-xs",
  md: "size-12 text-sm",
  lg: "size-16 text-lg",
  xl: "size-28 text-2xl",
} as const;

/** El avatar de un club: su escudo o, si no tiene, las iniciales sobre sus colores. */
export function EscudoClub({
  club,
  tamano = "md",
  className,
}: {
  club: ClubConAvatar;
  tamano?: keyof typeof TAMANOS;
  className?: string;
}) {
  const marco = cn(
    "flex shrink-0 items-center justify-center overflow-hidden rounded-md ring-1 ring-foreground/10",
    TAMANOS[tamano],
    className,
  );

  if (club.escudo) {
    return (
      <div className={cn(marco, "bg-background")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={club.escudo}
          alt=""
          className={cn("size-full object-contain p-0.5", CLASE_FOTO_COLOR)}
        />
      </div>
    );
  }

  const { iniciales, colores } = avatarDeClub(club);
  return (
    <div
      aria-hidden
      className={cn(marco, "font-medium tracking-tight", !colores && "bg-muted text-muted-foreground")}
      style={
        colores
          ? {
              background: `linear-gradient(to bottom, ${colores.fondo} 75%, ${colores.franja} 75%)`,
              color: colores.texto,
            }
          : undefined
      }
    >
      {iniciales}
    </div>
  );
}
