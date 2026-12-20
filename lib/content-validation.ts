import { gramPanchayats, type CollectionName, type Draft } from "./content-model";

export class ContentValidationError extends Error {}

const topics = new Set(["farming", "culture", "education", "environment", "welfare", "pension", "livelihood"]);
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown) => typeof value === "string" && value.trim().length > 0;
const validLocalized = (value: unknown) => typeof value === "string" ? isText(value) : isRecord(value) && (isText(value.en) || isText(value.bn));
const validOptionalLocalized = (value: unknown) => value === undefined || value === null || value === "" ||
  typeof value === "string" || (isRecord(value) && [value.en, value.bn].every((part) => part === undefined || typeof part === "string"));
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
    for (const key of ["name", "summary", "description"]) localizedRequired(key);
    for (const key of ["budget", "eligibility", "benefits", "documents", "instructions"]) {
      if (!validOptionalLocalized(data[key])) errors.push(`${key} must use English and Bengali text fields when provided.`);
    }
    if (data.office !== undefined && data.office !== null && !isRecord(data.office)) {
      errors.push("Office details must be an object.");
    } else if (isRecord(data.office)) {
      for (const key of ["name", "location"]) {
        if (!validOptionalLocalized(data.office[key])) errors.push(`Office ${key} must use English and Bengali text fields when provided.`);
      }
    }

    const selectedPanchayats = data.gramPanchayats;
    const validPanchayatIds = new Set<string>(gramPanchayats.map((item) => item.value));
    if (!Array.isArray(selectedPanchayats) || selectedPanchayats.length === 0 ||
        selectedPanchayats.some((item) => typeof item !== "string" || (item !== "all" && !validPanchayatIds.has(item))) ||
        (selectedPanchayats.includes("all") && selectedPanchayats.length !== 1)) {
      errors.push("Choose one or more valid Gram Panchayats, or choose All six.");
    }

    if (!isRecord(data.schemeLocation) || !validLocalized(data.schemeLocation.address)) {
      errors.push("Enter the scheme location in English or Bengali.");
    } else if (typeof data.schemeLocation.showMap !== "boolean") {
      errors.push("Choose whether this scheme should include a map.");
    } else if (data.schemeLocation.showMap) {
      const latitude = data.schemeLocation.latitude;
      const longitude = data.schemeLocation.longitude;
      if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        errors.push("Set a valid pin on the map before saving.");
      }
    }
  } else if (collection === "communities") {
    if (!topics.has(String(data.topic))) errors.push("Choose a valid community topic.");
    localizedRequired("name"); localizedRequired("description");
    if (!["public", "invitationOnly"].includes(String(data.visibility))) errors.push("Choose a valid visibility.");
    if (!["adminOnly", "selectedMembers", "everyone"].includes(String(data.postingRule))) errors.push("Choose a valid posting rule.");
    delete data.memberCount;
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
