import { redirect } from "next/navigation";

/** Links guardados a /socios siguen funcionando: la pantalla vive en /personas. */
export default async function RedirigirSociosAPersonas({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/c/${slug}/personas`);
}
