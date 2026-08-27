'use client'

import { useEffect, useState, useCallback } from 'react'
import { ggArt, ggIcon } from '@/lib/ggAssets'

interface LeaveWarningModalProps {
  isOpen: boolean
  onCancel: () => void
  onLeave: () => void
}

export function LeaveWarningModal({ isOpen, onCancel, onLeave }: LeaveWarningModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-[rgb(11_7_19_/_0.78)] p-5">
      <span aria-hidden className="gg-dots pointer-events-none absolute inset-0" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Opuścić grę?"
        className="relative w-full max-w-sm -rotate-[0.6deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.5)]"
        style={{ animation: 'ggslideup 0.18s ease-out' }}
      >
        <div className="flex items-center gap-2.5 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('hexbtn', 'alert-rb')} alt="" aria-hidden draggable={false} width={26} height={26} className="w-[26px] select-none" />
          <span className="font-display text-[17px] uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}>
            Opuścić grę?
          </span>
        </div>

        <div className="relative flex items-center gap-3 p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('blobNervous')}
            alt=""
            aria-hidden
            draggable={false}
            width={64}
            height={64}
            className="w-16 flex-none select-none object-contain"
            style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.3))' }}
          />
          <p className="m-0 font-ui text-sm text-[var(--gg-muted)]">
            Stracisz postęp tej rundy. Wynik nie zostanie zapisany.
          </p>
        </div>

        <div className="gg-graph flex gap-3 border-t-[3px] border-[var(--gg-edge)] p-4">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 cursor-pointer rounded-[3px] border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-2.5 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] transition-colors hover:border-[var(--gg-lime)] hover:text-[var(--gg-lime)]"
          >
            Zostań
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="flex-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--gg-halo),1px_1px_0_var(--gg-edge)]"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            Wyjdź
          </button>
        </div>
      </div>
    </div>
  )
}

// Hook: intercepts browser back button and shows warning before leaving
export function useLeaveWarning(active: boolean, onLeaveConfirmed: () => void) {
  const [showModal, setShowModal] = useState(false)
  const [pendingLeave, setPendingLeave] = useState(false)

  // Intercept window beforeunload (tab close / refresh)
  useEffect(() => {
    if (!active) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [active])

  const requestLeave = useCallback(() => {
    if (!active) {
      onLeaveConfirmed()
      return
    }
    setShowModal(true)
  }, [active, onLeaveConfirmed])

  const handleCancel = useCallback(() => {
    setShowModal(false)
    setPendingLeave(false)
  }, [])

  const handleConfirm = useCallback(() => {
    setShowModal(false)
    onLeaveConfirmed()
  }, [onLeaveConfirmed])

  return { showModal, requestLeave, handleCancel, handleConfirm }
}
