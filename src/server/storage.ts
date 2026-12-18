import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "./workspaces";

/**
 * Private S3-compatible storage (AWS S3, Cloudflare R2, MinIO, …).
 * Receipts are NEVER public: upload and download use short-lived signed URLs.
 * Required env: S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.
 * Optional: S3_ENDPOINT (R2/MinIO), S3_REGION (default "auto").
 */
function client() {
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new HttpError(
      503,
      "Receipt storage is not configured yet (set S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY)",
    );
  }
  return {
    bucket,
    s3: new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}

export async function signedUploadUrl(key: string, mimeType: string, sizeBytes: number) {
  const { bucket, s3 } = client();
  return getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: mimeType,
      ContentLength: sizeBytes,
    }),
    { expiresIn: 5 * 60 },
  );
}

export async function signedDownloadUrl(key: string) {
  const { bucket, s3 } = client();
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), {
    expiresIn: 5 * 60,
  });
}
