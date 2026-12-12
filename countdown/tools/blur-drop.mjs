#!/usr/bin/env node
/*
 * Robi z dowolnego zdjęcia zamazany podgląd dropu: countdown/assets/drop-blur.webp.
 *
 *   node countdown/tools/blur-drop.mjs zdjecie.jpg
 *   node countdown/tools/blur-drop.mjs zdjecie.jpg --reveal
 *
 * Bez flagi: zmniejsza zdjęcie do 24 px szerokości, powiększa z powrotem i
 * dokłada rozmycie, więc z oryginału zostają tylko plamy kolorów. Tego pliku
 * nie da się "odmazać", bo szczegóły giną już przy zmniejszeniu.
 *
 * Z --reveal: zapisuje ostre zdjęcie jako countdown/assets/drop-reveal.webp.
 * Ten plik jest publiczny od chwili deployu (każdy może wpisać jego adres),
 * więc dodaj go dopiero tuż przed godziną dropu.
 *
 * Używa sharp z node_modules w katalogu głównym repo. Folder tools/ nie trafia
 * do obrazu Dockera (patrz .dockerignore).
 */
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const assets = resolve(here, '..', 'assets')

// Kadr karty dropu na stronie: 16:10.
const OUT_W = 640
const OUT_H = 400
// Szerokość, do której zdjęcie jest zmniejszane. Mniej = mniej szczegółów.
const TINY_W = 24
const TINY_H = Math.round((TINY_W * OUT_H) / OUT_W)
// Tło pod przezroczyste fragmenty (np. PNG z grafiką): ciemny fiolet ze strony.
const BACKDROP = '#241b33'

const args = process.argv.slice(2)
const reveal = args.includes('--reveal')
const input = args.find((a) => !a.startsWith('--'))

if (!input) {
  console.error('Podaj zdjęcie: node countdown/tools/blur-drop.mjs zdjecie.jpg [--reveal]')
  process.exit(1)
}

const src = resolve(process.cwd(), input)
if (!existsSync(src)) {
  console.error(`Nie ma pliku: ${src}`)
  process.exit(1)
}

const out = resolve(assets, reveal ? 'drop-reveal.webp' : 'drop-blur.webp')
if (out === src) {
  console.error('Plik wejściowy i wyjściowy to ten sam plik. Podaj oryginał spoza countdown/assets.')
  process.exit(1)
}

if (reveal) {
  await sharp(src)
    .rotate()
    .flatten({ background: BACKDROP })
    .resize(OUT_W * 2, OUT_H * 2, { fit: 'cover' })
    .webp({ quality: 80 })
    .toFile(out)
  console.log(`Zapisano ostre zdjęcie: ${out}`)
  console.log('UWAGA: po deployu każdy może je otworzyć pod /assets/drop-reveal.webp.')
  console.log('Wrzuć je dopiero tuż przed godziną dropu.')
} else {
  // 1. Zmniejszenie do kilku pikseli: tu giną wszystkie szczegóły.
  const tiny = await sharp(src)
    .rotate()
    .flatten({ background: BACKDROP })
    .resize(TINY_W, TINY_H, { fit: 'cover' })
    .blur(0.6)
    .png()
    .toBuffer()

  // 2. Powiększenie z powrotem i mocne rozmycie, żeby nie było widać kratki.
  await sharp(tiny)
    .resize(OUT_W, OUT_H, { kernel: 'cubic' })
    .blur(18)
    .modulate({ saturation: 1.15 })
    .webp({ quality: 70 })
    .toFile(out)

  console.log(`Zapisano zamazany podgląd (${OUT_W}x${OUT_H}, z ${TINY_W} px): ${out}`)
}
