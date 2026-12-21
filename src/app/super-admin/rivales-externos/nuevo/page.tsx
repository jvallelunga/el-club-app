import { redirect } from "next/navigation";

export default function RedirigirNuevoRivalSuperAdmin() {
  redirect("/super-admin/clubes/no-afiliados/nuevo");
}
