import { redirect } from "next/navigation";

export default async function RedirigirRivalClub({
  params,
}: {
  params: Promise<{ slug: string; rivalId: string }>;
}) {
  const { slug, rivalId } = await params;
  redirect(`/c/${slug}/clubes-no-afiliados/${rivalId}`);
}
