import { redirect } from 'next/navigation'

export default async function ReferalRedirectPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  redirect(`/register/referral/${code}`)
}
