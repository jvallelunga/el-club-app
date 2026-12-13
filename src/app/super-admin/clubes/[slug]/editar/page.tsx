import { redirect } from "next/navigation";

/** La ficha del club es /super-admin/clubes/<slug>. /editar quedó de más. */
export default async function RedirigirEditarClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/super-admin/clubes/${slug}`);
}
