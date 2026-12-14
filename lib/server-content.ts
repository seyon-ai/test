import { Timestamp } from "firebase-admin/firestore";
import type { CollectionName, Draft } from "./content-model";
import { adminDb, serializeFirestore } from "./firebase-admin";
import { ContentValidationError, validateContent } from "./content-validation";

const allowed: CollectionName[] = ["articles", "schemes", "communities", "notices"];
export function asCollectionName(value: string): CollectionName | null {
  return allowed.includes(value as CollectionName) ? value as CollectionName : null;
}

export function validateAndConvert(collection: CollectionName, value: unknown): Draft {
  const data = validateContent(collection, value);
  if (typeof data.publishedAt === "string") {
    data.publishedAt = Timestamp.fromDate(new Date(`${data.publishedAt}T00:00:00.000Z`));
  }
  if (collection === "communities") data.memberCount = Number(data.memberCount ?? 0);
  return data;
}

export async function validateReferences(collection: CollectionName, data: Draft): Promise<void> {
  if (collection !== "notices") return;
  const destination = data.destination as Record<string, unknown>;
  const collectionByType: Record<string, CollectionName> = {
    story: "articles",
    scheme: "schemes",
    community: "communities",
  };
  const target = collectionByType[String(destination.type)];
  const id = destination.id as string;
  const document = await adminDb().collection(target).doc(id).get();
  if (!document.exists) throw new ContentValidationError("The destination ID must match an existing article, scheme, or community.");
}

export function serializeRecord(id: string, data: Record<string, unknown>) {
  const serialized = serializeFirestore(data) as Draft;
  if (typeof serialized.publishedAt === "string") serialized.publishedAt = serialized.publishedAt.slice(0, 10);
  return { id, ...serialized };
}

export function validationErrorResponse(error: unknown) {
  if (error instanceof ContentValidationError) return Response.json({ error: error.message }, { status: 400 });
  return null;
}
