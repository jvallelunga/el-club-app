"use client";

import { createContext, useContext } from "react";

const AparienciaClubContext = createContext({ selectorVisible: true });

export function ProveedorAparienciaClub({
  selectorVisible,
  children,
}: {
  selectorVisible: boolean;
  children: React.ReactNode;
}) {
  return (
    <AparienciaClubContext.Provider value={{ selectorVisible }}>
      {children}
    </AparienciaClubContext.Provider>
  );
}

export function useAparienciaClub() {
  return useContext(AparienciaClubContext);
}
