"use client";

import { SelectorTema } from "./selector-tema";
import { useAparienciaClub } from "./apariencia-club";

/** Selector Claro / Oscuro / Sistema; no se muestra si el club fijó un modo. */
export function SelectorTemaSiCorresponde({
  className,
}: {
  className?: string;
}) {
  const { selectorVisible } = useAparienciaClub();
  if (!selectorVisible) return null;
  return <SelectorTema className={className} />;
}
