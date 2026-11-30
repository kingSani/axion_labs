import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkMass, computeMass, StlError } from "./stl-mass";

function cubeTriangles(size: number): number[][] {
  const s = size;
  const v = [
    [0, 0, 0], [s, 0, 0], [s, s, 0], [0, s, 0],
    [0, 0, s], [s, 0, s], [s, s, s], [0, s, s],
  ];
  const faces = [
    [0, 3, 2], [0, 2, 1], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2],
    [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
  ];
  return faces.map((f) => f.flatMap((i) => v[i]));
}

function toBinaryStl(triangles: number[][]): Uint8Array {
  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const view = new DataView(buffer);
  view.setUint32(80, triangles.length, true);
  triangles.forEach((t, i) => {
    const base = 84 + i * 50 + 12;
    t.forEach((n, j) => view.setFloat32(base + j * 4, n, true));
  });
  return new Uint8Array(buffer);
}

function toAsciiStl(triangles: number[][]): Uint8Array {
  const body = triangles
    .map(
      (t) =>
        `facet normal 0 0 0\nouter loop\n` +
        [0, 3, 6].map((o) => `vertex ${t[o]} ${t[o + 1]} ${t[o + 2]}`).join("\n") +
        `\nendloop\nendfacet`,
    )
    .join("\n");
  return new TextEncoder().encode(`solid cube\n${body}\nendsolid cube\n`);
}

describe("computeMass", () => {
  it("computes volume and mass for a 10 mm binary cube", () => {
    const result = computeMass(toBinaryStl(cubeTriangles(10)), 2.7);
    assert.equal(result.watertight, true);
    assert.ok(Math.abs(result.volumeCm3 - 1) < 1e-6);
    assert.ok(Math.abs(result.massG - 2.7) < 1e-6);
  });

  it("parses ASCII STL the same way", () => {
    const result = computeMass(toAsciiStl(cubeTriangles(20)), 1);
    assert.equal(result.watertight, true);
    assert.ok(Math.abs(result.volumeCm3 - 8) < 1e-6);
  });

  it("flags an open mesh as not watertight", () => {
    const open = cubeTriangles(10).slice(1);
    assert.equal(computeMass(toBinaryStl(open), 1).watertight, false);
  });

  it("rejects garbage input", () => {
    assert.throws(() => computeMass(new Uint8Array(200), 1), StlError);
    assert.throws(() => computeMass(new Uint8Array(10), 1), StlError);
  });
});

describe("checkMass", () => {
  it("accepts masses within tolerance and reports the error", () => {
    const ok = checkMass(101, 100, 2);
    assert.equal(ok.valid, true);
    assert.ok(Math.abs(ok.errorPct - 1) < 1e-9);
    assert.equal(checkMass(103, 100, 2).valid, false);
    assert.equal(checkMass(97, 100, 2).valid, false);
  });
});
