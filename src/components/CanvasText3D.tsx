import React, { useEffect, useMemo } from "react";
import * as THREE from "three";

export interface CanvasText3DProps {
  children?: React.ReactNode;
  position?: [number, number, number] | THREE.Vector3;
  rotation?: [number, number, number] | THREE.Euler;
  scale?: number | [number, number, number] | THREE.Vector3;
  fontSize?: number;
  color?: string | number;
  anchorX?: "left" | "center" | "right" | number;
  anchorY?:
    | "top"
    | "top-baseline"
    | "middle"
    | "bottom-baseline"
    | "bottom"
    | number;
  fontStyle?: "normal" | "italic" | string;
  fontWeight?: "normal" | "bold" | number | string;
  font?: string;
  fontFamily?: string;
  maxWidth?: number;
  textAlign?: "left" | "center" | "right" | "justify";
  lineHeight?: number;
  letterSpacing?: number;
  outlineWidth?: number | string;
  outlineColor?: string | number;
  outlineOpacity?: number;
  fillOpacity?: number;
  opacity?: number;
  renderOrder?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
  depthTest?: boolean;
  toneMapped?: boolean;
  characters?: string;
  overflowWrap?: "normal" | "break-word";
  whiteSpace?: "normal" | "nowrap";
  material?: THREE.Material;
  visible?: boolean;
  name?: string;
  userData?: Record<string, any>;
  onClick?: (event: any) => void;
  onPointerOver?: (event: any) => void;
  onPointerOut?: (event: any) => void;
  onSync?: (mesh: any) => void;
}

interface TextureCacheEntry {
  texture: THREE.CanvasTexture;
  worldWidth: number;
  worldHeight: number;
  refCount: number;
  lastUsed: number;
}

const TEXTURE_CACHE = new Map<string, TextureCacheEntry>();
const MAX_CACHE_ENTRIES = 160;
const BASE_PX_FONT = 64;

function flattenTextChildren(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(flattenTextChildren).join("");
  }
  return "";
}

function normalizeColor(c: string | number | undefined): string {
  if (c === undefined || c === null) return "#ffffff";
  if (typeof c === "number") {
    return `#${c.toString(16).padStart(6, "0")}`;
  }
  return String(c);
}

