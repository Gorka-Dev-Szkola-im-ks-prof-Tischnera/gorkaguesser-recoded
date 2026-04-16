import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'

const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
  },
})

const BUCKET = process.env.R2_BUCKET_NAME ?? 'panoramas'
const PUBLIC_URL = (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '')

export async function uploadPanorama(buffer: Buffer, filename: string, contentType: string): Promise<string> {
  await r2.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: `panoramas/${filename}`,
    Body: buffer,
    ContentType: contentType,
    // no-transform prevents Cloudflare Polish from recompressing the panorama
    CacheControl: 'public, max-age=31536000, no-transform',
  }))
  return `${PUBLIC_URL}/panoramas/${filename}`
}
