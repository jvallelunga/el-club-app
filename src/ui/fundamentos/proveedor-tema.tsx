"use client";

import { useEffect } from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

/** next-themes resuelve `system` al forzar, pero no reacciona si el SO cambia. */
function SeguirSistemaSiCorresponde({ tema }: { tema?: "light" | "dark" | "system" }) {
  useEffect(() => {
    if (tema !== "system") return;
    const medio = window.matchMedia("(prefers-color-scheme: dark)");
    const aplicar = () => {
      const raiz = document.documentElement;
      raiz.classList.remove("light", "dark");
      raiz.classList.add(medio.matches ? "dark" : "light");
    };
    medio.addEventListener("change", aplicar);
    return () => medio.removeEventListener("change", aplicar);
  }, [tema]);
  return null;
}

export function ProveedorTema({
  children,
  tema,
}: {
  children: React.ReactNode;
  tema?: "light" | "dark" | "system";
}) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="el-club-tema"
      forcedTheme={tema}
    >
      <SeguirSistemaSiCorresponde tema={tema} />
      {children}
    </NextThemesProvider>
  );
}
