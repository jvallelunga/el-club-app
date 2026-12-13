import { beforeEach, describe, expect, it, vi } from "vitest";

const errorSiFaltaPermiso = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/datos/consultas/exigir-permiso", () => ({
  errorSiFaltaPermiso: (...args: unknown[]) => errorSiFaltaPermiso(...args),
}));

vi.mock("../supabase-servidor", () => ({
  supabaseServidor: vi.fn(async () => {
    throw new Error("no debería llegar a la base sin permiso");
  }),
}));

import {
  registrarAltaOReAltaSocio,
  registrarBajaSocio,
} from "./personas";

describe("permiso de membresía de socio", () => {
  beforeEach(() => {
    errorSiFaltaPermiso.mockReset();
    errorSiFaltaPermiso.mockResolvedValue({
      error: "No tenés permiso para esta acción.",
      efectivos: null,
    });
  });

  it("registrarBajaSocio exige personas.gestionar_membresia", async () => {
    const form = new FormData();
    form.set("fechaBaja", "2026-06-01");
    form.set("motivo", "prueba");

    const r = await registrarBajaSocio("club-1", "persona-1", form);

    expect(errorSiFaltaPermiso).toHaveBeenCalledWith({
      clubId: "club-1",
      codigo: "personas.gestionar_membresia",
    });
    expect(r).toEqual({
      ok: false,
      error: "No tenés permiso para esta acción.",
    });
  });

  it("registrarAltaOReAltaSocio exige personas.gestionar_membresia", async () => {
    const form = new FormData();
    form.set("fechaAlta", "2026-07-01");

    const r = await registrarAltaOReAltaSocio("club-1", "persona-1", form);

    expect(errorSiFaltaPermiso).toHaveBeenCalledWith({
      clubId: "club-1",
      codigo: "personas.gestionar_membresia",
    });
    expect(r).toEqual({
      ok: false,
      error: "No tenés permiso para esta acción.",
    });
  });
});