function parseOutlinePx(
  outlineWidth: number | string | undefined,
  fontSize: number
): number {
  if (!outlineWidth) return 0;
  if (typeof outlineWidth === "number") {
    return Math.max(0, (outlineWidth / Math.max(0.01, fontSize)) * BASE_PX_FONT * 2);
  }
  const s = String(outlineWidth).trim();
  if (s.endsWith("%")) {
    const pct = parseFloat(s);
    return Number.isFinite(pct) ? (pct / 100) * BASE_PX_FONT * 2 : 0;
  }
  const num = parseFloat(s);
  return Number.isFinite(num)
    ? (num / Math.max(0.01, fontSize)) * BASE_PX_FONT * 2
    : 0;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthPx: number | null
): string[] {
  const rawLines = text.replace(/\r\n/g, "\n").split("\n");
  if (!maxWidthPx || maxWidthPx <= 0) return rawLines;

  const out: string[] = [];
  for (const raw of rawLines) {
    if (!raw) {
      out.push("");
      continue;
    }
    const words = raw.split(" ");
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || ctx.measureText(candidate).width <= maxWidthPx) {
        current = candidate;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function pruneCache() {
  if (TEXTURE_CACHE.size <= MAX_CACHE_ENTRIES) return;
  const unused: Array<[string, TextureCacheEntry]> = [];
  TEXTURE_CACHE.forEach((entry, key) => {
    if (entry.refCount <= 0) {
      unused.push([key, entry]);
    }
  });
  unused.sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  for (const [key, entry] of unused) {
    if (TEXTURE_CACHE.size <= Math.floor(MAX_CACHE_ENTRIES * 0.75)) break;
    entry.texture.dispose();
    TEXTURE_CACHE.delete(key);
  }
}

function createOrGetTextureEntry(
  cacheKey: string,
  text: string,
  fontSize: number,
  color: string,
  fontStyle: string,
  fontWeight: string | number,
  fontFamily: string,
  maxWidth: number | undefined,
  textAlign: "left" | "center" | "right" | "justify",
  lineHeight: number,
  outlinePx: number,
  outlineColor: string
): TextureCacheEntry {
  const existing = TEXTURE_CACHE.get(cacheKey);
  if (existing) {
    existing.refCount += 1;
    existing.lastUsed = Date.now();
    return existing;
  }

  const pxPerUnit = BASE_PX_FONT / Math.max(0.01, fontSize);
  const weightStr = String(fontWeight || "600");
  const styleStr = fontStyle === "italic" ? "italic " : "";
  const cssFont = `${styleStr}${weightStr} ${BASE_PX_FONT}px ${fontFamily}`;

  const measureCanvas = document.createElement("canvas");
  const mCtx = measureCanvas.getContext("2d");

  let lines = [text];
  let maxLineWidthPx = BASE_PX_FONT;
  if (mCtx) {
    mCtx.font = cssFont;
    const maxWidthPx =
      typeof maxWidth === "number" && maxWidth > 0 ? maxWidth * pxPerUnit : null;
    lines = wrapLines(mCtx, text, maxWidthPx);
    maxLineWidthPx = 8;
    for (const line of lines) {
      maxLineWidthPx = Math.max(maxLineWidthPx, mCtx.measureText(line || " ").width);
    }
  }

  const lineHeightPx = BASE_PX_FONT * Math.max(0.8, lineHeight);
  const pad = Math.ceil(Math.max(10, outlinePx + 10));
  const rawWidth = Math.ceil(maxLineWidthPx + pad * 2);
  const rawHeight = Math.ceil(lines.length * lineHeightPx + pad * 2);

  // Clamp canvas size so iOS Safari GPU limits are never exceeded
  const maxDim = 2048;
  const downscale = Math.min(1, maxDim / Math.max(1, rawWidth), maxDim / Math.max(1, rawHeight));
  const canvasWidth = Math.max(2, Math.ceil(rawWidth * downscale));
  const canvasHeight = Math.max(2, Math.ceil(rawHeight * downscale));

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(downscale, downscale);
    ctx.clearRect(0, 0, rawWidth, rawHeight);
    ctx.font = cssFont;
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;

    const effectiveAlign = textAlign === "justify" ? "left" : textAlign;
    ctx.textAlign = effectiveAlign;
    const drawX =
      effectiveAlign === "left"
        ? pad
        : effectiveAlign === "right"
          ? rawWidth - pad
          : rawWidth / 2;

    lines.forEach((line, idx) => {
      const drawY = pad + lineHeightPx * (idx + 0.5);
      if (outlinePx > 0.5) {
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = outlinePx;
        ctx.strokeText(line, drawX, drawY);
      }
      ctx.fillStyle = color;
      ctx.fillText(line, drawX, drawY);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  const entry: TextureCacheEntry = {
    texture,
    worldWidth: rawWidth / pxPerUnit,
    worldHeight: rawHeight / pxPerUnit,
    refCount: 1,
    lastUsed: Date.now(),
  };

  TEXTURE_CACHE.set(cacheKey, entry);
  pruneCache();
  return entry;
}

/**
 * Zero-worker drop-in replacement for @react-three/drei's <Text> component.
 * Uses HTML5 2D CanvasTexture instead of troika Web Workers to prevent
 * `Worker module function was called but init did not return a callable function`
 * crashes in minified Vite builds on iOS Safari / Vercel.
 */
export const Text: React.FC<CanvasText3DProps> = ({
  children,
  position,
  rotation,
  scale,
  fontSize = 1,
  color = "#ffffff",
  anchorX = "center",
  anchorY = "middle",
  fontStyle = "normal",
  fontWeight = "600",
  fontFamily = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
  maxWidth,
  textAlign = "center",
  lineHeight = 1.2,
  outlineWidth,
  outlineColor,
  fillOpacity,
  opacity = 1,
  renderOrder = 2,
  side = THREE.FrontSide,
  depthWrite = false,
  depthTest = true,
  toneMapped = false,
  visible = true,
  name,
  userData,
  onClick,
  onPointerOver,
  onPointerOut,
}) => {
  const rawText = flattenTextChildren(children);
  const resolvedColor = normalizeColor(color);
  const resolvedOutlineColor = normalizeColor(outlineColor ?? "#000000");
  const outlinePx = parseOutlinePx(outlineWidth, fontSize);
  const finalOpacity =
    typeof fillOpacity === "number" ? fillOpacity * opacity : opacity;

  const cacheKey = useMemo(
    () =>
      JSON.stringify([
        rawText,
        Number(fontSize.toFixed(4)),
        resolvedColor,
        fontStyle,
        String(fontWeight),
        fontFamily,
        maxWidth ? Number(maxWidth.toFixed(3)) : 0,
        textAlign,
        Number(lineHeight.toFixed(3)),
        Number(outlinePx.toFixed(2)),
        resolvedOutlineColor,
      ]),
    [
      rawText,
      fontSize,
      resolvedColor,
      fontStyle,
      fontWeight,
      fontFamily,
      maxWidth,
      textAlign,
      lineHeight,
      outlinePx,
      resolvedOutlineColor,
    ]
  );

  const entry = useMemo(() => {
    if (!rawText || typeof document === "undefined") return null;
    return createOrGetTextureEntry(
      cacheKey,
      rawText,
      fontSize,
      resolvedColor,
      fontStyle,
      fontWeight,
      fontFamily,
      maxWidth,
      textAlign,
      lineHeight,
      outlinePx,
      resolvedOutlineColor
    );
  }, [
    cacheKey,
    rawText,
    fontSize,
    resolvedColor,
    fontStyle,
    fontWeight,
    fontFamily,
    maxWidth,
    textAlign,
    lineHeight,
    outlinePx,
    resolvedOutlineColor,
  ]);

  useEffect(() => {
    return () => {
      if (!entry) return;
      entry.refCount = Math.max(0, entry.refCount - 1);
      entry.lastUsed = Date.now();
      pruneCache();
    };
  }, [entry]);

  if (!entry || !visible) return null;

  const w = entry.worldWidth;
  const h = entry.worldHeight;

  let offsetX = 0;
  if (anchorX === "left") offsetX = w / 2;
  else if (anchorX === "right") offsetX = -w / 2;
  else if (typeof anchorX === "number") offsetX = w / 2 - anchorX;

  let offsetY = 0;
  if (anchorY === "top" || anchorY === "top-baseline") offsetY = -h / 2;
  else if (anchorY === "bottom" || anchorY === "bottom-baseline") offsetY = h / 2;
  else if (typeof anchorY === "number") offsetY = -h / 2 + anchorY;

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      name={name}
      userData={userData}
    >
      <mesh
        position={[offsetX, offsetY, 0]}
        renderOrder={renderOrder}
        onClick={onClick}
        onPointerOver={onPointerOver}
        onPointerOut={onPointerOut}
      >
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial
          map={entry.texture}
          transparent
          opacity={finalOpacity}
          depthWrite={depthWrite}
          depthTest={depthTest}
          toneMapped={toneMapped}
          side={side}
        />
      </mesh>
    </group>
  );
};

export default Text;
