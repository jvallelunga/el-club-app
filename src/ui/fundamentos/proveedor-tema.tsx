"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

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
      {children}
    </NextThemesProvider>
  );
}
