import { redirect } from "next/navigation";

export default function RedirigirNuevoRivalSuperAdmin() {
  redirect("/super-admin/clubes/nuevo-no-afiliado");
}
