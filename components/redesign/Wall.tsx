import { HalftoneWall, type WallTint } from './HalftoneWall'

const Star = ({ style }: { style: React.CSSProperties }) => (
  <span className="fstar" style={style}>
    <i />
    <b />
  </span>
)

/** The wall behind every screen: the live halftone, sheets of torn paper and a few loose stickers. */
export function Wall({ tint, phone }: { tint: WallTint; phone: boolean }) {
  return (
    <div aria-hidden>
      <HalftoneWall tint={tint} />
      {phone ? (
        <>
          <div className="sheet sway" style={{ left: -90, top: 44, width: 220, height: 170, rotate: '-16deg' }}><i className="sh tornTB" /><i className="rng tornTB" /></div>
          <div className="sheet" style={{ left: -60, right: -60, top: 96, height: 150, rotate: '-6deg' }}><i className="sh tornTB" /><i className="ed tornTB" /><i className="chk tornTB" /></div>
          <span className="y y-cd" style={{ right: -20, top: 70, width: 78, height: 78 }} />
          <Star style={{ left: 330, top: 170, width: 40, height: 40 }} />
        </>
      ) : (
        <>
          <div className="sheet sway" style={{ left: '-8%', top: '2%', width: '30%', height: '38%', rotate: '-14deg' }}><i className="sh tornTB" /><i className="rng tornTB" /></div>
          <div className="sheet" style={{ left: '-6%', right: '-6%', top: '9%', height: '26%', rotate: '-3deg' }}><i className="sh tornTB" /><i className="ed tornTB" /><i className="chk tornTB" /></div>
          <div className="sheet sway" style={{ left: '1%', top: '74%', width: '9%', height: '30%', rotate: '9deg', animationDelay: '-2s' }}><i className="sh tornTB" /><i className="str tornTB" /></div>
          <span className="y y-cd" style={{ left: '61%', top: '4%', width: '13vh', height: '13vh' }} />
          <span className="y y-fon" style={{ left: '2%', top: '80%', width: '7vh', height: '12vh', rotate: '-12deg' }} />
          <span className="y y-star" style={{ left: '93%', top: '15%', width: '8vh', height: '8vh' }} />
          <Star style={{ left: '47%', top: '13%', width: '8vh', height: '8vh' }} />
          <Star style={{ left: '96%', top: '62%', width: '5vh', height: '5vh', animationDelay: '-1.6s' }} />
        </>
      )}
    </div>
  )
}
