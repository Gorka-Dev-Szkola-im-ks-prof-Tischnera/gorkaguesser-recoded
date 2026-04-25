'use client'

import { useRouter } from 'next/navigation'

export default function GuestJoinButton({ code }: { code: string }) {
  const router = useRouter()

  function join() {
    const num = Math.floor(1000 + Math.random() * 9000)
    const guest = `guest#${num}`
    router.push(`/versus?join=${code}&guest=${encodeURIComponent(guest)}`)
  }

  return (
    <button
      onClick={join}
      className="w-full py-3 rounded-xl font-semibold text-sm transition-colors text-slate-300 hover:text-slate-100"
      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
    >
      Graj jako gość
    </button>
  )
}
