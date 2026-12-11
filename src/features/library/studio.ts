// Canvas helpers for the library Image studio: load a photo, cut the product out
// of its background (in the browser), tune it, and compose it over a new
// background. Everything here runs client-side on <canvas>; nothing is uploaded
// until the operator saves.

export type StudioBg = "transparent" | "white" | "color" | "gradient" | "image";

export interface StudioSettings {
  bg: StudioBg;
  color: string;
  /** Index into STUDIO_GRADIENTS. */
  gradient: number;
  /** 1:1 output, the shape the app's product tiles use. */
  square: boolean;
  /** How much of the frame the product fills, in percent (40–100). */
  scale: number;
  shadow: boolean;
  autoLevels: boolean;
  /** -100…100 */
  brightness: number;
  contrast: number;
  saturation: number;
  /** 0…100 */
  sharpen: number;
}

export const STUDIO_DEFAULTS: StudioSettings = {
  bg: "white",
  color: "#f1f5f9",
  gradient: 0,
  square: false,
  scale: 100,
  shadow: false,
  autoLevels: false,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sharpen: 0,
};

/** Top → bottom colour pairs for the gradient backgrounds (image content, not UI theme). */
export const STUDIO_GRADIENTS: [string, string][] = [
  ["#ffffff", "#e2e8f0"],
  ["#fff5f7", "#ffd0dc"],
  ["#eef2ff", "#c7d2fe"],
  ["#ecfeff", "#a5f3fc"],
  ["#fffbeb", "#fde68a"],
  ["#334155", "#020617"],
];

/** Saved photos are this many pixels on their long side at most. */
export const STUDIO_SQUARE = 1024;
const MAX_SOURCE = 1600;

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Decodes an image blob into a canvas, scaled down so its long side fits MAX_SOURCE. */
export async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, MAX_SOURCE / Math.max(bmp.width, bmp.height));
  const c = makeCanvas(bmp.width * k, bmp.height * k);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

export function canvasToBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode the image"))), type, quality),
  );
}

