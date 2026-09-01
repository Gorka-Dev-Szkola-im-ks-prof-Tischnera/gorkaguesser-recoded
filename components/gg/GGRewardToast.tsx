'use client'

import { toast } from 'sonner'
import { ggArt, type GGArtKey } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- design art is served straight
   from /public at a fixed size; the optimiser adds a request per sticker for
   no benefit. */

export interface GGRewardToastOptions {
  /** Headline, e.g. "Tygodniówka odebrana". Rendered uppercase. */
  title: string
  /** Small mono line under the headline — what the payout was for. */
  note?: string
  coins?: number
  gems?: number
  xp?: number
  /** A named, non-currency payout (a cosmetic, a chest, a boost). */
  item?: string
  /** Override the hero sticker; otherwise picked from what was awarded. */
  art?: GGArtKey
  /** Label on the tape strip. Defaults to "Nagroda". */
  tape?: string
  durationMs?: number
}

interface Pill {
  art: GGArtKey
  amount: number
  label: string
  bg: string
}

/** Gems alone get the gem chest, XP alone the orb burst; coins win otherwise. */
function heroArt(o: GGRewardToastOptions): GGArtKey {
  if (o.art) return o.art
  if (o.item) return 'chestGoldBurst'
  if (o.coins) return 'coinBurst'
  if (o.gems) return 'chestGem'
  if (o.xp) return 'sparkleStar'
  return 'chestGoldBurst'
}

function pills(o: GGRewardToastOptions): Pill[] {
  const out: Pill[] = []
  if (o.coins) out.push({ art: 'coin', amount: o.coins, label: 'monet', bg: 'var(--gg-yellow)' })
  if (o.gems) out.push({ art: 'gem', amount: o.gems, label: 'gemów', bg: 'var(--gg-cyan)' })
  if (o.xp) out.push({ art: 'xpOrb', amount: o.xp, label: 'XP', bg: 'var(--gg-lime)' })
  return out
}

function RewardCard({ options, onClose }: { options: GGRewardToastOptions; onClose: () => void }) {
  const rows = pills(options)

  return (
    <>
      <span className="gg-reward-toast__tape">{options.tape ?? 'Nagroda'}</span>
      <button type="button" className="gg-reward-toast__close" onClick={onClose} aria-label="Zamknij">
        ✕
      </button>

      <div className="gg-reward-toast">
        <img
          src={ggArt(heroArt(options))}
          alt=""
          aria-hidden
          draggable={false}
          className="gg-reward-toast__hero"
        />

        <div className="gg-reward-toast__body">
          <p className="gg-reward-toast__title">{options.title}</p>
          {options.note && <p className="gg-reward-toast__note">{options.note}</p>}

          {(rows.length > 0 || options.item) && (
            <div className="gg-reward-toast__pills">
              {rows.map((p) => (
                <span key={p.label} className="gg-reward-toast__pill" style={{ background: p.bg }}>
                  <img src={ggArt(p.art)} alt="" aria-hidden draggable={false} />
                  +{p.amount.toLocaleString('pl-PL')}
                  <span>{p.label}</span>
                </span>
              ))}
              {options.item && (
                <span
                  className="gg-reward-toast__pill"
                  style={{ background: 'var(--gg-pink)', color: '#fff' }}
                >
                  <img src={ggArt('sparkleStar')} alt="" aria-hidden draggable={false} />
                  <span>{options.item}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/**
 * The toast for actually being paid out.
 *
 * Every other notification in the app is a line of text; a reward is the one
 * moment worth a whole sticker, so this one gets the payout art, a tape label
 * and the amounts in the numeral face. It rides inside the same `.gg-toast`
 * card as the rest (sonner drops custom JSX straight into that element), so
 * the stack, the swipe and the stripe all still behave — see the reward block
 * in globals.css.
 */
export function ggRewardToast(options: GGRewardToastOptions) {
  return toast.custom((id) => <RewardCard options={options} onClose={() => toast.dismiss(id)} />, {
    duration: options.durationMs ?? 5200,
    classNames: { toast: 'gg-toast--reward' },
  })
}
