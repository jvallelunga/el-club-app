/**
 * PROTOTIPO (#55): datos de ejemplo de los socios de Los Cardos.
 * Viven en memoria. Nada se guarda. Se tira con el mock.
 */

export type Sexo = "M" | "F";

export type Socio = {
  id: string;
  nombre: string;
  apellido: string;
  documento: string;
  /** ISO yyyy-mm-dd. */
  nacimiento: string;
  sexo: Sexo;
  foto: string | null;
};

export type Borrador = {
  nombre: string;
  apellido: string;
  documento: string;
  nacimiento: string;
  sexo: "" | Sexo;
  foto: string | null;
};

export type ErroresSocio = Partial<
  Record<"nombre" | "apellido" | "documento" | "nacimiento" | "sexo", string>
>;

export const BORRADOR_VACIO: Borrador = {
  nombre: "",
  apellido: "",
  documento: "",
  nacimiento: "",
  sexo: "",
  foto: null,
};

function silueta(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${color}"/><circle cx="40" cy="30" r="12" fill="white" fill-opacity="0.92"/><ellipse cx="40" cy="68" rx="22" ry="16" fill="white" fill-opacity="0.92"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const EJEMPLO: Socio[] = [
  {
    id: "ana",
    nombre: "Ana",
    apellido: "López",
    documento: "30111222",
    nacimiento: "1994-03-12",
    sexo: "F",
    foto: silueta("#3f6212"),
  },
  {
    id: "bruno",
    nombre: "Bruno",
    apellido: "Díaz",
    documento: "28444555",
    nacimiento: "1988-11-02",
    sexo: "M",
    foto: silueta("#1e3a5f"),
  },
  {
    id: "camila",
    nombre: "Camila",
    apellido: "Ruiz",
    documento: "45123456",
    nacimiento: "2008-07-19",
    sexo: "F",
    foto: null,
  },
  {
    id: "diego",
    nombre: "Diego",
    apellido: "Fernández",
    documento: "32999888",
    nacimiento: "1999-01-30",
    sexo: "M",
    foto: silueta("#7f1d1d"),
  },
  {
    id: "elena",
    nombre: "Elena",
    apellido: "Soto",
    documento: "40222111",
    nacimiento: "2001-09-08",
    sexo: "F",
    foto: null,
  },
  {
    id: "facundo",
    nombre: "Facundo",
    apellido: "Méndez",
    documento: "51222333",
    nacimiento: "2012-04-21",
    sexo: "M",
    foto: null,
  },
];

/** PROTOTIPO: sobrevive a un cambio de variante. Se pierde al recargar. */
let memoria: { socios: Socio[]; ultimo: string } | null = null;

export function leerMemoria(): { socios: Socio[]; ultimo: string } {
  if (!memoria) {
    memoria = {
      socios: EJEMPLO.map((socio) => ({ ...socio })),
      ultimo: "lista de ejemplo, nada guardado",
    };
  }
  return memoria;
}

export function guardarMemoria(socios: Socio[], ultimo: string) {
  memoria = { socios, ultimo };
}

export function nombreCompleto(socio: { nombre: string; apellido: string }): string {
  return `${socio.apellido}, ${socio.nombre}`;
}

export function textoSexo(sexo: Sexo): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function fechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.split("-");
  return `${Number(dia)} ${MESES[Number(mes) - 1]} ${anio}`;
}

export function edadCumplida(iso: string, hoy = new Date()): number {
  const [anio, mes, dia] = iso.split("-").map(Number);
  let edad = hoy.getFullYear() - anio;
  const todaviaNo = hoy.getMonth() + 1 < mes || (hoy.getMonth() + 1 === mes && hoy.getDate() < dia);
  if (todaviaNo) edad -= 1;
  return edad;
}

function hoyIso(hoy = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

export function validarBorrador(
  borrador: Borrador,
  socios: Socio[],
): ErroresSocio {
  const errores: ErroresSocio = {};
  if (!borrador.nombre.trim()) errores.nombre = "Poné el nombre.";
  if (!borrador.apellido.trim()) errores.apellido = "Poné el apellido.";
  const documento = borrador.documento.trim();
  if (!documento) errores.documento = "Poné el documento.";
  else if (socios.some((socio) => socio.documento === documento)) {
    errores.documento = "Ya hay un socio con ese documento.";
  }
  if (!borrador.nacimiento) errores.nacimiento = "Poné la fecha de nacimiento.";
  else if (borrador.nacimiento > hoyIso()) errores.nacimiento = "La fecha no puede ser futura.";
  if (borrador.sexo !== "M" && borrador.sexo !== "F") {
    errores.sexo = "Elegí masculino o femenino.";
  }
  return errores;
}

export function hayErrores(errores: ErroresSocio): boolean {
  return Object.keys(errores).length > 0;
}

export type ResultadoCarga =
  | { ok: true; socio: Socio }
  | { ok: false; errores: ErroresSocio };

export function socioDesdeBorrador(borrador: Borrador): Socio {
  return {
    id: crypto.randomUUID(),
    nombre: borrador.nombre.trim(),
    apellido: borrador.apellido.trim(),
    documento: borrador.documento.trim(),
    nacimiento: borrador.nacimiento,
    sexo: borrador.sexo as Sexo,
    foto: borrador.foto,
  };
}

export function lineaEstado(socio: Socio): string {
  return `${nombreCompleto(socio)} · ${socio.documento} · ${socio.nacimiento} · ${textoSexo(socio.sexo)} · ${socio.foto ? "con foto" : "sin foto"}`;
}
