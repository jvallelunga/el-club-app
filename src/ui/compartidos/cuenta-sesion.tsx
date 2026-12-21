"use client";

import { createContext, useContext } from "react";
import type { CuentaVisible } from "@/dominio/cuenta";

const CuentaContext = createContext<CuentaVisible | null>(null);

export function ProveedorCuenta({
  cuenta,
  children,
}: {
  cuenta: CuentaVisible | null;
  children: React.ReactNode;
}) {
  return <CuentaContext.Provider value={cuenta}>{children}</CuentaContext.Provider>;
}

export function useCuenta(): CuentaVisible | null {
  return useContext(CuentaContext);
}
