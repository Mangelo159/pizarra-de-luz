import { EditorWithLogin } from "./BoardEditor";

// La pizarra se carga en el navegador con la sesión del equipo.
export const instant = false;

export default async function Page({ params }: PageProps<"/admin/[id]">) {
  const { id } = await params;
  return <EditorWithLogin id={id} />;
}
