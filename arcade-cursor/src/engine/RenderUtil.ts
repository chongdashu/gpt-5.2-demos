import type { Viewport } from "./types";

export type FitResult = {
  viewport: Viewport;
};

/**
 * Computes a viewport that letterboxes the logical resolution inside the canvas element.
 * Also resizes the canvas backing store to match CSS pixels * devicePixelRatio.
 */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  logicalWidth: number,
  logicalHeight: number,
): FitResult {
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(1, Math.floor(rect.width));
  const cssH = Math.max(1, Math.floor(rect.height));
  const dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));

  const canvasWidthPx = Math.max(1, cssW * dpr);
  const canvasHeightPx = Math.max(1, cssH * dpr);
  if (canvas.width !== canvasWidthPx) canvas.width = canvasWidthPx;
  if (canvas.height !== canvasHeightPx) canvas.height = canvasHeightPx;

  const scale = Math.min(canvasWidthPx / logicalWidth, canvasHeightPx / logicalHeight);
  const fittedW = logicalWidth * scale;
  const fittedH = logicalHeight * scale;
  const offsetXPx = Math.floor((canvasWidthPx - fittedW) / 2);
  const offsetYPx = Math.floor((canvasHeightPx - fittedH) / 2);

  return {
    viewport: {
      logicalWidth,
      logicalHeight,
      canvasWidthPx,
      canvasHeightPx,
      dpr,
      scale,
      offsetXPx,
      offsetYPx,
    },
  };
}

/**
 * Clears the full canvas (including letterbox bars).
 */
export function clearCanvasPx(ctx: CanvasRenderingContext2D, viewport: Viewport, color: string): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, viewport.canvasWidthPx, viewport.canvasHeightPx);
}

/**
 * Sets transform so drawing in logical coordinates fills the fitted viewport.
 */
export function setLogicalTransform(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
  ctx.setTransform(viewport.scale, 0, 0, viewport.scale, viewport.offsetXPx, viewport.offsetYPx);
}

/**
 * Draws outlined text for arcade-style readability.
 */
export function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  stroke: string,
  strokeWidth: number,
): void {
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}


