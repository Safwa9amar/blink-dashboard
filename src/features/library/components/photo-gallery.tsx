"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, DashIcon, fInput } from "@/components/ui";
import type { TFn } from "../data";

// Product photo gallery: a grid of tiles (photos[0] is the cover) with hover
// actions (set-as-cover, remove), a dashed "add" tile that opens a multi-file
// picker, and a URL-paste row. A copied image pasted anywhere on the page
// (⌘V / Ctrl+V) uploads like a picked file. Fully controlled via `photos` / `onChange`.
// Photos upload straight to Supabase Storage through `onUpload` (signed URL).
export function PhotoGallery({
  t,
  photos,
  max,
  onChange,
  onUpload,
  studioHref,
}: {
  t: TFn;
  photos: string[];
  max: number;
  onChange: (next: string[]) => void;
  onUpload: (file: File) => Promise<string>;
  /** Link to open a photo in the Image studio; null for photos not saved on the product yet. */
  studioHref?: (src: string) => string | null;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const urlRef = useRef<HTMLInputElement>(null);

  const room = max - photos.length;
  const canAdd = room > 0;

  async function addFiles(list: File[]) {
    const files = list.slice(0, room);
    if (!files.length) return;
    setErr(null);
    setBusy(true);
    try {
      const uploaded: string[] = [];
      for (const f of files) uploaded.push(await onUpload(f));
      onChange([...photos, ...uploaded]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    void addFiles(files);
  }

  // Paste a copied image (screenshot, "Copy image" in a browser, a file from
  // Finder). Inside a text field we only take it when the clipboard holds no
  // text, so pasting text that comes with an image still pastes the text.
  const addFilesRef = useRef(addFiles);
  useEffect(() => {
    addFilesRef.current = addFiles;
  });
  useEffect(() => {
    if (!canAdd) return;
    function onPaste(e: ClipboardEvent) {
      if (busy || !e.clipboardData) return;
      const images = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
      if (!images.length) return;
      const el = e.target as HTMLElement | null;
      const editable =
        !!el && el !== urlRef.current && (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA");
      if (editable && e.clipboardData.getData("text/plain").trim()) return;
      e.preventDefault();
      void addFilesRef.current(
        images.map((f, i) => {
          const ext = f.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
          return new File([f], `pasted-${Date.now()}-${i}.${ext}`, { type: f.type });
        }),
      );
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [canAdd, busy]);

  const removeAt = (i: number) => onChange(photos.filter((_, idx) => idx !== i));
  const makeCover = (i: number) => onChange([photos[i], ...photos.filter((_, idx) => idx !== i)]);
  const addUrl = () => {
    const u = url.trim();
    if (u && canAdd) {
      onChange([...photos, u]);
      setUrl("");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2.5">
        {photos.map((src, i) => (
          <div
            key={`${i}-${src}`}
            className="group relative w-[88px] h-[88px] rounded-xl overflow-hidden border border-border bg-muted shrink-0"
          >
            <img src={src} alt="" className="w-full h-full object-cover" />
            {i === 0 && (
              <span className="absolute top-1 start-1 bg-primary text-white text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full">
                {t("form.cover")}
              </span>
            )}
            <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity">
              {i !== 0 && (
                <button
                  type="button"
                  onClick={() => makeCover(i)}
                  aria-label={t("form.make_cover")}
                  title={t("form.make_cover")}
                  className="w-7 h-7 rounded-lg bg-white/90 text-text inline-flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                >
                  <DashIcon name="star" className="w-3.5 h-3.5" />
                </button>
              )}
              {studioHref?.(src) && (
                <Link
                  href={studioHref(src)!}
                  aria-label={t("studio.edit_in_studio")}
                  title={t("studio.edit_in_studio")}
                  className="w-7 h-7 rounded-lg bg-white/90 text-primary inline-flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                >
                  <DashIcon name="sparkles" className="w-3.5 h-3.5" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => removeAt(i)}
                aria-label={t("form.remove")}
                title={t("form.remove")}
                className="w-7 h-7 rounded-lg bg-white/90 text-danger inline-flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
              >
                <DashIcon name="trash" className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}

        {canAdd && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="w-[88px] h-[88px] rounded-xl border-2 border-dashed border-border text-subtext inline-flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer hover:border-primary hover:text-primary hover:bg-soft-pink/40 disabled:opacity-60 disabled:cursor-wait shrink-0"
          >
            {busy ? (
              <span className="w-5 h-5 rounded-full border-2 border-border border-t-primary animate-spin" />
            ) : (
              <>
                <DashIcon name="image" className="w-5 h-5" />
                <span className="text-[11px] font-semibold">{t("form.add_photo")}</span>
              </>
            )}
          </button>
        )}
      </div>

      {photos.length === 0 && !busy && (
        <p className="text-[12px] text-subtext mt-2.5">{t("form.no_photos", { max })}</p>
      )}

      {canAdd && (
        <div className="flex gap-2 mt-3">
          <input
            ref={urlRef}
            className={fInput}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addUrl();
              }
            }}
            placeholder={t("form.paste_url")}
          />
          <Button type="button" variant="secondary" size="sm" onClick={addUrl} disabled={!url.trim()} className="shrink-0">
            {t("form.add")}
          </Button>
        </div>
      )}

      {err && <p className="text-danger text-xs mt-2">{err}</p>}
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onPick} />
    </div>
  );
}