/** Crops a cut-out to the box around its visible pixels, so scaling centres the product. */
export function trimTransparent(src: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const data = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0 || y1 < y0) return src; // nothing visible: leave it alone
  const out = makeCanvas(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext("2d")!.drawImage(src, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** True when a cut-out kept almost nothing (the model found no product). */
export function isMostlyEmpty(c: HTMLCanvasElement): boolean {
  const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  let visible = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 12) visible++;
  return visible / (c.width * c.height) < 0.02;
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

export function hasAdjustments(s: StudioSettings): boolean {
  return s.autoLevels || !!s.brightness || !!s.contrast || !!s.saturation || !!s.sharpen;
}

/** Applies levels / brightness / contrast / saturation / sharpen. Returns a new canvas. */
export function adjust(src: HTMLCanvasElement, s: StudioSettings): HTMLCanvasElement {
  if (!hasAdjustments(s)) return src;
  const { width: w, height: h } = src;
  const out = makeCanvas(w, h);
  const ctx = out.getContext("2d")!;
  const img = src.getContext("2d")!.getImageData(0, 0, w, h);
  const d = img.data;

  // Auto levels: stretch the luminance range between the 0.5% and 99.5% percentiles.
  let lo = 0;
  let hi = 255;
  if (s.autoLevels) {
    const hist = new Uint32Array(256);
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 12) continue;
      hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++;
      n++;
    }
    const cut = n * 0.005;
    let acc = 0;
    for (lo = 0; lo < 255; lo++) {
      acc += hist[lo];
      if (acc > cut) break;
    }
    acc = 0;
    for (hi = 255; hi > 0; hi--) {
      acc += hist[hi];
      if (acc > cut) break;
    }
    if (hi - lo < 32) {
      lo = 0;
      hi = 255;
    }
  }
  const gain = 255 / (hi - lo);
  const bright = s.brightness * 1.1;
  const c = s.contrast * 1.4;
  const contrast = (259 * (c + 255)) / (255 * (259 - c));
  const sat = 1 + s.saturation / 100;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    let r = (d[i] - lo) * gain + bright;
    let g = (d[i + 1] - lo) * gain + bright;
    let b = (d[i + 2] - lo) * gain + bright;
    r = contrast * (r - 128) + 128;
    g = contrast * (g - 128) + 128;
    b = contrast * (b - 128) + 128;
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    d[i] = clamp(l + (r - l) * sat);
    d[i + 1] = clamp(l + (g - l) * sat);
    d[i + 2] = clamp(l + (b - l) * sat);
  }

  if (s.sharpen > 0) {
    // 3×3 sharpen kernel; `a` is the weight pulled from each direct neighbour.
    const a = (s.sharpen / 100) * 0.7;
    const copy = new Uint8ClampedArray(d);
    const row = w * 4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        if (copy[i + 3] === 0) continue;
        for (let ch = 0; ch < 3; ch++) {
          const j = i + ch;
          d[j] = clamp(
            copy[j] * (1 + 4 * a) - a * (copy[j - 4] + copy[j + 4] + copy[j - row] + copy[j + row]),
          );
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

/** Output pixel size for a subject under the given layout. */
export function outputSize(subject: HTMLCanvasElement, s: StudioSettings): { w: number; h: number } {
  if (s.square) return { w: STUDIO_SQUARE, h: STUDIO_SQUARE };
  return { w: subject.width, h: subject.height };
}

/**
 * Draws the final picture into `out`: the chosen background, then the subject
 * centred and fitted inside the frame at `scale` percent.
 */
export function compose(
  out: HTMLCanvasElement,
  subject: HTMLCanvasElement,
  s: StudioSettings,
  opts: { cutout: boolean; bgImage: CanvasImageSource | null; bgImageSize: { w: number; h: number } | null },
) {
  const { w, h } = outputSize(subject, s);
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";

  if (s.bg === "white") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  } else if (s.bg === "color") {
    ctx.fillStyle = s.color;
    ctx.fillRect(0, 0, w, h);
  } else if (s.bg === "gradient") {
    const [top, bottom] = STUDIO_GRADIENTS[s.gradient] ?? STUDIO_GRADIENTS[0];
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (s.bg === "image" && opts.bgImage && opts.bgImageSize) {
    // Cover: fill the frame, cropping the overflow.
    const k = Math.max(w / opts.bgImageSize.w, h / opts.bgImageSize.h);
    const bw = opts.bgImageSize.w * k;
    const bh = opts.bgImageSize.h * k;
    ctx.drawImage(opts.bgImage, (w - bw) / 2, (h - bh) / 2, bw, bh);
  }

  const k = Math.min(w / subject.width, h / subject.height) * (s.scale / 100);
  const sw = subject.width * k;
  const sh = subject.height * k;
  ctx.save();
  if (s.shadow && opts.cutout) {
    ctx.shadowColor = "rgba(15, 23, 42, 0.3)";
    ctx.shadowBlur = w * 0.045;
    ctx.shadowOffsetY = w * 0.02;
  }
  ctx.drawImage(subject, (w - sw) / 2, (h - sh) / 2, sw, sh);
  ctx.restore();
}

/**
 * Cuts the product out of its background with an in-browser segmentation model
 * (downloaded once, then cached by the browser). Tries the GPU first and falls
 * back to the CPU. `onProgress` gets 0…1 while the model downloads.
 */
export async function removeBackground(
  source: Blob,
  onProgress?: (fraction: number) => void,
): Promise<HTMLCanvasElement> {
  const { removeBackground: run } = await import("@imgly/background-removal");
  const config = (device: "gpu" | "cpu") => ({
    device,
    model: "isnet_fp16" as const,
    output: { format: "image/png" as const },
    progress: (key: string, current: number, total: number) => {
      if (onProgress && total > 0 && key.startsWith("fetch")) onProgress(current / total);
    },
  });
  let png: Blob;
  try {
    png = await run(source, config("gpu"));
  } catch {
    png = await run(source, config("cpu"));
  }
  return blobToCanvas(png);
}
