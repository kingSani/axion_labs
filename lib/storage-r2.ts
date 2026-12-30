import "server-only";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Cloudflare R2 (S3-compatible). Used ONLY for challenge recordings;
// Cloudinary stays in charge of store images and product media.
// Bucket lifecycle rule: expire objects under "attempts/" after 30 days.
// Objects copied under "keep/" (leaderboard holders, flagged runs) never expire.

let client: S3Client | null = null;

function r2(): S3Client {
  if (client) return client;
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error("Missing R2_ACCOUNT_ID, R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY.");
  }
  client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

const bucket = () => {
  if (!process.env.R2_BUCKET) throw new Error("Missing R2_BUCKET.");
  return process.env.R2_BUCKET;
};

export const attemptPrefix = (attemptId: string) => `attempts/${attemptId}/`;

export const chunkKey = (attemptId: string, index: number, contentType = "video/webm") =>
  `${attemptPrefix(attemptId)}chunk-${String(index).padStart(6, "0")}.${contentType.includes("mp4") ? "mp4" : "webm"}`;

/** Short-lived PUT URL scoped to a single chunk object of a single attempt. */
export async function presignChunkUpload(key: string, contentType: string) {
  return getSignedUrl(
    r2(),
    new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }),
    { expiresIn: 300 },
  );
}

/** Short-lived GET URL for admin/reviewer playback. */
export async function presignChunkDownload(key: string) {
  return getSignedUrl(r2(), new GetObjectCommand({ Bucket: bucket(), Key: key }), {
    expiresIn: 900,
  });
}

/** Resolves the stored file extension, including recordings created before MIME types were tracked. */
export async function attemptVideoContentType(
  attemptId: string,
  chunk: { chunkIndex: number; contentType: string },
): Promise<string | null> {
  const preferred = chunk.contentType.includes("mp4")
    ? ["video/mp4", "video/webm"]
    : ["video/webm", "video/mp4"];
  for (const contentType of preferred) {
    try {
      await r2().send(new HeadObjectCommand({
        Bucket: bucket(),
        Key: chunkKey(attemptId, chunk.chunkIndex, contentType),
      }));
      return contentType;
    } catch {
      // Try the other browser recording format for legacy rows.
    }
  }
  return null;
}

/** Streams a recording by concatenating its ordered MediaRecorder chunks. */
export function streamAttemptVideo(
  attemptId: string,
  chunks: { chunkIndex: number; contentType: string }[],
): ReadableStream<Uint8Array> {
  let position = 0;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          if (!reader) {
            if (position >= chunks.length) {
              controller.close();
              return;
            }
            const chunk = chunks[position];
            const contentType = await attemptVideoContentType(attemptId, chunk);
            if (!contentType) throw new Error("Recording chunk is missing.");
            const object = await r2().send(new GetObjectCommand({
              Bucket: bucket(),
              Key: chunkKey(attemptId, chunk.chunkIndex, contentType),
            }));
            if (!object.Body) throw new Error("Recording chunk is missing.");
            reader = object.Body.transformToWebStream().getReader();
          }

          const result = await reader.read();
          if (result.done) {
            reader.releaseLock();
            reader = null;
            position += 1;
            continue;
          }
          controller.enqueue(result.value);
          return;
        }
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel(reason) {
      await reader?.cancel(reason);
      reader?.releaseLock();
      reader = null;
    },
  });
}

/** Confirms the object really landed in R2 and returns its size. */
export async function headChunk(key: string): Promise<number | null> {
  try {
    const out = await r2().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return out.ContentLength ?? null;
  } catch {
    return null;
  }
}

/** Removes one object. Used by the community gallery when a submission is deleted. */
export async function deleteObject(key: string): Promise<void> {
  await r2().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}
