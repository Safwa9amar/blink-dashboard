"use client";

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Card, DashIcon, Toggle, fInput } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import {
  createLibraryUploadUrl,
  saveStudioPhoto,
  searchLibraryProducts,
} from "@/app/d/library/action";
import { MAX_PRODUCT_PHOTOS, pickLang, type LibraryProduct, type TFn } from "../data";
import {
  STUDIO_DEFAULTS,
  STUDIO_GRADIENTS,
  adjust,
  blobToCanvas,
  canvasToBlob,
  compose,
  hasAdjustments,
  isMostlyEmpty,
  removeBackground,
  trimTransparent,
  type StudioSettings,
} from "../studio";

// The dashboard subdomain rewrites /library/* → /d/library/*; on a bare /d URL
// (local dev) the path already carries /d.
function studioUrl(path: string): string {
  const p = window.location.pathname;
  const onD = p === "/d" || p.startsWith("/d/");
  return `${onD ? "/d" : ""}/library/studio/${path}`;
}

const CHECKER = {
  background:
    "repeating-conic-gradient(var(--muted) 0 25%, transparent 0 50%) 0 0 / 20px 20px",
};

type Busy = null | "loading" | "removing" | "saving";

/**
 * Image studio: open a product photo (or any image), cut the product out of its
 * background, put it on a clean one, tune it, and save it back to the product.
 * All editing happens in the browser; only the saved result is uploaded.
 */
