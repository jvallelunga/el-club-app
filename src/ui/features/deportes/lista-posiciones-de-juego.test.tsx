import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";
import { ListaPosicionesDeJuego } from "./lista-posiciones-de-juego";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const ok = async () => ({ ok: true }) as const;

function pantalla(posiciones: PosicionDeJuego[]) {
  return renderToStaticMarkup(
    <ListaPosicionesDeJuego
      deporteId="rugby"
      nombreDeporte="Rugby"
      posiciones={posiciones}
      crear={ok}
      renombrar={ok}
      reordenar={ok}
      borrar={ok}
    />,
  );
}

describe("ListaPosicionesDeJuego", () => {
  it("muestra cada posición con su asa y su menú, sin campos ni tachos en la fila", () => {
    const html = pantalla([
      { id: "pilar", nombre: "Pilar", orden: 1, ofrecida: true },
      { id: "hooker", nombre: "Hooker", orden: 2, ofrecida: true },
    ]);
    expect(html).toContain('aria-label="Mover Pilar"');
    expect(html).toContain('aria-label="Opciones de Hooker"');
    expect(html).toContain("Nueva posición");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("Eliminar");
  });

  it("no deja subir la primera ni bajar la última", () => {
    const html = pantalla([
      { id: "pilar", nombre: "Pilar", orden: 1, ofrecida: true },
      { id: "hooker", nombre: "Hooker", orden: 2, ofrecida: true },
    ]);
    const boton = (etiqueta: string) =>
      html.match(new RegExp(`<button[^>]*aria-label="${etiqueta}"[^>]*>`))?.[0] ?? "";
    expect(boton("Subir Pilar")).toContain("disabled=");
    expect(boton("Bajar Pilar")).not.toContain("disabled=");
    expect(boton("Subir Hooker")).not.toContain("disabled=");
    expect(boton("Bajar Hooker")).toContain("disabled=");
  });

  it("sin posiciones avisa y deja crear la primera", () => {
    const html = pantalla([]);
    expect(html).toContain("Rugby todavía no tiene posiciones de juego.");
    expect(html).toContain("Nueva posición");
  });
});
