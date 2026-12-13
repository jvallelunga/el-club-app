import { beforeEach, describe, expect, it, vi } from "vitest";

const errorSiFaltaPermiso = vi.fn();
const registrarLesionAlmacen = vi.fn();
const buscarLesion = vi.fn();
const divisiones = vi.fn();
const lesionesDePersona = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/datos/consultas/exigir-permiso", () => ({
  errorSiFaltaPermiso: (...args: unknown[]) => errorSiFaltaPermiso(...args),
}));

vi.mock("@/datos/consultas/sesion", () => ({
  cargarSesion: vi.fn(async () => ({ usuarioId: "u1" })),
}));

vi.mock("../supabase-servidor", () => ({
  supabaseServidor: vi.fn(async () => ({})),
}));

vi.mock("../almacen-lesiones", () => ({
  almacenLesiones: () => ({
    personaExiste: vi.fn(async () => true),
    divisionesAnioDeLaPersona: (...a: unknown[]) => divisiones(...a),
    crearLesion: (...a: unknown[]) => registrarLesionAlmacen(...a),
    buscarLesion: (...a: unknown[]) => buscarLesion(...a),
    guardarEvolucion: vi.fn(),
    lesionesDePersona: (...a: unknown[]) => lesionesDePersona(...a),
    evolucionDeLesion: vi.fn(async () => []),
  }),
}));

import { MENSAJE_SIN_PERMISO } from "@/dominio/permisos-efectivos";
import { agregarEvolucionALesion, cargarFichaDeLesiones, cargarLesion } from "./lesiones";

const form = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

const alta = {
  fechaInicio: "2026-11-01",
  estado: "reposo_total",
  zonaCuerpo: "rodilla",
  descripcion: "Esguince",
};

describe("permisos de lesiones (403 limpio)", () => {
  beforeEach(() => {
    errorSiFaltaPermiso.mockReset();
    registrarLesionAlmacen.mockReset();
    buscarLesion.mockReset();
    divisiones.mockReset();
    divisiones.mockResolvedValue([]);
  });

  it("cargarLesion exige lesiones.gestionar y no escribe sin permiso", async () => {
    errorSiFaltaPermiso.mockResolvedValue({ error: MENSAJE_SIN_PERMISO, efectivos: null });
    const r = await cargarLesion("club-1", "persona-1", form(alta));
    expect(r).toEqual({ ok: false, error: MENSAJE_SIN_PERMISO });
    expect(errorSiFaltaPermiso).toHaveBeenCalledWith({
      clubId: "club-1",
      codigo: "lesiones.gestionar",
      divisionAnioId: null,
    });
    expect(registrarLesionAlmacen).not.toHaveBeenCalled();
  });

  it("con alcance de división-año alcanza el permiso en el plantel de la Persona", async () => {
    divisiones.mockResolvedValue(["da-18"]);
    errorSiFaltaPermiso.mockImplementation(async ({ divisionAnioId }: { divisionAnioId: string | null }) => ({
      error: divisionAnioId === "da-18" ? null : MENSAJE_SIN_PERMISO,
      efectivos: null,
    }));
    registrarLesionAlmacen.mockResolvedValue("nueva");
    const r = await cargarLesion("club-1", "persona-1", form(alta));
    expect(r).toEqual({ ok: true, id: "nueva" });
    expect(registrarLesionAlmacen).toHaveBeenCalledTimes(1);
  });

  it("agregar evolución exige gestionar y no escribe sin permiso", async () => {
    errorSiFaltaPermiso.mockImplementation(async ({ codigo }: { codigo: string }) => ({
      error: codigo === "lesiones.gestionar" ? MENSAJE_SIN_PERMISO : null,
      efectivos: null,
    }));
    const r = await agregarEvolucionALesion(
      "club-1",
      "persona-1",
      "lesion-1",
      form({ nota: "mejora" }),
    );
    expect(r).toEqual({ ok: false, error: MENSAJE_SIN_PERMISO });
    expect(buscarLesion).not.toHaveBeenCalled();
  });

  it("solo con lesiones.gestionar (sin ver) se puede agregar una nota", async () => {
    errorSiFaltaPermiso.mockImplementation(async ({ codigo }: { codigo: string }) => ({
      error: codigo === "lesiones.gestionar" ? null : MENSAJE_SIN_PERMISO,
      efectivos: null,
    }));
    buscarLesion.mockResolvedValue({
      id: "lesion-1",
      clubId: "club-1",
      personaId: "persona-1",
      fechaInicio: "2026-11-01",
      estado: "reposo_total",
    });
    const r = await agregarEvolucionALesion("club-1", "persona-1", "lesion-1", form({ nota: "mejora" }));
    expect(r).toEqual({ ok: true });
  });
});

describe("ficha de lesiones (UI de #147)", () => {
  beforeEach(() => {
    errorSiFaltaPermiso.mockReset();
    lesionesDePersona.mockReset();
    divisiones.mockReset();
    divisiones.mockResolvedValue([]);
    lesionesDePersona.mockResolvedValue([]);
  });

  it("sin lesiones.ver no devuelve nada (acceso restringido)", async () => {
    errorSiFaltaPermiso.mockResolvedValue({ error: MENSAJE_SIN_PERMISO, efectivos: null });
    const r = await cargarFichaDeLesiones("club-1", "persona-1");
    expect(r).toEqual({ ok: false, error: MENSAJE_SIN_PERMISO });
    expect(lesionesDePersona).not.toHaveBeenCalled();
  });

  it("con solo lesiones.ver se ve la ficha pero sin acciones de escritura", async () => {
    errorSiFaltaPermiso.mockImplementation(async ({ codigo }: { codigo: string }) => ({
      error: codigo === "lesiones.ver" ? null : MENSAJE_SIN_PERMISO,
      efectivos: null,
    }));
    const r = await cargarFichaDeLesiones("club-1", "persona-1");
    expect(r).toEqual({ ok: true, lesiones: [], puedeGestionar: false });
  });

  it("con lesiones.gestionar habilita las acciones de escritura", async () => {
    errorSiFaltaPermiso.mockResolvedValue({ error: null, efectivos: null });
    const r = await cargarFichaDeLesiones("club-1", "persona-1");
    expect(r).toEqual({ ok: true, lesiones: [], puedeGestionar: true });
  });
});
