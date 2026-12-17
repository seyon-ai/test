import type { CollectionName, Draft } from "./content-model";

export class ContentValidationError extends Error {}

const topics = new Set(["farming", "culture", "education", "environment", "welfare", "pension", "livelihood"]);
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown) => typeof value === "string" && value.trim().length > 0;
const validLocalized = (value: unknown) => typeof value === "string" ? isText(value) : isRecord(value) && (isText(value.en) || isText(value.bn));
const validDate = (value: unknown) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
};

export function validateContent(collection: CollectionName, input: unknown): Draft {
  if (!isRecord(input)) throw new ContentValidationError("Content must be a JSON object.");
  const data = structuredClone(input) as Draft;
  const errors: string[] = [];
  const localizedRequired = (key: string) => { if (!validLocalized(data[key])) errors.push(`${key} needs English or Bengali text.`); };

  if (collection === "articles") {
    if (!topics.has(String(data.topic))) errors.push("Choose a valid article topic.");
    if (!validDate(data.publishedAt)) errors.push("Enter a valid publish date.");
    localizedRequired("title"); localizedRequired("summary"); localizedRequired("body");
    if (data.imageUrl !== undefined && data.imageUrl !== null && data.imageUrl !== "" && (typeof data.imageUrl !== "string" || !data.imageUrl.startsWith("https://"))) errors.push("Image URL must use HTTPS.");
  } else if (collection === "schemes") {
    if (!topics.has(String(data.topic))) errors.push("Choose a valid scheme topic.");
    if (!validDate(data.publishedAt)) errors.push("Enter a valid publish date.");
    for (const key of ["name", "summary", "eligibility", "benefits", "documents", "instructions"]) localizedRequired(key);
    if (!isRecord(data.office) || !validLocalized(data.office.name) || !validLocalized(data.office.location)) errors.push("Office name and location are required in at least one language.");
  } else if (collection === "communities") {
    if (!topics.has(String(data.topic))) errors.push("Choose a valid community topic.");
    localizedRequired("name"); localizedRequired("description");
    if (!["public", "invitationOnly"].includes(String(data.visibility))) errors.push("Choose a valid visibility.");
    if (!["adminOnly", "selectedMembers", "everyone"].includes(String(data.postingRule))) errors.push("Choose a valid posting rule.");
    if (!Number.isInteger(Number(data.memberCount)) || Number(data.memberCount) < 0) errors.push("Member count must be a non-negative whole number.");
    delete data.channels;
  } else if (collection === "notices") {
    if (!["announcement", "government", "community"].includes(String(data.type))) errors.push("Choose a valid notice type.");
    if (!validDate(data.publishedAt)) errors.push("Enter a valid publish date.");
    localizedRequired("title"); localizedRequired("body");
    if (!isRecord(data.destination) || !["story", "scheme", "community"].includes(String(data.destination.type)) || !isText(data.destination.id)) errors.push("Choose a destination for this notice.");
  }

  if (errors.length) throw new ContentValidationError(errors.join(" "));
  return data;
}
