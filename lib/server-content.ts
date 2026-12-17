import { Timestamp } from "firebase-admin/firestore";
import type { CollectionName, Draft } from "./content-model";
import { AdminApiError, adminDb, adminRtdb, serializeFirestore } from "./firebase-admin";
import { ContentValidationError, validateContent } from "./content-validation";

const allowed: CollectionName[] = ["articles", "schemes", "communities", "notices"];
const validVisibility = new Set(["public", "invitationOnly"]);
const validPostingRules = new Set(["adminOnly", "selectedMembers", "everyone"]);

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

/** Builds the RTDB access-policy write for one community. */
export function communityPolicyUpdate(id: string, data: Draft): Record<string, unknown> {
  if (!id || /[.#$\[\]\/]/.test(id)) throw new ContentValidationError("Community details are invalid.");
  const visibility = data.visibility;
  const postingRule = data.postingRule;
  if (!validVisibility.has(String(visibility)) || !validPostingRules.has(String(postingRule))) {
    throw new ContentValidationError("Community access settings are incomplete.");
  }
  return { [`communityPolicies/${id}`]: { visibility, postingRule } };
}

export async function syncCommunityPolicy(id: string, data: Draft): Promise<void> {
  const updates = communityPolicyUpdate(id, data);
  try {
    await adminRtdb().ref().update(updates);
  } catch (error) {
    if (error instanceof AdminApiError) throw error;
    console.error("Community access policy sync failed", error);
    throw new AdminApiError("Could not update this community’s access settings. Please try again or ask the site owner for help.", 503);
  }
}

export async function removeCommunityPolicy(id: string): Promise<void> {
  if (!id || /[.#$\[\]\/]/.test(id)) throw new ContentValidationError("Community details are invalid.");
  try {
    await adminRtdb().ref().update({ [`communityPolicies/${id}`]: null });
  } catch (error) {
    if (error instanceof AdminApiError) throw error;
    console.error("Community access policy cleanup failed", error);
    throw new AdminApiError("Could not remove this community’s access settings. Please try again or ask the site owner for help.", 503);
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
  if (!document.exists) throw new ContentValidationError("Choose an item that still exists in the directory.");
}

export function serializeRecord(id: string, data: Record<string, unknown>, collection: CollectionName) {
  const serialized = serializeFirestore(data) as Draft;
  if (typeof serialized.publishedAt === "string") serialized.publishedAt = serialized.publishedAt.slice(0, 10);
  if (collection === "communities") delete serialized.channels;
  return { id, ...serialized };
}

export function validationErrorResponse(error: unknown) {
  if (error instanceof ContentValidationError) return Response.json({ error: error.message }, { status: 400 });
  return null;
}
