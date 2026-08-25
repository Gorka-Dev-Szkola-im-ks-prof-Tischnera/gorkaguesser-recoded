'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { X, Loader2, Gift } from 'lucide-react'
import { toast } from 'sonner'

interface WishlistItem {
  id: number
  name: string
  icon: string
  price: number
  currency: string
}

interface Props {
  item: WishlistItem
  receiverId: number
  receiverUsername: string
  receiverDisplayName?: string
  onClose: () => void
  onGifted: () => void
}

export default function GiftModal({ item, receiverId, receiverUsername, receiverDisplayName, onClose, onGifted }: Props) {
  const receiverLabel = receiverDisplayName || receiverUsername
  const [balance, setBalance] = useState<{ coins: number; gems: number } | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    fetch('/api/profile').then((r) => r.json()).then((d) => setBalance({ coins: d.coins, gems: d.gems }))
  }, [])

  const canAfford = balance
    ? item.currency === 'coins'
      ? balance.coins >= item.price
      : balance.gems >= item.price
    : false

  async function handleGift() {
    setSending(true)
    try {
      const res = await fetch('/api/gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiverId, itemId: item.id }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Podarowałeś ${item.name} użytkownikowi ${receiverLabel}!`)
        onGifted()
      } else {
        toast.error(j.error)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-sm bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 space-y-5 shadow-2xl">

        <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 transition-colors">
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-emerald-400" />
          <h2 className="text-lg font-bold text-slate-50">Podaruj przedmiot</h2>
        </div>

        {/* Item preview */}
        <div className="flex items-center gap-4 bg-slate-800/60 rounded-xl px-4 py-3">
          <span className="text-3xl">{item.icon}</span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-slate-100 truncate">{item.name}</p>
            <div className={`flex items-center gap-1 text-sm font-bold mt-0.5 ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
              <span>{item.price}</span>
              <Image
                src={item.currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'}
                alt=""
                width={14}
                height={14}
                className="w-3.5 h-3.5 object-contain"
              />
            </div>
          </div>
        </div>

        {/* Recipient */}
        <p className="text-sm text-slate-400">
          Dla: <span className="font-semibold text-slate-200">{receiverLabel}</span>
        </p>

        {/* Balance */}
        {balance && (
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>Twoje środki:</span>
            <div className="flex items-center gap-1 text-amber-400">
              <Image src="/icons/Coins_money.png" alt="" width={12} height={12} className="w-3 h-3 object-contain" />
              <span className="font-semibold">{balance.coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1 text-cyan-400">
              <Image src="/icons/Diamond_Gems.png" alt="" width={12} height={12} className="w-3 h-3 object-contain" />
              <span className="font-semibold">{balance.gems}</span>
            </div>
          </div>
        )}

        {!canAfford && balance && (
          <p className="text-xs text-rose-400 font-medium">Niewystarczające środki</p>
        )}

        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors">
            Anuluj
          </button>
          <button
            onClick={handleGift}
            disabled={sending || !canAfford || !balance}
            className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
            Podaruj
          </button>
        </div>
      </div>
    </div>
  )
}