export function ImageStudio({
  t,
  initialProduct,
  initialPhoto,
}: {
  t: TFn;
  initialProduct: LibraryProduct | null;
  initialPhoto: number;
}) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);

  const [product, setProduct] = useState(initialProduct);
  // Which of the product's photos is open; null = an image picked from the computer.
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null);
  const [bgImage, setBgImage] = useState<HTMLCanvasElement | null>(null);
  const [settings, setSettings] = useState<StudioSettings>(STUDIO_DEFAULTS);
  const [showOriginal, setShowOriginal] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const set = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const open = useCallback((canvas: HTMLCanvasElement, index: number | null) => {
    setSource(canvas);
    setCutout(null);
    setSettings(STUDIO_DEFAULTS);
    setShowOriginal(false);
    setPhotoIndex(index);
    setNotice(null);
  }, []);

  const loadProductPhoto = useCallback(
    async (productId: string, index: number) => {
      setError(null);
      setBusy("loading");
      try {
        const res = await fetch(studioUrl(`image?product=${encodeURIComponent(productId)}&i=${index}`), {
          credentials: "include",
        });
        if (!res.ok) throw new Error(t("studio.load_failed"));
        open(await blobToCanvas(await res.blob()), index);
      } catch (e) {
        setError(e instanceof Error ? e.message : t("studio.load_failed"));
      } finally {
        setBusy(null);
      }
    },
    [open, t],
  );

  const loadFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      setBusy("loading");
      try {
        open(await blobToCanvas(file), null);
      } catch {
        setError(t("studio.not_an_image"));
      } finally {
        setBusy(null);
      }
    },
    [open, t],
  );

  // Open the photo the page was linked with.
  useEffect(() => {
    if (!initialProduct?.photos.length) return;
    const index = initialPhoto < initialProduct.photos.length ? initialPhoto : 0;
    // Deferred a tick so a remount (dev StrictMode) cancels the first request.
    const timer = setTimeout(() => void loadProductPhoto(initialProduct.id, index), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The subject with the tuning applied (recomputed only when a tuning value changes).
  const base = cutout ?? source;
  const { autoLevels, brightness, contrast, saturation, sharpen } = settings;
  const subject = useMemo(
    () =>
      base
        ? adjust(base, { ...STUDIO_DEFAULTS, autoLevels, brightness, contrast, saturation, sharpen })
        : null,
    [base, autoLevels, brightness, contrast, saturation, sharpen],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source || !subject) return;
    const frame = requestAnimationFrame(() => {
      if (showOriginal) {
        canvas.width = source.width;
        canvas.height = source.height;
        canvas.getContext("2d")!.drawImage(source, 0, 0);
        return;
      }
      compose(canvas, subject, settings, {
        cutout: !!cutout,
        bgImage,
        bgImageSize: bgImage ? { w: bgImage.width, h: bgImage.height } : null,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [source, subject, cutout, settings, bgImage, showOriginal]);

  async function onRemoveBackground() {
    if (!source) return;
    setError(null);
    setNotice(null);
    setProgress(0);
    setBusy("removing");
    try {
      const result = await removeBackground(await canvasToBlob(source, "image/png"), setProgress);
      if (isMostlyEmpty(result)) {
        setError(t("studio.nothing_found"));
        return;
      }
      setCutout(trimTransparent(result));
      setShowOriginal(false);
      setSettings((s) => ({ ...s, square: true, scale: 86, shadow: true }));
    } catch {
      setError(t("studio.remove_failed"));
    } finally {
      setBusy(null);
    }
  }

  // Renders the final picture off-screen (so "show original" never leaks into a save).
  async function renderResult(): Promise<Blob> {
    if (!subject) throw new Error(t("studio.load_failed"));
    const out = document.createElement("canvas");
    compose(out, subject, settings, {
      cutout: !!cutout,
      bgImage,
      bgImageSize: bgImage ? { w: bgImage.width, h: bgImage.height } : null,
    });
    const transparent = settings.bg === "transparent" || (settings.bg === "image" && !bgImage);
    return canvasToBlob(out, transparent ? "image/png" : "image/webp", 0.9);
  }

  async function onSave(mode: "replace" | "add") {
    if (!product) return;
    setError(null);
    setNotice(null);
    setBusy("saving");
    try {
      const blob = await renderResult();
      const ext = blob.type === "image/webp" ? "webp" : "png";
      const { path, token, error: urlError } = await createLibraryUploadUrl(ext);
      if (urlError || !path || !token) throw new Error(urlError ?? t("studio.save_failed"));
      const supabase = createClient();
      const { error: upError } = await supabase.storage
        .from("library")
        .uploadToSignedUrl(path, token, blob, { contentType: blob.type });
      if (upError) throw new Error(upError.message);
      const url = supabase.storage.from("library").getPublicUrl(path).data.publicUrl;

      const replacing = mode === "replace" && photoIndex !== null;
      const res = await saveStudioPhoto(product.id, url, replacing ? photoIndex : null);
      if (res.error || !res.photos) throw new Error(res.error ?? t("studio.save_failed"));
      setProduct({ ...product, photos: res.photos });
      setPhotoIndex(replacing ? photoIndex : res.photos.length - 1);
      setNotice(replacing ? t("studio.saved_replaced") : t("studio.saved_added"));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("studio.save_failed"));
    } finally {
      setBusy(null);
    }
  }

  async function onDownload() {
    setError(null);
    try {
      const blob = await renderResult();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `product-photo.${blob.type === "image/webp" ? "webp" : "png"}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("studio.save_failed"));
    }
  }

  async function onPickBackground(file: File | undefined) {
    if (!file) return;
    try {
      setBgImage(await blobToCanvas(file));
      set("bg", "image");
    } catch {
      setError(t("studio.not_an_image"));
    }
  }

  const working = busy !== null;
  const tuned = hasAdjustments(settings);
  const photosFull = !!product && product.photos.length >= MAX_PRODUCT_PHOTOS;
  const swatch = (on: boolean) =>
    `w-9 h-9 rounded-lg border shrink-0 cursor-pointer transition-shadow inline-flex items-center justify-center ${
      on ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-subtext"
    }`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start">
      {/* ── Stage ── */}
      <div className="space-y-5 min-w-0">
        <Card padding={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 border-b border-border">
            {product ? (
              <div className="flex items-center gap-2.5 min-w-0 me-auto">
                <span className="w-8 h-8 rounded-lg bg-soft-pink text-primary inline-flex items-center justify-center shrink-0">
                  <DashIcon name="package" className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-text truncate">
                    {pickLang(product.name, "en") || t("pv.name")}
                  </div>
                  <Link href="/library/studio" className="text-xs text-subtext hover:text-primary transition-colors">
                    {t("studio.change_product")}
                  </Link>
                </div>
              </div>
            ) : (
              <span className="text-[13px] text-subtext me-auto">{t("studio.no_product")}</span>
            )}
            {source && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon="eye"
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal((v) => !v)}
                disabled={working}
              >
                {showOriginal ? t("studio.show_edit") : t("studio.show_original")}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon="image"
              onClick={() => fileRef.current?.click()}
              disabled={working}
            >
              {t("studio.open_image")}
            </Button>
          </div>

          <div
            className="relative flex items-center justify-center min-h-[420px] p-6"
            style={CHECKER}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!working) void loadFile(e.dataTransfer.files[0]);
            }}
          >
            {source ? (
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[520px] w-auto h-auto rounded-lg shadow-lg"
                aria-label={t("studio.preview")}
              />
            ) : (
              !working && <StudioEmpty t={t} hasProduct={!!product} onOpen={() => fileRef.current?.click()} />
            )}

            {working && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/75 backdrop-blur-sm">
                <span className="w-7 h-7 rounded-full border-2 border-border border-t-primary animate-spin" />
                <span className="text-[13px] font-semibold text-text">
                  {busy === "removing"
                    ? progress > 0 && progress < 1
                      ? t("studio.downloading_model", { percent: Math.round(progress * 100) })
                      : t("studio.removing")
                    : busy === "saving"
                      ? t("studio.saving")
                      : t("studio.loading")}
                </span>
                {busy === "removing" && (
                  <span className="text-xs text-subtext max-w-[300px] text-center">{t("studio.removing_hint")}</span>
                )}
              </div>
            )}
          </div>

          {product && product.photos.length > 0 && (
            <div className="flex items-center gap-2 px-4 py-3 border-t border-border overflow-x-auto">
              {product.photos.map((src, i) => (
                <button
                  key={`${i}-${src}`}
                  type="button"
                  disabled={working}
                  onClick={() => void loadProductPhoto(product.id, i)}
                  aria-label={t("studio.open_photo", { n: i + 1 })}
                  aria-pressed={photoIndex === i}
                  className={`relative w-14 h-14 rounded-lg overflow-hidden border bg-muted shrink-0 cursor-pointer disabled:cursor-wait ${
                    photoIndex === i ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-subtext"
                  }`}
                >
                  <img src={src} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </Card>

        {error && (
          <p role="alert" className="text-danger text-[13px]">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-success text-[13px] inline-flex items-center gap-1.5">
            <DashIcon name="check" className="w-4 h-4" />
            {notice}
          </p>
        )}

        {!product && <ProductPicker t={t} />}
      </div>

      {/* ── Controls ── */}
      <div className={`space-y-5 lg:sticky lg:top-4 ${source ? "" : "opacity-50 pointer-events-none"}`} aria-hidden={!source}>
        <Card title={t("studio.background")}>
          {cutout ? (
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className="text-[13px] text-success font-semibold inline-flex items-center gap-1.5">
                <DashIcon name="check" className="w-4 h-4" />
                {t("studio.removed")}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                icon="undo"
                disabled={working}
                onClick={() => {
                  setCutout(null);
                  setSettings((s) => ({ ...s, square: false, scale: 100, shadow: false }));
                }}
              >
                {t("studio.restore")}
              </Button>
            </div>
          ) : (
            <>
              <Button
                type="button"
                icon="sparkles"
                className="w-full mb-2"
                onClick={onRemoveBackground}
                disabled={working || !source}
              >
                {t("studio.remove_background")}
              </Button>
              <p className="text-xs text-subtext mb-4">{t("studio.remove_hint")}</p>
            </>
          )}

          <div className="text-xs font-semibold text-subtext mb-2">{t("studio.new_background")}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => set("bg", "transparent")}
              aria-label={t("studio.bg.transparent")}
              title={t("studio.bg.transparent")}
              aria-pressed={settings.bg === "transparent"}
              className={swatch(settings.bg === "transparent")}
              style={{ background: "repeating-conic-gradient(var(--border) 0 25%, var(--card) 0 50%) 0 0 / 12px 12px" }}
            />
            <button
              type="button"
              onClick={() => set("bg", "white")}
              aria-label={t("studio.bg.white")}
              title={t("studio.bg.white")}
              aria-pressed={settings.bg === "white"}
              className={swatch(settings.bg === "white")}
              style={{ background: "#ffffff" }}
            />
            {STUDIO_GRADIENTS.map(([top, bottom], i) => {
              const on = settings.bg === "gradient" && settings.gradient === i;
              return (
                <button
                  key={top + bottom}
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, bg: "gradient", gradient: i }))}
                  aria-label={t("studio.bg.gradient", { n: i + 1 })}
                  title={t("studio.bg.gradient", { n: i + 1 })}
                  aria-pressed={on}
                  className={swatch(on)}
                  style={{ background: `linear-gradient(${top}, ${bottom})` }}
                />
              );
            })}
            <label
              className={`${swatch(settings.bg === "color")} relative overflow-hidden`}
              title={t("studio.bg.color")}
              style={{ background: settings.color }}
            >
              <DashIcon name="pencil" className="w-3.5 h-3.5 text-white mix-blend-difference" />
              <input
                type="color"
                value={settings.color}
                onChange={(e) => setSettings((s) => ({ ...s, bg: "color", color: e.target.value }))}
                onClick={() => set("bg", "color")}
                aria-label={t("studio.bg.color")}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() => (bgImage ? set("bg", "image") : bgFileRef.current?.click())}
              aria-label={t("studio.bg.image")}
              title={t("studio.bg.image")}
              aria-pressed={settings.bg === "image"}
              className={`${swatch(settings.bg === "image")} text-subtext`}
            >
              <DashIcon name="image" className="w-4 h-4" />
            </button>
          </div>
          {settings.bg === "image" && bgImage && (
            <button
              type="button"
              onClick={() => bgFileRef.current?.click()}
              className="text-xs text-primary font-semibold mt-2.5 cursor-pointer"
            >
              {t("studio.change_bg_image")}
            </button>
          )}
          {!cutout && <p className="text-xs text-subtext mt-3">{t("studio.bg_hint")}</p>}
        </Card>

        <Card title={t("studio.layout")}>
          <Row label={t("studio.square")} hint={t("studio.square_hint")}>
            <Toggle on={settings.square} onClick={() => set("square", !settings.square)} label={t("studio.square")} />
          </Row>
          <Slider
            label={t("studio.size")}
            value={settings.scale}
            min={40}
            max={100}
            suffix="%"
            onChange={(v) => set("scale", v)}
          />
          <Row label={t("studio.shadow")} hint={cutout ? undefined : t("studio.shadow_hint")}>
            <Toggle
              on={settings.shadow && !!cutout}
              onClick={() => set("shadow", !settings.shadow)}
              label={t("studio.shadow")}
              disabled={!cutout}
            />
          </Row>
        </Card>

        <Card
          title={t("studio.enhance")}
          action={
            tuned ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                icon="undo"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    autoLevels: false,
                    brightness: 0,
                    contrast: 0,
                    saturation: 0,
                    sharpen: 0,
                  }))
                }
              >
                {t("studio.reset")}
              </Button>
            ) : undefined
          }
        >
          <Button
            type="button"
            variant={settings.autoLevels ? "outline" : "secondary"}
            icon="sparkles"
            className="w-full mb-4"
            aria-pressed={settings.autoLevels}
            onClick={() =>
              setSettings((s) =>
                s.autoLevels
                  ? { ...s, autoLevels: false, saturation: 0, sharpen: 0 }
                  : { ...s, autoLevels: true, saturation: 12, sharpen: 30 },
              )
            }
          >
            {t("studio.auto_enhance")}
          </Button>
          <Slider label={t("studio.brightness")} value={settings.brightness} min={-100} max={100} onChange={(v) => set("brightness", v)} />
          <Slider label={t("studio.contrast")} value={settings.contrast} min={-100} max={100} onChange={(v) => set("contrast", v)} />
          <Slider label={t("studio.saturation")} value={settings.saturation} min={-100} max={100} onChange={(v) => set("saturation", v)} />
          <Slider label={t("studio.sharpen")} value={settings.sharpen} min={0} max={100} onChange={(v) => set("sharpen", v)} last />
        </Card>

        <Card title={t("studio.save")}>
          {product ? (
            <div className="space-y-2">
              {photoIndex !== null && (
                <Button type="button" className="w-full" icon="check" onClick={() => onSave("replace")} disabled={working}>
                  {t("studio.replace_photo")}
                </Button>
              )}
              <Button
                type="button"
                variant={photoIndex === null ? "primary" : "secondary"}
                className="w-full"
                icon="plus"
                onClick={() => onSave("add")}
                disabled={working || photosFull}
              >
                {t("studio.add_photo")}
              </Button>
              {photosFull && <p className="text-xs text-subtext">{t("studio.photos_full", { max: MAX_PRODUCT_PHOTOS })}</p>}
            </div>
          ) : (
            <p className="text-xs text-subtext mb-1">{t("studio.save_hint")}</p>
          )}
          <Button type="button" variant="secondary" className="w-full mt-2" icon="download" onClick={onDownload} disabled={working}>
            {t("studio.download")}
          </Button>
        </Card>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void loadFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={bgFileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void onPickBackground(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function StudioEmpty({ t, hasProduct, onOpen }: { t: TFn; hasProduct: boolean; onOpen: () => void }) {
  return (
    <div className="flex flex-col items-center text-center gap-3 bg-card border border-border rounded-2xl px-8 py-9 max-w-sm">
      <span className="w-11 h-11 rounded-full bg-soft-pink text-primary inline-flex items-center justify-center">
        <DashIcon name="sparkles" className="w-5 h-5" />
      </span>
      <div className="text-sm font-semibold text-text">{t("studio.empty_title")}</div>
      <p className="text-[13px] text-subtext">{hasProduct ? t("studio.empty_no_photos") : t("studio.empty_body")}</p>
      <Button type="button" variant="secondary" size="sm" icon="image" onClick={onOpen}>
        {t("studio.open_image")}
      </Button>
    </div>
  );
}

// Search the catalog and open a product in the studio (a navigation, so the
// choice is in the URL and survives a reload).
function ProductPicker({ t }: { t: TFn }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<LibraryProduct[] | null>(null);
  const [searching, setSearching] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    const term = q.trim();
    const id = ++latest.current;
    const timer = setTimeout(async () => {
      if (term.length < 2) {
        setResults(null);
        setSearching(false);
        return;
      }
      setSearching(true);
      const res = await searchLibraryProducts({ q: term, limit: 8 });
      if (id !== latest.current) return;
      setResults(res.items);
      setSearching(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <Card title={t("studio.pick_product")} description={t("studio.pick_product_desc")}>
      <input
        className={fInput}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("search_products")}
        aria-label={t("studio.pick_product")}
      />
      {searching && !results && <p className="text-xs text-subtext mt-3">{t("studio.searching")}</p>}
      {results && results.length === 0 && <p className="text-[13px] text-subtext mt-3">{t("studio.no_results")}</p>}
      {results && results.length > 0 && (
        <ul className="mt-3 divide-y divide-border">
          {results.map((p) => (
            <li key={p.id}>
              <Link
                href={`/library/studio?product=${p.id}`}
                className="flex items-center gap-3 py-2 px-1.5 rounded-lg hover:bg-card-hover transition-colors"
              >
                {p.photos[0] ? (
                  <img src={p.photos[0]} alt="" className="w-10 h-10 rounded-lg object-cover bg-muted shrink-0" loading="lazy" />
                ) : (
                  <span className="w-10 h-10 rounded-lg bg-muted text-subtext inline-flex items-center justify-center shrink-0">
                    <DashIcon name="package" className="w-4 h-4" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-text truncate">
                    {pickLang(p.name, "en") || p.barcode}
                  </span>
                  <span className="block text-xs text-subtext truncate">
                    {[p.brand, p.unit].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="text-xs text-subtext shrink-0">
                  {t("studio.photo_count", { count: p.photos.length })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div>
        <div className="text-[13px] font-medium text-text">{label}</div>
        {hint && <div className="text-xs text-subtext mt-0.5">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  suffix = "",
  last,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  last?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className={`block ${last ? "" : "mb-4"}`}>
      <span className="flex items-center justify-between text-[13px] mb-1.5">
        <span className="font-medium text-text">{label}</span>
        <span className="text-subtext tabular-nums">
          {value}
          {suffix}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary cursor-pointer"
      />
    </label>
  );
}
