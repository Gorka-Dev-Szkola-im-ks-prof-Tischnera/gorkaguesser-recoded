import { Loading } from './parts'

/** The frame of the panel before anything is known about who is asking. */
export function PanelLoading() {
  return (
    <div className="adm">
      <div className="wp13-frame">
        <div className="aside2"><div className="brand">GórkaGuesser</div></div>
        <main id="tresc" tabIndex={-1} className="main2">
          <header className="top2" />
          <div className="body2 wp13-body"><Loading /></div>
        </main>
      </div>
    </div>
  )
}
