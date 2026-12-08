import type { Grid, Level } from "./api";

/** Depth classes shown on the map and in the legend: one blue, light to dark. */
export const DEPTH_CLASSES = [
  { cm: 5, colour: [158, 205, 244], label: "5–15" },
  { cm: 15, colour: [76, 152, 226], label: "15–30" },
  { cm: 30, colour: [25, 92, 184], label: "30–50" },
  { cm: 50, colour: [10, 40, 110], label: "50+" },
] as const;

/** Alert colours, always shown with a word or a number beside them. */
export const LEVEL_COLOUR: Record<Level, string> = {
  CLEAR: "#7d918b",
  WATCH: "#e3b100",
  FLOODED: "#ef7d00",
  DANGEROUS: "#d4261c",
  SEVERE: "#7a0f2b",
};

const SCALE = 3;
const CM_PER_UNIT = 2;

const LUT = (() => {
  const t = new Uint32Array(256);
  for (let u = 0; u < 256; u++) {
    const c = DEPTH_CLASSES.findLast((k) => u * CM_PER_UNIT >= k.cm);
    if (c) t[u] = (225 << 24) | (c.colour[2] << 16) | (c.colour[1] << 8) | c.colour[0];
  }
  return t;
})();

export function depthCanvas(grid: Grid) {
  const canvas = document.createElement("canvas");
  canvas.width = grid.nx * SCALE;
  canvas.height = grid.ny * SCALE;
  return canvas;
}

/** Draws one frame, interpolating between cells so the water's edge follows the ground instead of the grid. */
export function drawDepth(canvas: HTMLCanvasElement, grid: Grid, depths: Uint8Array, frame: number) {
  const { nx, ny } = grid;
  const at = frame * nx * ny;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(canvas.width, canvas.height);
  const out = new Uint32Array(img.data.buffer);
  for (let y = 0, o = 0; y < canvas.height; y++) {
    const fy = Math.min(Math.max((y + 0.5) / SCALE - 0.5, 0), ny - 1.001),
      r = fy | 0,
      ty = fy - r;
    for (let x = 0; x < canvas.width; x++, o++) {
      const fx = Math.min(Math.max((x + 0.5) / SCALE - 0.5, 0), nx - 1.001),
        c = fx | 0,
        tx = fx - c;
      const i = at + r * nx + c;
      const a = depths[i],
        b = depths[i + 1],
        d = depths[i + nx],
        e = depths[i + nx + 1];
      if (a | b | d | e) out[o] = LUT[((a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty + 0.5) | 0];
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** White marble relief, lit from the north-west. */
export function hillshade(grid: Grid, z: Float32Array) {
  const { nx, ny } = grid;
  const small = document.createElement("canvas");
  small.width = nx;
  small.height = ny;
  const ctx = small.getContext("2d")!;
  const img = ctx.createImageData(nx, ny);
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const i = r * nx + c;
      const dx = z[r * nx + Math.min(c + 1, nx - 1)] - z[r * nx + Math.max(c - 1, 0)];
      const dy = z[Math.min(r + 1, ny - 1) * nx + c] - z[Math.max(r - 1, 0) * nx + c];
      const light = Math.max(-1, Math.min(1, (dx + dy) / 22));
      const k = 238 + (light > 0 ? light * 17 : light * 78);
      img.data.set([k - 3, k, k - 2, 255], i * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  const big = document.createElement("canvas");
  big.width = nx * 4;
  big.height = ny * 4;
  const b = big.getContext("2d")!;
  b.imageSmoothingQuality = "high";
  b.drawImage(small, 0, 0, big.width, big.height);
  return big.toDataURL("image/png");
}
