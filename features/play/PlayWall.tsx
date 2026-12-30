'use client'

import type { CSSProperties } from 'react'
import { HalftoneWall } from '@/components/redesign/HalftoneWall'
import { useLayout } from '@/components/redesign/useLayout'
import type { ModeId } from './modes'

const Star = ({ className = '', style }: { className?: string; style: CSSProperties }) => <span className={`fstar ${className}`} style={style}><i /><b /></span>
const Swirl = ({ className = '', style }: { className?: string; style: CSSProperties }) => (
  <svg className={`swirl ${className}`} viewBox="0 0 120 120" style={style}>
    <path d="M60,60 a5,5 0 0 1 10,0 a10,10 0 0 1 -20,0 a15,15 0 0 1 30,0 a20,20 0 0 1 -40,0 a25,25 0 0 1 50,0 a30,30 0 0 1 -60,0" fill="none" stroke="#e9ddfb" strokeWidth="7" strokeLinecap="round" />
  </svg>
)

/** The wall of the play screen: more torn paper and stickers than any other page has. A phone's hangs from the notch and shrinks with the layout, a computer's is stretched over the window. */
export function PlayWall({ tint, guest, links }: { tint: ModeId; guest: boolean; /** six links in the corner instead of three: no star under them */ links?: boolean }) {
  const { phone, scale, safe } = useLayout()
  return (
    <div aria-hidden>
      <HalftoneWall tint={tint} />
      {phone ? (
        <div style={{ position: 'absolute', inset: 0, zoom: scale }}>
          <div style={{ position: 'absolute', inset: 0, top: safe.top }}>
            <div className="sheet sway" style={{ left: -84, top: 64, width: 230, height: 200, rotate: '-16deg' }}><i className="sh tornTB" /><i className="rng tornTB" /></div>
            <div className="sheet" style={{ left: -60, right: -60, top: 170, height: 388, rotate: '-7deg' }}><i className="sh tornTB" /><i className="ed tornTB" /><i className="chk tornTB" /></div>
            <div className="sheet sway" style={{ right: -52, top: 352, width: 112, height: 226, rotate: '10deg', animationDelay: '-2s' }}><i className="sh tornTB" /><i className="str tornTB" /></div>
            <div className="sheet" style={{ left: -10, right: -10, bottom: -12, height: 336 + safe.bottom }}><i className="ed tornT" style={{ inset: '-6px 0 0' }} /><i className="dk tornT" /></div>
            <Swirl className="pltall" style={{ left: 8, top: 440, width: 92, height: 92 }} />
            <span className="y y-cd" style={{ right: -18, top: 84, width: 88, height: 88 }} />
            <span className="y y-flw" style={{ left: -40, top: 226, width: 116, height: 116 }} />
            <span className="y y-px" style={{ left: 102, top: 94, width: 38, height: 34, rotate: '12deg' }} />
            <span className="y y-fly pltall" style={{ left: 6, top: 376, width: 76, height: 60, rotate: '-16deg' }} />
            <Star style={{ left: 300, top: 168, width: 66, height: 66 }} />
            <Star className={links ? 'pltall' : ''} style={{ left: 322, top: 470, width: 48, height: 48, animationDelay: '-3s' }} />
            {!guest && <Star style={{ left: 60, bottom: 122 + safe.bottom, width: 30, height: 30, animationDelay: '-2.2s' }} />}
            {!guest && <Star style={{ left: 318, bottom: 120 + safe.bottom, width: 24, height: 24, animationDelay: '-1s' }} />}
          </div>
        </div>
      ) : (
        <>
          <div className="sheet sway" style={{ left: '-8%', top: '3%', width: '34%', height: '44%', rotate: '-14deg' }}><i className="sh tornTB" /><i className="rng tornTB" /></div>
          <div className="sheet" style={{ left: '-6%', right: '-6%', top: '24%', height: '48%', rotate: '-4deg' }}><i className="sh tornTB" /><i className="ed tornTB" /><i className="chk tornTB" /></div>
          <div className="sheet sway" style={{ left: '80%', top: '30%', width: '8%', height: '44%', rotate: '9deg', animationDelay: '-2s' }}><i className="sh tornTB" /><i className="str tornTB" /></div>
          <div className="sheet" style={{ left: -10, right: -10, bottom: -12, height: '25%' }}><i className="ed tornT" style={{ inset: '-7px 0 0' }} /><i className="dk tornT" /></div>
          <Swirl style={{ left: '13%', top: '62%', width: '15vh', height: '15vh' }} />
          <span className="y y-cd" style={{ left: '68%', top: '12%', width: '15vh', height: '15vh' }} />
          <span className="y y-flw" style={{ left: '13%', top: '20%', width: '17vh', height: '17vh' }} />
          <span className="y y-bal" style={{ left: '77%', top: '58%', width: '13vh', height: '17vh', rotate: '8deg' }} />
          <span className="y y-fon" style={{ left: '13%', top: '76%', width: '8vh', height: '14vh', rotate: '-12deg' }} />
          <span className="y y-fly" style={{ left: '22%', top: '14%', width: '11vh', height: '9vh', rotate: '-16deg' }} />
          <span className="y y-px" style={{ left: '27%', top: '84%', width: '6vh', height: '5.3vh', rotate: '10deg' }} />
          <span className="y y-star" style={{ left: '30%', top: '5%', width: '8vh', height: '8vh' }} />
          <Star style={{ left: '60%', top: '17%', width: '10vh', height: '10vh' }} />
          <Star style={{ left: '19%', top: '46%', width: '6vh', height: '6vh', animationDelay: '-1.6s' }} />
          {!links && <Star style={{ left: '84%', top: '84%', width: '5vh', height: '5vh', animationDelay: '-3s' }} />}
        </>
      )}
    </div>
  )
}
