import { describe, expect, it } from "vitest";
import { SUBTITULO_SUPER_ADMIN, subtituloDelTopBar } from "./top-bar";

const base = {
  enPanelDelClub: false,
  esSuperAdmin: true,
  esAdminMiembro: false,
  nombresAsignados: [] as string[],
  nombresSimulados: null as string[] | null,
};

describe("subtituloDelTopBar", () => {
  it("en el Panel del Super Admin muestra Super Admin, sin el rol del club", () => {
    expect(
      subtituloDelTopBar({
        ...base,
        nombresAsignados: ["Entrenador"],
      }),
    ).toBe(SUBTITULO_SUPER_ADMIN);
  });

  it("en el Panel del club muestra el rol de la persona en ese club", () => {
    expect(
      subtituloDelTopBar({
        ...base,
        enPanelDelClub: true,
        esSuperAdmin: false,
        nombresAsignados: ["Entrenador"],
      }),
    ).toBe("Entrenador");
  });

  it("junta los roles del club sin repetir, y pone al Admin de Club primero", () => {
    expect(
      subtituloDelTopBar({
        ...base,
        enPanelDelClub: true,
        esSuperAdmin: false,
        esAdminMiembro: true,
        nombresAsignados: ["Entrenador", " Admin de Club ", "Entrenador"],
      }),
    ).toBe("Admin de Club · Entrenador");
  });

  it("con simulación activa muestra esos roles, no los de la persona", () => {
    expect(
      subtituloDelTopBar({
        ...base,
        enPanelDelClub: true,
        esAdminMiembro: true,
        nombresAsignados: ["Admin de Club"],
        nombresSimulados: ["DT", "DT"],
      }),
    ).toBe("DT");
  });

  it("el Super Admin sin rol en el club ve Super Admin", () => {
    expect(
      subtituloDelTopBar({
        ...base,
        enPanelDelClub: true,
        esSuperAdmin: true,
      }),
    ).toBe("Super Admin");
  });
});
