"use client";

import { ChangeEvent, FormEvent, useMemo, useState } from "react";
import { adminRequest } from "@/lib/admin-request";
import { collections, emptyDraft, fieldSpecs, getPath, setPath, type CollectionName, type Draft } from "@/lib/content-model";

type Props = {
  collection: CollectionName;
  recordId?: string | null;
  initial: Draft;
  editing: boolean;
  saving: boolean;
  status?: { text: string; type: "error" | "success" } | null;
  onClose: () => void;
  onSave: (draft: Draft) => Promise<void>;
};

export default function ContentEditor({ collection, recordId, initial, editing, saving, status, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(collection), ...initial }));
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [localError, setLocalError] = useState("");
  const fields = useMemo(() => fieldSpecs[collection], [collection]);
  const collectionInfo = collections.find((item) => item.id === collection);
  const label = collectionInfo?.label ?? collection;
  const singular = collectionInfo?.singular ?? "record";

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
    try {
      await onSave(draft);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Could not save this record.");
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
          {recordId && <div className="editor-document-id">Document ID: <code>{recordId}</code></div>}
        </header>
        {status && <div className={`notice ${status.type}`} role="status">{status.text}</div>}
        {localError && <div className="notice error" role="alert">{localError}</div>}
        {uploadMessage && <div className="notice success">{uploadMessage}</div>}
        <form className="editor-form" onSubmit={submit}>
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
              <span className="field-hint">The ImgBB API key stays on the server. Supported formats: JPEG, PNG, WebP, GIF; max 4 MB.</span>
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
