import { CLUB_EJEMPLO } from "@/dominio/mocks-redeseno";

export const CLUB = {
  ...CLUB_EJEMPLO,
  escudo: "/mocks/redeseno/escudo.svg",
};

export const PERSONAS = [
  {
    id: "p1",
    nombre: "Lucía Fernández",
    documento: "30111222",
    edad: 17,
    vinculo: "Jugadora · M16",
    foto: "/mocks/redeseno/perfil-lucia.svg",
    estado: null as string | null,
  },
  {
    id: "p2",
    nombre: "Mateo Ruiz",
    documento: "28999888",
    edad: 16,
    vinculo: "Jugador · M16",
    foto: "/mocks/redeseno/perfil-mateo.svg",
    estado: "Diferenciado",
  },
  {
    id: "p3",
    nombre: "Sofía Herrera",
    documento: "33444555",
    edad: 18,
    vinculo: "Staff · M16",
    foto: "/mocks/redeseno/perfil-sofia.svg",
    estado: null,
  },
  {
    id: "p4",
    nombre: "Tomás Díaz",
    documento: "27666777",
    edad: 17,
    vinculo: "Jugador · M16",
    foto: "/mocks/redeseno/perfil-tomas.svg",
    estado: "Reposo total",
  },
] as const;

export const SESIONES = [
  { id: "s1", titulo: "M16 · Entrenamiento", cuando: "Hoy 18:00", lugar: "Cancha 1" },
  { id: "s2", titulo: "M18 · Entrenamiento", cuando: "Mañana 19:30", lugar: "Cancha 2" },
  { id: "s3", titulo: "Plantel superior", cuando: "Sáb 10:00", lugar: "Cancha 1" },
] as const;

export const NAV = [
  "Inicio",
  "Club",
  "Sedes",
  "Deportes",
  "Personas",
  "Lesionados",
  "Admins",
] as const;
