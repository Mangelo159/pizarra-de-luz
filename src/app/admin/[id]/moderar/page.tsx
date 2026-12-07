import { ModerationWithLogin } from "./Moderation";

// La moderación se carga en el navegador con la sesión del equipo.
export const instant = false;

export default async function Page({ params }: PageProps<"/admin/[id]/moderar">) {
  const { id } = await params;
  return <ModerationWithLogin id={id} />;
}
