import { cn } from "@/lib/utils";

export function Interruptor({
  encendido,
  pendiente = false,
  deshabilitado = false,
  etiqueta,
  onClick,
}: {
  encendido: boolean;
  pendiente?: boolean;
  deshabilitado?: boolean;
  etiqueta: string;
  onClick: () => void;
}) {
  const seVeEncendido = encendido || pendiente;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={encendido}
      aria-label={etiqueta}
      disabled={pendiente || deshabilitado}
      onClick={onClick}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-70",
        deshabilitado && "cursor-not-allowed",
        seVeEncendido ? "bg-primary" : "bg-muted-foreground/30",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-5 rounded-full bg-background shadow transition-all",
          seVeEncendido ? "left-[22px]" : "left-0.5",
        )}
      />
    </button>
  );
}
