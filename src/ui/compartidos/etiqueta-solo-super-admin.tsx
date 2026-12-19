import { ShieldCheck } from "lucide-react";

/**
 * Marca, dentro del Panel del club, lo que solo ve el Super Admin (por
 * ejemplo, el editor del predio): el Admin del club no lo tiene.
 */
export function EtiquetaSoloSuperAdmin() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
      <ShieldCheck className="size-3" aria-hidden />
      Solo Super Admin
    </span>
  );
}
