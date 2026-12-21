import { redirect } from "next/navigation";

export default function RedirigirNuevoClubNoAfiliado() {
  redirect("/super-admin/clubes/nuevo-no-afiliado");
}
