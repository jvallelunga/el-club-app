"use client";

/** PROTOTIPO (#55): las tres variantes comparten el padrón en memoria. */

import { useState } from "react";
import {
  guardarMemoria,
  hayErrores,
  leerMemoria,
  socioDesdeBorrador,
  validarBorrador,
  type Borrador,
  type ResultadoCarga,
} from "./datos";
import { SelectorPrototipo } from "./piezas";
import { VarianteA } from "./variante-a";
import { VarianteB } from "./variante-b";
import { VarianteC } from "./variante-c";

export function PrototipoSocios({ variante }: { variante: "A" | "B" | "C" }) {
  const inicial = leerMemoria();
  const [socios, setSocios] = useState(inicial.socios);
  const [ultimo, setUltimo] = useState(inicial.ultimo);

  function publicar(siguientes: typeof socios, texto: string) {
    guardarMemoria(siguientes, texto);
    setSocios(siguientes);
    setUltimo(texto);
  }

  function cargar(borrador: Borrador): ResultadoCarga {
    const errores = validarBorrador(borrador, socios);
    if (hayErrores(errores)) return { ok: false, errores };
    const socio = socioDesdeBorrador(borrador);
    publicar([socio, ...socios], `se cargó a ${socio.apellido}, ${socio.nombre}`);
    return { ok: true, socio };
  }

  function borrar(id: string) {
    const socio = socios.find((item) => item.id === id);
    const texto = socio
      ? `se borró a ${socio.apellido}, ${socio.nombre}`
      : "se borró un socio";
    publicar(
      socios.filter((item) => item.id !== id),
      texto,
    );
  }

  const props = { socios, cargar, borrar };

  return (
    <>
      {variante === "A" ? <VarianteA {...props} /> : null}
      {variante === "B" ? <VarianteB {...props} /> : null}
      {variante === "C" ? <VarianteC {...props} /> : null}
      <SelectorPrototipo actual={variante} ultimo={ultimo} socios={socios} />
    </>
  );
}
