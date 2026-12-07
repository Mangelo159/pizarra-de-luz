import { notFound } from "next/navigation";
import LightScreen from "@/components/scene/LightScreen";
import { getBoard } from "@/lib/supabase";

// Se abre directo (QR o proyector) y la pizarra debe leerse fresca en cada visita.
export const instant = false;

export default async function Page({ params }: PageProps<"/pantalla/[slug]">) {
  const { slug } = await params;
  const board = await getBoard(slug);
  if (!board) notFound();
  return <LightScreen board={board} />;
}
