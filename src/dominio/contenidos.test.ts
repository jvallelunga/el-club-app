import { describe, expect, it } from "vitest";
import {
  esLinkCortoTiktok,
  filtrarContenidos,
  linkTrasResolverTiktok,
  normalizarTag,
  plataformaDesdeLink,
  urlEmbedDeContenido,
  validarAltaContenido,
  type ContenidoEnLista,
} from "./contenidos";

describe("plataformaDesdeLink", () => {
  it("detecta Instagram, TikTok y YouTube por el host del link", () => {
    expect(plataformaDesdeLink("https://www.instagram.com/reel/AbCdEfGhIjK/")).toBe(
      "instagram",
    );
    expect(
      plataformaDesdeLink("https://www.tiktok.com/@club/video/7123456789012345678"),
    ).toBe("tiktok");
    expect(plataformaDesdeLink("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      "youtube",
    );
    expect(plataformaDesdeLink("https://youtu.be/dQw4w9WgXcQ")).toBe("youtube");
  });

  it("marca como otra una plataforma distinta y rechaza un link que no es web", () => {
    expect(plataformaDesdeLink("https://vimeo.com/123456")).toBe("otra");
    expect(plataformaDesdeLink("javascript:alert(1)")).toBeNull();
    expect(plataformaDesdeLink("no es un link")).toBeNull();
  });
});

describe("urlEmbedDeContenido", () => {
  it("arma el embed oficial de YouTube, Instagram y TikTok a partir del link", () => {
    expect(urlEmbedDeContenido("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
    expect(urlEmbedDeContenido("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
    expect(urlEmbedDeContenido("https://www.instagram.com/reel/AbCdEfGhIjK/")).toBe(
      "https://www.instagram.com/reel/AbCdEfGhIjK/embed",
    );
    expect(urlEmbedDeContenido("https://www.instagram.com/p/AbCdEfGhIjK/")).toBe(
      "https://www.instagram.com/p/AbCdEfGhIjK/embed",
    );
    expect(
      urlEmbedDeContenido("https://www.tiktok.com/@club/video/7123456789012345678"),
    ).toBe("https://www.tiktok.com/player/v1/7123456789012345678");
  });

  it("embebe un reel o post de Instagram pegado con el usuario en el path", () => {
    expect(
      urlEmbedDeContenido("https://www.instagram.com/club.ejemplo/reel/AbCdEfGhIjK/"),
    ).toBe("https://www.instagram.com/reel/AbCdEfGhIjK/embed");
    expect(
      urlEmbedDeContenido("https://www.instagram.com/club.ejemplo/p/AbCdEfGhIjK/"),
    ).toBe("https://www.instagram.com/p/AbCdEfGhIjK/embed");
  });

  it("reescribe /reels/ de Instagram a /reel/ para el embed", () => {
    expect(urlEmbedDeContenido("https://www.instagram.com/reels/AbCdEfGhIjK/")).toBe(
      "https://www.instagram.com/reel/AbCdEfGhIjK/embed",
    );
  });

  it("extrae el id numérico de un link de TikTok ya resuelto", () => {
    expect(
      urlEmbedDeContenido(
        "https://www.tiktok.com/@club.ejemplo/video/7123456789012345678?_r=1&_t=abc",
      ),
    ).toBe("https://www.tiktok.com/player/v1/7123456789012345678");
  });

  it("no inventa un embed para un link corto de TikTok ni para otra plataforma", () => {
    expect(urlEmbedDeContenido("https://vm.tiktok.com/ZMabcdef/")).toBeNull();
    expect(urlEmbedDeContenido("https://vt.tiktok.com/ZSabcdef/")).toBeNull();
    expect(urlEmbedDeContenido("https://www.tiktok.com/t/ZTabcdef/")).toBeNull();
    expect(urlEmbedDeContenido("https://vimeo.com/123456")).toBeNull();
  });
});

describe("esLinkCortoTiktok", () => {
  it("reconoce los links cortos de compartir de TikTok", () => {
    expect(esLinkCortoTiktok("https://vm.tiktok.com/ZMabcdef/")).toBe(true);
    expect(esLinkCortoTiktok("https://vt.tiktok.com/ZSabcdef/")).toBe(true);
    expect(esLinkCortoTiktok("https://www.tiktok.com/t/ZTabcdef/")).toBe(true);
    expect(
      esLinkCortoTiktok("https://www.tiktok.com/@club/video/7123456789012345678"),
    ).toBe(false);
  });
});

describe("linkTrasResolverTiktok", () => {
  it("guarda el link de TikTok resuelto sin query cuando ya tiene id", () => {
    expect(
      linkTrasResolverTiktok(
        "https://vm.tiktok.com/ZMabcdef/",
        "https://www.tiktok.com/@club/video/7123456789012345678?_r=1",
      ),
    ).toBe("https://www.tiktok.com/@club/video/7123456789012345678");
  });

  it("deja el link original si el redirect no llega a un video", () => {
    expect(
      linkTrasResolverTiktok("https://vm.tiktok.com/ZMabcdef/", "https://www.tiktok.com/"),
    ).toBe("https://vm.tiktok.com/ZMabcdef/");
    expect(linkTrasResolverTiktok("https://vm.tiktok.com/ZMabcdef/", null)).toBe(
      "https://vm.tiktok.com/ZMabcdef/",
    );
  });
});

describe("normalizarTag", () => {
  it("recorta, compacta espacios y deja el tag en minúsculas", () => {
    expect(normalizarTag("  Tacle  Alto ")).toBe("tacle alto");
  });

  it("descarta un tag vacío o demasiado largo", () => {
    expect(normalizarTag("   ")).toBeNull();
    expect(normalizarTag("x".repeat(41))).toBeNull();
  });
});

describe("validarAltaContenido", () => {
  it("exige link web y título, y guarda plataforma detectada y tags normalizados", () => {
    const ok = validarAltaContenido({
      link: " https://www.instagram.com/reel/AbCdEfGhIjK/ ",
      titulo: "  Pase corto  ",
      descripcion: "  Trabajo de manos  ",
      tags: ["Tacle", "  tacle ", "Pase"],
    });
    expect(ok).toEqual({
      ok: true,
      datos: {
        link: "https://www.instagram.com/reel/AbCdEfGhIjK/",
        titulo: "Pase corto",
        descripcion: "Trabajo de manos",
        plataforma: "instagram",
        tags: ["tacle", "pase"],
      },
    });
  });

  it("rechaza un link inválido o un título vacío", () => {
    expect(
      validarAltaContenido({
        link: "javascript:alert(1)",
        titulo: "Pase",
        descripcion: "",
        tags: [],
      }).ok,
    ).toBe(false);
    expect(
      validarAltaContenido({
        link: "https://youtu.be/dQw4w9WgXcQ",
        titulo: "   ",
        descripcion: "",
        tags: [],
      }).ok,
    ).toBe(false);
  });
});

describe("filtrarContenidos", () => {
  const items: ContenidoEnLista[] = [
    {
      id: "c1",
      link: "https://youtu.be/aaaaaaaaaaa",
      titulo: "Uno",
      descripcion: null,
      plataforma: "youtube",
      tags: ["tacle", "pase"],
      subidoPorUsuarioId: "u1",
      subidoPorNombre: "Ana Pérez",
    },
    {
      id: "c2",
      link: "https://www.instagram.com/reel/bbbbbbbbbbb/",
      titulo: "Dos",
      descripcion: null,
      plataforma: "instagram",
      tags: ["pase"],
      subidoPorUsuarioId: "u2",
      subidoPorNombre: "Leo Díaz",
    },
  ];

  it("deja los contenidos que tienen todos los tags pedidos y, si se pide, los de quien los subió", () => {
    expect(filtrarContenidos(items, { tags: ["tacle"], subidoPorUsuarioId: null }).map((c) => c.id)).toEqual(
      ["c1"],
    );
    expect(filtrarContenidos(items, { tags: ["pase"], subidoPorUsuarioId: "u2" }).map((c) => c.id)).toEqual(
      ["c2"],
    );
    expect(filtrarContenidos(items, { tags: [], subidoPorUsuarioId: null }).map((c) => c.id)).toEqual([
      "c1",
      "c2",
    ]);
  });
});
