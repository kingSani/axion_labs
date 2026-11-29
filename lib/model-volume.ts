
import { NodeIO, type Node } from "@gltf-transform/core";
import { Matrix4, Vector3 } from "three";

function getNodeVolumeM3(node: Node): number {
  let signedVolume = 0;
  const mesh = node.getMesh();

  if (mesh) {
    const matrix = new Matrix4().fromArray(node.getWorldMatrix());

    for (const primitive of mesh.listPrimitives()) {
      const positions = primitive.getAttribute("POSITION")?.getArray();

      if (!positions || positions.length < 9) continue;

      const indices = primitive.getIndices()?.getArray() ?? null;
      const triangleCount = indices
        ? Math.floor(indices.length / 3)
        : Math.floor(positions.length / 9);

      for (let i = 0; i < triangleCount; i++) {
        const ia = indices ? Number(indices[i * 3]) : i * 3;
        const ib = indices ? Number(indices[i * 3 + 1]) : i * 3 + 1;
        const ic = indices ? Number(indices[i * 3 + 2]) : i * 3 + 2;

        const a = new Vector3(
          Number(positions[ia * 3]),
          Number(positions[ia * 3 + 1]),
          Number(positions[ia * 3 + 2]),
        ).applyMatrix4(matrix);

        const b = new Vector3(
          Number(positions[ib * 3]),
          Number(positions[ib * 3 + 1]),
          Number(positions[ib * 3 + 2]),
        ).applyMatrix4(matrix);

        const c = new Vector3(
          Number(positions[ic * 3]),
          Number(positions[ic * 3 + 1]),
          Number(positions[ic * 3 + 2]),
        ).applyMatrix4(matrix);

        signedVolume += a.dot(new Vector3().crossVectors(b, c)) / 6;
      }
    }
  }

  return (
    Math.abs(signedVolume) +
    node.listChildren().reduce(
      (total, child) => total + getNodeVolumeM3(child),
      0,
    )
  );
}

export async function calculateGlbVolumeCm3(
  modelUrl: string,
): Promise<number> {
  const response = await fetch(modelUrl, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Could not download GLB: ${response.status}`);
  }

  const bytes = new Uint8Array(await response.arrayBuffer());

  const io = new NodeIO();
  const document = await io.readBinary(bytes);

  const root = document.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];

  if (!scene) {
    throw new Error("GLB does not contain a scene.");
  }

  const volumeM3 = scene.listChildren().reduce(
    (total, node) => total + getNodeVolumeM3(node),
    0,
  );

  const volumeCm3 = volumeM3 * 1_000_000;

  if (!Number.isFinite(volumeCm3) || volumeCm3 <= 0) {
    throw new Error("Could not calculate a usable model volume.");
  }

  return Math.round(volumeCm3 * 1000) / 1000;
}
