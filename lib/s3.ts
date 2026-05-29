import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'

// Lazily construct the S3 client on first use. The AWS SDK v3 client pulls in a
// sizeable credential/signing/HTTP middleware stack; deferring construction
// keeps that off the heap for the lifetime of any process that never uploads
// (the vast majority of requests in this single-process server never touch R2).
let _s3: S3Client | null = null
function getS3(): S3Client {
  if (!_s3) {
    _s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
      },
    })
  }
  return _s3
}

const BUCKET = process.env.R2_BUCKET_NAME ?? 'panoramas'
const PUBLIC_URL = (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '')

export async function uploadPanorama(buffer: Buffer, filename: string, contentType: string): Promise<string> {
  await getS3().send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: `panoramas/${filename}`,
    Body: buffer,
    ContentType: contentType,
    // no-transform prevents Cloudflare Polish from recompressing the panorama
    CacheControl: 'public, max-age=31536000, no-transform',
  }))
  return `${PUBLIC_URL}/panoramas/${filename}`
}

export async function uploadFile(key: string, buffer: Buffer, contentType: string): Promise<string> {
  await getS3().send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buffer, ContentType: contentType }))
  return `${PUBLIC_URL}/${key}`
}

export async function deleteFile(key: string): Promise<void> {
  await getS3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key })).catch(() => {})
}
