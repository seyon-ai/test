import { notFound } from "next/navigation";
import AdminEditorPage from "@/components/admin/AdminEditorPage";
import { collections, type CollectionName } from "@/lib/content-model";

type SearchParams = Promise<{ collection?: string | string[]; id?: string | string[] }>;

export default async function EditorRoute({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const collectionParam = Array.isArray(params.collection) ? params.collection[0] : params.collection;
  const recordId = Array.isArray(params.id) ? params.id[0] : params.id;
  const collection = collections.find((item) => item.id === collectionParam)?.id;
  if (!collection) notFound();
  return <AdminEditorPage collection={collection as CollectionName} initialRecordId={recordId || null} />;
}
