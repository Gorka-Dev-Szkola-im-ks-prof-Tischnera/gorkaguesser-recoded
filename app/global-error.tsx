'use client'

import { useEffect, useState } from 'react'
import { digestOf } from '@/features/states/digest'

/**
 * The last net: the root layout itself fell over, and this stands in its place. So it brings its own <html>, its own fonts and its own few
 * styles, and uses nothing of the game's: no stylesheet, no wall, no sound, no router (the links are plain ones that load the page anew).
 * See node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md.
 */
const STYLE = `
@font-face{font-family:"GG Titling";src:url("/gg/fonts/GGTitling-Regular.woff2") format("woff2");font-display:swap}
@font-face{font-family:"GG Text";src:url("/gg/fonts/GGText-Regular.woff2") format("woff2");font-display:swap}
@font-face{font-family:"Zupiter";src:url("/gg/fonts/Zupiter.otf") format("opentype");font-display:swap}
*{box-sizing:border-box;margin:0}
html{background:#3a0f86}
body{color:#fff8ec;font:17px/1.45 "GG Text",system-ui,sans-serif;background:radial-gradient(circle,rgba(255,122,192,.34) 24%,transparent 26%) 0 0/16px 16px,linear-gradient(168deg,#3a0f86 0%,#5d18bd 46%,#93209f 100%)}
main{display:flex;min-height:100vh;min-height:100dvh;padding:28px 20px}
section{display:flex;flex-direction:column;align-items:center;gap:20px;width:min(520px,100%);margin:auto;text-align:center}
h1{font:400 clamp(76px,min(30vw,26vh),180px)/.9 "GG Titling",system-ui,sans-serif;color:#ffd02e;transform:rotate(-5deg);paint-order:stroke fill;-webkit-text-stroke:14px #141118;text-shadow:9px 11px 0 rgba(20,9,48,.8)}
strong{display:inline-block;padding:10px 18px 7px;background:#141118;font:400 18px/1.1 "Zupiter","GG Text",sans-serif;text-transform:uppercase;transform:rotate(2deg)}
p{padding:13px 18px 11px;background:rgba(20,9,48,.84)}
small{padding:7px 11px 6px;background:rgba(20,9,48,.84);font:700 12px/1.5 ui-monospace,monospace;color:#e7dcf7}
small a{color:#ffd02e}
.ways{display:flex;flex-wrap:wrap;justify-content:center;gap:14px}
.ways>*{display:inline-grid;place-items:center;min-height:50px;padding:7px 24px 9px;border:0;color:#141118;font:400 18px/1 "GG Titling",system-ui,sans-serif;text-decoration:none;cursor:pointer;clip-path:polygon(0 7%,99% 0,100% 92%,1.5% 100%)}
.again{background:#ffd02e}
.menu{background:#fff8ec}
.ways>:hover{filter:brightness(1.07)}
.ways>:active{transform:translateY(2px)}
.ways>:focus-visible{outline:3px solid #141118;outline-offset:-7px}
small a:focus-visible{outline:3px solid #ffd02e;outline-offset:2px}
`

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const [tries, setTries] = useState(0)
  const digest = digestOf(error)

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="pl">
      <head>
        <meta charSet="utf-8" />
        <title>Coś się wysypało · GórkaGuesser</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        <style dangerouslySetInnerHTML={{ __html: STYLE }} />
      </head>
      <body>
        <main id="tresc">
          <section>
            <h1 aria-label="Błąd po naszej stronie">UPS!</h1>
            <strong>To nasza wina, nie Twoja</strong>
            <p>Górka nie wczytała się do końca. Twoje punkty i przedmioty są bezpieczne.</p>
            <div className="ways">
              <button type="button" className="again" onClick={() => { setTries(tries + 1); retry() }}>Spróbuj jeszcze raz</button>
              <a className="menu" href="/home">Wróć do menu</a>
            </div>
            {(tries > 0 || digest) && (
              <small role="status">
                {tries > 0 && 'Dalej nie działa. Spróbuj za chwilę. '}
                {digest && <>Kod błędu {digest} · podaj go, jeśli piszesz do nas przez <a href="/contact">Kontakt</a>.</>}
              </small>
            )}
          </section>
        </main>
      </body>
    </html>
  )
}
