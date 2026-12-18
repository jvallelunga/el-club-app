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

import { borrarPersona, cargarPersona, editarPersona } from "./personas";

describe("permisos de Personas", () => {
  beforeEach(() => {
    errorSiFaltaPermiso.mockReset();
    errorSiFaltaPermiso.mockResolvedValue({
      error: "No tenés permiso para esta acción.",
      efectivos: null,
    });
  });

  it("cargarPersona exige personas.crear_editar y no escribe sin permiso", async () => {
    const form = new FormData();
    form.set("nombre", "Ana");
    form.set("apellido", "Ejemplo");
    form.set("documento", "30111222");
    form.set("nacimiento", "1995-04-02");
    form.set("sexo", "F");

    const r = await cargarPersona("club-1", form);

    expect(errorSiFaltaPermiso).toHaveBeenCalledWith({
      clubId: "club-1",
      codigo: "personas.crear_editar",
    });
    expect(r).toEqual({
      ok: false,
      error: "No tenés permiso para esta acción.",
    });
  });

  it("editarPersona exige personas.crear_editar y no escribe sin permiso", async () => {
    const form = new FormData();
    form.set("nombre", "Ana");
    form.set("apellido", "Ejemplo");
    form.set("documento", "30111222");
    form.set("nacimiento", "1995-04-02");
    form.set("sexo", "F");

    const r = await editarPersona("club-1", "persona-1", form);

    expect(errorSiFaltaPermiso).toHaveBeenCalledWith({
      clubId: "club-1",
      codigo: "personas.crear_editar",
    });
    expect(r).toEqual({
      ok: false,
      error: "No tenés permiso para esta acción.",
    });
  });

  it("borrarPersona exige personas.crear_editar y no escribe sin permiso", async () => {
    const r = await borrarPersona("club-1", "persona-1");

    expect(errorSiFaltaPermiso).toHaveBeenCalledWith({
      clubId: "club-1",
      codigo: "personas.crear_editar",
    });
    expect(r).toEqual({
      ok: false,
      error: "No tenés permiso para esta acción.",
    });
  });
});
