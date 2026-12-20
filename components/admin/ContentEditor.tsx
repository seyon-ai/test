"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { adminRequest } from "@/lib/admin-request";
import SchemeMapPicker from "@/components/admin/SchemeMapPicker";
import {
  collections,
  emptyDraft,
  fieldSpecs,
  getPath,
  gramPanchayats,
  setPath,
  type CollectionName,
  type Draft,
} from "@/lib/content-model";

type Props = {
  collection: CollectionName;
  initial: Draft;
  editing: boolean;
  saving: boolean;
  status?: { text: string; type: "error" | "success" } | null;
  onClose: () => void;
  onSave: (draft: Draft) => Promise<void>;
};
type Choice = { id: string; label: string };
type LoadState = "idle" | "loading" | "ready" | "failed";

export default function ContentEditor({ collection, initial, editing, saving, status, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(collection), ...initial }));
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [localError, setLocalError] = useState("");
  const [destinations, setDestinations] = useState<Choice[]>([]);
  const [destinationLoadState, setDestinationLoadState] = useState<LoadState>("idle");
  const fields = useMemo(() => fieldSpecs[collection], [collection]);
  const collectionInfo = collections.find((item) => item.id === collection);
  const label = collectionInfo?.label ?? collection;
  const singular = collectionInfo?.singular ?? "record";
  const destinationType = collection === "notices" ? String(getPath(draft, "destination.type") ?? "") : "";
  const showSchemeMap = collection === "schemes" && getPath(draft, "schemeLocation.showMap") === true;
  const selectedPanchayats = Array.isArray(draft.gramPanchayats)
    ? draft.gramPanchayats.filter((value): value is string => typeof value === "string")
    : [];

  useEffect(() => {
    setDraft({ ...emptyDraft(collection), ...initial });
  }, [collection, initial]);

  useEffect(() => {
    let active = true;
    if (collection !== "notices" || !destinationType) {
      setDestinations([]);
      setDestinationLoadState("idle");
      return () => { active = false; };
    }

    setDestinationLoadState("loading");
    adminRequest(`/api/admin/notice-destinations?type=${encodeURIComponent(destinationType)}`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({})) as { items?: Choice[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not load destinations.");
        if (!active) return;
        setDestinations(data.items ?? []);
        setDestinationLoadState("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Notice destinations could not be loaded", error);
        setDestinations([]);
        setDestinationLoadState("failed");
      });
    return () => { active = false; };
  }, [collection, destinationType]);

  function update(path: string, value: unknown) {
    setDraft((current) => {
      let next = setPath(current, path, value);
      if (path === "destination.type") next = setPath(next, "destination.id", "");
      if (path === "schemeLocation.showMap" && value === false) {
        next = setPath(next, "schemeLocation.latitude", null);
        next = setPath(next, "schemeLocation.longitude", null);
      }
      return next;
    });
  }

  function choosePanchayat(value: string, checked: boolean) {
    if (value === "all") {
      update("gramPanchayats", checked ? ["all"] : []);
      return;
    }
    const selected = selectedPanchayats.filter((item) => item !== "all" && item !== value);
    if (checked) selected.push(value);
    update("gramPanchayats", selected);
  }

  async function uploadImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadMessage("");
    setLocalError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await adminRequest("/api/admin/upload", { method: "POST", body: form });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? "Image upload failed.");
      update("imageUrl", data.url);
      setUploadMessage("Image uploaded. Save the record to publish it.");
    } catch (error) {
      console.error("Article image upload failed", error);
      setLocalError(error instanceof Error ? error.message : "The image couldn’t be uploaded. Please try again.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");
    try {
      await onSave(draft);
    } catch (error) {
      console.error("Content save failed", error);
      setLocalError(error instanceof Error ? error.message : "Could not save this content.");
    }
  }

  const imageUrl = typeof draft.imageUrl === "string" ? draft.imageUrl : "";

  return (
    <main className="editor-page">
      <div className="editor-shell">
        <div className="editor-nav">
          <button className="button button-quiet" type="button" onClick={onClose}>← &nbsp; Back to {label}</button>
          <span className="small-label">Sarenga · Admin workspace</span>
        </div>
        <header className="editor-heading">
          <div className="eyebrow">{label} · Content editor</div>
          <h1 className="page-title">{editing ? `Edit ${singular}` : `Create ${singular}`}</h1>
          <p className="page-subtitle">Enter the details below. Saved content is published to the Sarenga app.</p>
        </header>
        {status && <div className={`notice ${status.type}`} role="status">{status.text}</div>}
        {localError && <div className="notice error" role="alert">{localError}</div>}
        {uploadMessage && <div className="notice success">{uploadMessage}</div>}
        <form className="editor-form" onSubmit={submit}>
          <div className="form-grid">
            {collection === "schemes" && <fieldset className="field wide gp-fieldset">
              <legend>Applicable Gram Panchayats</legend>
              <span className="field-hint">Choose one or more areas, or select All six for a block-wide scheme.</span>
              <label className="gp-check-option">
                <input type="checkbox" checked={selectedPanchayats.includes("all")} onChange={(event) => choosePanchayat("all", event.target.checked)} />
                <span>All six Gram Panchayats</span>
              </label>
              <div className="gp-check-grid">
                {gramPanchayats.map((panchayat) => <label className="gp-check-option" key={panchayat.value}>
                  <input type="checkbox" checked={selectedPanchayats.includes(panchayat.value)} onChange={(event) => choosePanchayat(panchayat.value, event.target.checked)} />
                  <span>{panchayat.label}</span>
                </label>)}
              </div>
            </fieldset>}

            {fields.map((field) => {
              if (collection === "schemes" && (field.path === "schemeLocation.latitude" || field.path === "schemeLocation.longitude") && !showSchemeMap) return null;
              const raw = getPath(draft, field.path);
              const value = raw === undefined || raw === null ? "" : String(raw);
              if (field.path === "destination.id") {
                const selected = destinations.some((item) => item.id === value);
                return <div className={`field${field.wide ? " wide" : ""}`} key={field.path}>
                  <label htmlFor={`field-${field.path}`}>{field.label}</label>
                  <select
                    id={`field-${field.path}`}
                    value={value}
                    onChange={(event) => update(field.path, event.target.value)}
                    disabled={destinationLoadState === "loading" || destinationLoadState === "failed"}
                    required
                  >
                    <option value="">{destinationLoadState === "loading" ? "Loading choices…" : "Choose content"}</option>
                    {value && !selected && <option value={value}>Previously selected content</option>}
                    {destinations.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                  {field.hint && <span className="field-hint">{field.hint}</span>}
                  {destinationLoadState === "failed" && <span className="field-hint">Couldn’t load choices. Change the destination type or try again later.</span>}
                </div>;
              }
              const isLatitude = field.path === "schemeLocation.latitude";
              const isLongitude = field.path === "schemeLocation.longitude";
              const isOptionalLocalizedText = field.path.endsWith(".en") || field.path.endsWith(".bn") || field.path === "imageUrl" || field.readOnly;
              return <div className={`field${field.wide ? " wide" : ""}`} key={field.path}>
                {field.control === "checkbox" ? <label className="editor-checkbox" htmlFor={`field-${field.path}`}>
                  <input id={`field-${field.path}`} type="checkbox" checked={raw === true} onChange={(event) => update(field.path, event.target.checked)} />
                  <span>{field.label}</span>
                </label> : <label htmlFor={`field-${field.path}`}>{field.label}</label>}
                {field.control === "textarea" ? <textarea id={`field-${field.path}`} value={value} onChange={(event) => update(field.path, event.target.value)} rows={4} />
                  : field.control === "select" ? <select id={`field-${field.path}`} value={value} onChange={(event) => update(field.path, event.target.value)} required>
                    {(field.options ?? []).map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                  </select>
                    : field.control === "checkbox" ? null : <input
                      id={`field-${field.path}`}
                      type={field.control ?? "text"}
                      value={value}
                      readOnly={field.readOnly}
                      aria-readonly={field.readOnly || undefined}
                      step={isLatitude || isLongitude ? "any" : undefined}
                      min={isLatitude ? -90 : isLongitude ? -180 : field.control === "number" ? 0 : undefined}
                      max={isLatitude ? 90 : isLongitude ? 180 : undefined}
                      onChange={(event) => {
                        if (!field.readOnly) update(field.path, field.control === "number" ? (event.target.value === "" ? null : Number(event.target.value)) : event.target.value);
                      }}
                      required={!isOptionalLocalizedText}
                    />}
                {field.hint && <span className="field-hint">{field.hint}</span>}
              </div>;
            })}

            {showSchemeMap && <div className="field wide">
              <label>Choose the exact map pin</label>
              <SchemeMapPicker
                latitude={typeof getPath(draft, "schemeLocation.latitude") === "number" ? getPath(draft, "schemeLocation.latitude") as number : null}
                longitude={typeof getPath(draft, "schemeLocation.longitude") === "number" ? getPath(draft, "schemeLocation.longitude") as number : null}
                onChange={(latitude, longitude) => {
                  update("schemeLocation.latitude", latitude);
                  update("schemeLocation.longitude", longitude);
                }}
              />
              <span className="field-hint">Click or tap the map to place the pin. You can fine-tune the latitude and longitude fields above.</span>
            </div>}

            {collection === "articles" && <div className="field wide">
              <label htmlFor="imgbb-file">Article image</label>
              <div className="upload-row">
                {imageUrl ? <img className="upload-preview" src={imageUrl} alt="Current article image preview" /> : <div className="upload-preview" aria-hidden="true" />}
                <input id="imgbb-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={uploadImage} disabled={uploading || saving} />
                {uploading && <span className="small-label">Uploading…</span>}
              </div>
              <span className="field-hint">Upload a JPEG, PNG, WebP, or GIF image (maximum 4 MB).</span>
            </div>}
          </div>
          <footer className="editor-form-foot">
            <span className="small-label">English and Bengali text are stored as localized fields.</span>
            <div className="foot-right"><button className="button button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="button button-primary" type="submit" disabled={saving || uploading}>{saving ? <><span className="spinner" /> Saving…</> : editing ? "Save changes" : `Create ${singular}`}</button></div>
          </footer>
        </form>
      </div>
    </main>
  );
}
