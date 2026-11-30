// Server-side mass verification for STL uploads. Pure TypeScript, no new deps.
// Assumes STL units are millimetres (the CAD default). mass = volume x density.

export const MAX_STL_BYTES = 25 * 1024 * 1024;
const MAX_TRIANGLES = 2_000_000;
/** Vertices closer than this (mm) are treated as the same point when stitching. */
const WELD_PRECISION = 1e4; // 0.0001 mm

export class StlError extends Error {}

/** Returns a flat array: [x1,y1,z1, x2,y2,z2, x3,y3,z3, ...] per triangle. */
export function parseStl(bytes: Uint8Array): Float32Array {
  if (bytes.byteLength > MAX_STL_BYTES) {
    throw new StlError("STL file is too large (max 25 MB).");
  }
  if (bytes.byteLength < 84) throw new StlError("File is too small to be an STL.");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const declared = view.getUint32(80, true);

  // Binary STL: 80-byte header + uint32 count + 50 bytes per triangle.
  if (bytes.byteLength === 84 + declared * 50) {
    if (declared === 0) throw new StlError("STL contains no triangles.");
    if (declared > MAX_TRIANGLES) throw new StlError("STL has too many triangles.");
    const out = new Float32Array(declared * 9);
    for (let i = 0; i < declared; i++) {
      const base = 84 + i * 50 + 12; // skip the 12-byte normal
      for (let j = 0; j < 9; j++) out[i * 9 + j] = view.getFloat32(base + j * 4, true);
    }
    return out;
  }

  // ASCII STL fallback.
  const text = new TextDecoder().decode(bytes);
  if (!/^\s*solid/i.test(text)) throw new StlError("Not a valid STL file.");
  const numbers: number[] = [];
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    numbers.push(Number(match[1]), Number(match[2]), Number(match[3]));
    if (numbers.length / 9 > MAX_TRIANGLES) throw new StlError("STL has too many triangles.");
  }
  if (numbers.length === 0 || numbers.length % 9 !== 0) {
    throw new StlError("STL triangle data is malformed.");
  }
  if (numbers.some((n) => !Number.isFinite(n))) throw new StlError("STL contains invalid numbers.");
  return Float32Array.from(numbers);
}

/** Signed-tetrahedron volume in mm^3, returned as an absolute value. */
export function volumeMm3(tri: Float32Array): number {
  let v = 0;
  for (let i = 0; i < tri.length; i += 9) {
    const ax = tri[i], ay = tri[i + 1], az = tri[i + 2];
    const bx = tri[i + 3], by = tri[i + 4], bz = tri[i + 5];
    const cx = tri[i + 6], cy = tri[i + 7], cz = tri[i + 8];
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(v);
}

/**
 * A mesh is watertight (closed and consistently oriented) when, after welding
 * coincident vertices, every edge is shared by exactly one forward and one
 * reverse triangle edge. Open meshes give meaningless volumes, so we reject them.
 */
export function isWatertight(tri: Float32Array): boolean {
  const ids = new Map<string, number>();
  const idOf = (x: number, y: number, z: number) => {
    const key = `${Math.round(x * WELD_PRECISION)},${Math.round(y * WELD_PRECISION)},${Math.round(z * WELD_PRECISION)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
    }
    return id;
  };

  const edges = new Map<string, { fwd: number; rev: number }>();
  const addEdge = (from: number, to: number) => {
    if (from === to) return;
    const forward = from < to;
    const key = forward ? `${from}_${to}` : `${to}_${from}`;
    const entry = edges.get(key) ?? { fwd: 0, rev: 0 };
    if (forward) entry.fwd += 1;
    else entry.rev += 1;
    edges.set(key, entry);
  };

  for (let i = 0; i < tri.length; i += 9) {
    const a = idOf(tri[i], tri[i + 1], tri[i + 2]);
    const b = idOf(tri[i + 3], tri[i + 4], tri[i + 5]);
    const c = idOf(tri[i + 6], tri[i + 7], tri[i + 8]);
    if (a === b || b === c || a === c) continue; // ignore degenerate slivers
    addEdge(a, b);
    addEdge(b, c);
    addEdge(c, a);
  }

  if (edges.size === 0) return false;
  for (const { fwd, rev } of edges.values()) {
    if (fwd !== 1 || rev !== 1) return false;
  }
  return true;
}

export type MassResult = {
  volumeCm3: number;
  massG: number;
  watertight: boolean;
};

export function computeMass(bytes: Uint8Array, densityGCm3: number): MassResult {
  const tri = parseStl(bytes);
  const watertight = isWatertight(tri);
  const volumeCm3 = volumeMm3(tri) / 1000; // mm^3 -> cm^3
  return { volumeCm3, massG: volumeCm3 * densityGCm3, watertight };
}

export function checkMass(
  massG: number,
  targetG: number,
  tolerancePct: number,
): { valid: boolean; errorPct: number } {
  const errorPct = (Math.abs(massG - targetG) / targetG) * 100;
  return { valid: errorPct <= tolerancePct, errorPct };
}
