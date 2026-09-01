import Image from 'next/image'
import { GGIcon, GGEmptyState } from '@/components/gg'
import { META_LINE, TH, ROW, TAPE } from './styleTokens'
import type { Panorama } from './types'

/** The 'Panoramy' tab: status header row + the panorama table with row actions. */
export default function PanoramaListTab({
  panoramas,
  isModOnly,
  onEdit,
  onToggleActive,
}: {
  panoramas: Panorama[]
  isModOnly: boolean
  onEdit: (panorama: Panorama) => void
  onToggleActive: (panorama: Panorama) => void
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="gg-meta">
          <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{panoramas.length}</span> PANORAM
        </span>
        <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>
          W GRZE: {panoramas.filter((p) => p.isActive).length}
        </span>
        <span className={`${TAPE} bg-[var(--gg-track)] text-[var(--gg-muted)]`}>
          UKRYTE: {panoramas.filter((p) => !p.isActive).length}
        </span>
      </div>

      <div className="gg-surface overflow-hidden">
        <div className="gg-panel-head">
          <span className={`w-[62px] flex-none ${TH}`}>Podgl.</span>
          <span className={`flex-1 ${TH}`}>Nazwa</span>
          <span className={`hidden w-[110px] flex-none sm:block ${TH}`}>Pozycja</span>
          <span className={`w-[86px] flex-none ${TH}`}>Status</span>
          <span className={`w-[52px] flex-none text-right ${TH}`}>Akcje</span>
        </div>
        {panoramas.map((p) => (
          <div key={p.id} className={`${ROW} ${!p.isActive ? 'opacity-60' : ''}`}>
            <div className="relative h-[42px] w-[62px] flex-none overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
              <Image src={p.panoramaPath} alt={p.name} fill className="object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{p.name}</p>
              <p className={META_LINE}>PIĘTRO {p.floor} · x {Math.round(p.x)} · y {Math.round(p.y)}</p>
            </div>
            <span className="hidden w-[110px] flex-none font-num text-[14px] text-[var(--gg-ink)] tabular-nums sm:block">
              {Math.round(p.x)} · {Math.round(p.y)}
            </span>
            <span className="w-[86px] flex-none">
              <span className={`${TAPE} ${p.isActive ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                {p.isActive ? 'Aktywna' : 'Ukryta'}
              </span>
            </span>
            <span className="flex w-[52px] flex-none justify-end gap-2">
              <button
                type="button"
                onClick={() => onEdit(p)}
                title="Edytuj"
                className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
              >
                <GGIcon group="fun" name="paintbrush" size={20} alt="Edytuj" />
              </button>
              {!isModOnly && (
                <button
                  type="button"
                  onClick={() => onToggleActive(p)}
                  title={p.isActive ? 'Ukryj panoramę' : 'Przywróć panoramę'}
                  className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                >
                  <GGIcon group="fun" name={p.isActive ? 'cross' : 'checkmark'} size={20} alt={p.isActive ? 'Ukryj' : 'Przywróć'} />
                </button>
              )}
            </span>
          </div>
        ))}
        {panoramas.length === 0 && (
          <GGEmptyState
            className="py-11"
            icon={<GGIcon group="nature" name="mountain" size={44} ink className="opacity-50" />}
            title="brak panoram"
            hint="DODAJ PIERWSZĄ LOKACJĘ"
          />
        )}
      </div>
    </>
  )
}
