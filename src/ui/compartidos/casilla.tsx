import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Casilla nativa alineada al acento del club. */
export function Casilla({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="casilla"
      className={cn("size-4 shrink-0 accent-primary", className)}
      {...props}
      type="checkbox"
    />
  );
}
