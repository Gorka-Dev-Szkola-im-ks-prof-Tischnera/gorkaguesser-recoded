import { redirect } from 'next/navigation'

/** The address with a typo that went round the school first. next.config.ts redirects it as well; this stays for links inside the app. */
export default async function MisspeltInvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  redirect(`/register/referral/${encodeURIComponent(code)}`)
}
