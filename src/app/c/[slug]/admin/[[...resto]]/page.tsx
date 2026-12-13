import { redirect } from "next/navigation";

/** La raíz del club es /c/<slug>. /admin quedó de más y redirige. */
export default async function RedirigirAdmin({
  params,
}: {
  params: Promise<{ slug: string; resto?: string[] }>;
}) {
  const { slug, resto } = await params;
  const cola = resto?.length ? `/${resto.join("/")}` : "";
  redirect(`/c/${slug}${cola}`);
}
