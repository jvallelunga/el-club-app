import { redirect } from "next/navigation";

export default async function RedirigirRivalSuperAdmin({
  params,
}: {
  params: Promise<{ rivalId: string }>;
}) {
  const { rivalId } = await params;
  redirect(`/super-admin/clubes/no-afiliados/${rivalId}`);
}
