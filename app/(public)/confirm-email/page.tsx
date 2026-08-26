'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'

function ConfirmEmailContent() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error')

  if (error) {
    return (
      <div className="text-center space-y-4">
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-rose-500/15 rounded-full flex items-center justify-center">
            <XCircle className="h-8 w-8 text-rose-400" />
          </div>
        </div>
        <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">Link wygasł</h1>
        <p className="text-slate-400 text-sm">Link potwierdzający jest nieważny lub wygasł. Spróbuj ponownie zmienić adres e-mail.</p>
        <Link href="/profile" className="inline-block mt-2 text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors">
          Wróć do profilu
        </Link>
      </div>
    )
  }

  return (
    <div className="text-center space-y-4">
      <div className="flex justify-center">
        <div className="w-16 h-16 bg-emerald-500/15 rounded-full flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8 text-emerald-400" />
        </div>
      </div>
      <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">E-mail potwierdzony!</h1>
      <p className="text-slate-400 text-sm">Twój adres e-mail został pomyślnie zmieniony.</p>
      <Link href="/profile" className="inline-block mt-2 text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors">
        Wróć do profilu
      </Link>
    </div>
  )
}

export default function ConfirmEmailPage() {
  return (
    <div className="min-h-screen flex bg-slate-950 items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Suspense fallback={
          <div className="text-center">
            <Loader2 className="h-8 w-8 text-indigo-400 animate-spin mx-auto" />
          </div>
        }>
          <ConfirmEmailContent />
        </Suspense>
      </div>
    </div>
  )
}
