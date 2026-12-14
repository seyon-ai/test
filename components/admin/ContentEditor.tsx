"use client";

import { ChangeEvent, FormEvent, useMemo, useState } from "react";
import { adminRequest } from "@/lib/admin-request";
import { emptyDraft, fieldSpecs, getPath, setPath, type CollectionName, type Draft } from "@/lib/content-model";

type Props = {
  collection: CollectionName;
  initial: Draft;
  editing: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (draft: Draft) => Promise<void>;
};

export default function ContentEditor({ collection, initial, editing, saving, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(collection), ...initial }));
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [localError, setLocalError] = useState("");
  const fields = useMemo(() => fieldSpecs[collection], [collection]);

  function update(path: string, value: unknown) { setDraft((current) => setPath(current, path, value)); }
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
      setUploadMessage("Image uploaded. Save the record to publish its URL.");
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");
    await onSave(draft);
  }

  const imageUrl = typeof draft.imageUrl === "string" ? draft.imageUrl : "";

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
        <header className="modal-head">
          <div><div className="eyebrow">{collection}</div><h2 className="modal-title" id="editor-title">{editing ? "Edit record" : "Create record"}</h2></div>
          <button className="button button-quiet" type="button" onClick={onClose} aria-label="Close editor">✕</button>
        </header>
        <form onSubmit={submit}>
          <div className="modal-body">
            {localError && <div className="notice error" role="alert">{localError}</div>}
            {uploadMessage && <div className="notice success">{uploadMessage}</div>}
            <div className="form-grid">
              {fields.map((field) => {
                const raw = getPath(draft, field.path);
                const value = raw === undefined || raw === null ? "" : String(raw);
                return <div className={`field${field.wide ? " wide" : ""}`} key={field.path}>
                  <label htmlFor={`field-${field.path}`}>{field.label}</label>
                  {field.control === "textarea" ? <textarea id={`field-${field.path}`} value={value} onChange={(e) => update(field.path, e.target.value)} rows={4} />
                    : field.control === "select" ? <select id={`field-${field.path}`} value={value} onChange={(e) => update(field.path, e.target.value)} required>
                      {(field.options ?? []).map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                    </select>
                    : <input id={`field-${field.path}`} type={field.control ?? "text"} value={value} onChange={(e) => update(field.path, field.control === "number" ? Number(e.target.value) : e.target.value)} min={field.control === "number" ? 0 : undefined} required={field.path !== "imageUrl" && field.path !== "imageDescription.en" && field.path !== "imageDescription.bn" && !field.path.endsWith(".en") && !field.path.endsWith(".bn")} />}
                  {field.hint && <span className="field-hint">{field.hint}</span>}
                </div>;
              })}
              {collection === "articles" && <div className="field wide">
                <label htmlFor="imgbb-file">Article image · ImgBB</label>
                <div className="upload-row">
                  {imageUrl ? <img className="upload-preview" src={imageUrl} alt="Current article image preview" /> : <div className="upload-preview" aria-hidden="true" />}
                  <input id="imgbb-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={uploadImage} disabled={uploading || saving} />
                  {uploading && <span className="small-label">Uploading securely…</span>}
                </div>
                <span className="field-hint">The ImgBB API key stays on the server. Supported formats: JPEG, PNG, WebP, GIF; max 4 MB for Vercel serverless uploads.</span>
              </div>}
            </div>
          </div>
          <footer className="modal-foot">
            <span className="small-label">English and Bengali text are stored as localized fields.</span>
            <div className="foot-right"><button className="button button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="button button-primary" type="submit" disabled={saving || uploading}>{saving ? <><span className="spinner" /> Saving…</> : editing ? "Save changes" : "Create record"}</button></div>
          </footer>
        </form>
      </section>
    </div>
  );
}
