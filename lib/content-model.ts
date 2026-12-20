export type CollectionName = "articles" | "schemes" | "communities" | "notices";
export type Draft = Record<string, unknown>;

export type FieldSpec = {
  path: string;
  label: string;
  control?: "text" | "textarea" | "date" | "number" | "select" | "checkbox";
  options?: Array<{ value: string; label: string }>;
  wide?: boolean;
  hint?: string;
  readOnly?: boolean;
};

export const collections: Array<{ id: CollectionName; label: string; singular: string }> = [
  { id: "articles", label: "Articles", singular: "article" },
  { id: "schemes", label: "Schemes", singular: "scheme" },
  { id: "communities", label: "Communities", singular: "community" },
  { id: "notices", label: "Notices", singular: "notice" },
];

export const gramPanchayats = [
  { value: "neturpur", label: "Neturpur" },
  { value: "chiltore", label: "Chiltore" },
  { value: "goalbari", label: "Goalbari" },
  { value: "sarenga", label: "Sarenga" },
  { value: "bikrampur", label: "Bikrampur" },
  { value: "gargaria", label: "Gargaria" },
] as const;

const topics = [
  { value: "farming", label: "Agriculture" },
  { value: "culture", label: "Culture" },
  { value: "education", label: "Education" },
  { value: "environment", label: "Environment" },
  { value: "welfare", label: "Welfare" },
  { value: "pension", label: "Pension" },
  { value: "livelihood", label: "Livelihood" },
];
const localized = (field: string, label: string, control: "text" | "textarea" = "text"): FieldSpec[] => [
  { path: `${field}.en`, label: `${label} — English`, control, wide: control === "textarea" },
  { path: `${field}.bn`, label: `${label} — বাংলা`, control, wide: control === "textarea" },
];

export const fieldSpecs: Record<CollectionName, FieldSpec[]> = {
  articles: [
    { path: "topic", label: "Topic", control: "select", options: topics },
    { path: "publishedAt", label: "Publish date", control: "date" },
    ...localized("title", "Title"),
    ...localized("summary", "Summary", "textarea"),
    ...localized("body", "Body", "textarea"),
    ...localized("imageDescription", "Image description"),
    { path: "imageUrl", label: "Image URL", hint: "Upload an image to ImgBB below, or paste an HTTPS URL.", wide: true },
  ],
  schemes: [
    { path: "topic", label: "Topic", control: "select", options: topics },
    { path: "publishedAt", label: "Publish date", control: "date" },
    ...localized("name", "Name"),
    ...localized("summary", "Summary", "textarea"),
    ...localized("description", "Description", "textarea"),
    ...localized("budget", "Budget"),
    ...localized("eligibility", "Eligibility", "textarea"),
    ...localized("benefits", "Benefits", "textarea"),
    ...localized("documents", "Documents", "textarea"),
    ...localized("instructions", "Instructions", "textarea"),
    ...localized("office.name", "Office name"),
    ...localized("office.location", "Office location"),
    ...localized("schemeLocation.address", "Scheme location", "textarea"),
    { path: "schemeLocation.showMap", label: "Show a map in the app", control: "checkbox", hint: "Optional. Turn on to add an exact pin on the OpenFreeMap picker below." },
    { path: "schemeLocation.latitude", label: "Map latitude", control: "number" },
    { path: "schemeLocation.longitude", label: "Map longitude", control: "number" },
  ],
  communities: [
    { path: "topic", label: "Topic", control: "select", options: topics },
    { path: "visibility", label: "Visibility", control: "select", options: [
      { value: "public", label: "Public" }, { value: "invitationOnly", label: "Invitation only" },
    ] },
    { path: "postingRule", label: "Posting rule", control: "select", options: [
      { value: "adminOnly", label: "Admins only" }, { value: "selectedMembers", label: "Admins and selected members" }, { value: "everyone", label: "All members" },
    ] },
    { path: "memberCount", label: "Automatic member count", control: "number", readOnly: true, hint: "Synced automatically from live community memberships." },
    ...localized("name", "Name"),
    ...localized("description", "Description", "textarea"),
  ],
  notices: [
    { path: "type", label: "Notice type", control: "select", options: [
      { value: "announcement", label: "Announcement" }, { value: "government", label: "Government" }, { value: "community", label: "Community" },
    ] },
    { path: "publishedAt", label: "Publish date", control: "date" },
    { path: "destination.type", label: "Destination type", control: "select", options: [
      { value: "story", label: "Article" }, { value: "scheme", label: "Scheme" }, { value: "community", label: "Community" },
    ] },
    { path: "destination.id", label: "Link to content", control: "select", hint: "Choose the item this notice should open." },
    ...localized("title", "Title"),
    ...localized("body", "Body", "textarea"),
  ],
};

function locale() { return { en: "", bn: "" }; }
export function emptyDraft(collection: CollectionName): Draft {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  switch (collection) {
    case "articles": return { topic: "farming", publishedAt: today, title: locale(), summary: locale(), body: locale(), imageDescription: locale(), imageUrl: "" };
    case "schemes": return { topic: "welfare", publishedAt: today, name: locale(), summary: locale(), description: locale(), budget: locale(), eligibility: locale(), benefits: locale(), documents: locale(), instructions: locale(), gramPanchayats: ["all"], office: { name: locale(), location: locale() }, schemeLocation: { address: locale(), showMap: false, latitude: null, longitude: null } };
    case "communities": return { topic: "culture", visibility: "public", postingRule: "everyone", memberCount: 0, name: locale(), description: locale() };
    case "notices": return { type: "announcement", publishedAt: today, title: locale(), body: locale(), destination: { type: "story", id: "" } };
  }
}

export function getPath(draft: Draft, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined, draft);
}

export function setPath(draft: Draft, path: string, value: unknown): Draft {
  const copy = structuredClone(draft);
  const parts = path.split(".");
  let current = copy;
  for (const part of parts.slice(0, -1)) {
    if (!current[part] || typeof current[part] !== "object") current[part] = {};
    current = current[part] as Record<string, unknown>;
  }
  current[parts.at(-1)!] = value;
  return copy;
}

export function recordTitle(collection: CollectionName, record: Draft): string {
  const field = collection === "articles" || collection === "notices" ? "title" : "name";
  const value = record[field];
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const translated = value as Record<string, unknown>;
    if (typeof translated.en === "string" && translated.en.trim()) return translated.en;
    if (typeof translated.bn === "string" && translated.bn.trim()) return translated.bn;
  }
  return "Untitled record";
}
