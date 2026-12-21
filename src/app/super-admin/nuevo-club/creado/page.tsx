import { redirect } from "next/navigation";

export default async function RedirigirClubCreado({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const params = await searchParams;
  const slug = params.slug ? `?slug=${encodeURIComponent(params.slug)}` : "";
  redirect(`/super-admin/clubes/nuevo/creado${slug}`);
}
