import { Timestamp } from "firebase-admin/firestore";
import type { CollectionName, Draft } from "./content-model";
import { AdminApiError, adminDb, adminRtdb, serializeFirestore } from "./firebase-admin";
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

export async function syncCommunityPolicy(id: string, data: Draft): Promise<void> {
  if (!id || /[.#$\[\]\/]/.test(id)) throw new ContentValidationError("Community document ID contains characters that Realtime Database cannot use.");
  const visibility = data.visibility;
  const postingRule = data.postingRule;
  if (!["public", "invitationOnly"].includes(String(visibility)) || !["adminOnly", "selectedMembers", "everyone"].includes(String(postingRule))) {
    throw new ContentValidationError("Community visibility and posting policy must be valid before syncing.");
  }
  try {
    await adminRtdb().ref(`communityPolicies/${id}`).set({ visibility, postingRule });
  } catch (error) {
    if (error instanceof AdminApiError) throw error;
    console.error("Realtime Database community-policy write failed", error);
    throw new AdminApiError(
      "Could not sync this community's policy to Realtime Database. Verify FIREBASE_DATABASE_URL and the service account's Realtime Database access.",
      503,
    );
  }
}

export async function removeCommunityPolicy(id: string): Promise<void> {
  if (!id || /[.#$\[\]\/]/.test(id)) throw new ContentValidationError("Community document ID contains characters that Realtime Database cannot use.");
  try {
    await adminRtdb().ref(`communityPolicies/${id}`).remove();
  } catch (error) {
    if (error instanceof AdminApiError) throw error;
    console.error("Realtime Database community-policy delete failed", error);
    throw new AdminApiError(
      "Could not remove this community's Realtime Database policy. Verify FIREBASE_DATABASE_URL and the service account's Realtime Database access.",
      503,
    );
  }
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
