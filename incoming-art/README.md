# incoming-art/

Drop Codex renders here. Everything in this folder except this README is
ignored by git, so nothing raw gets committed by accident.

## The three steps

1. **Generate.** Paste the prompts you need from `docs/archive/codex-reference.md`
   into Codex (`node scripts/intakeArt.mjs --list` says which art is still
   missing), and attach `docs/archive/codex-reference-board.png` as the style
   reference. Save every image under the exact name its prompt gives
   (`sticker-gg.png`, `og-home.png` ...). Codex suffixes such
   as `_1`, ` (1)`, `-copy` or a timestamp are fine; the intake drops them.

2. **Drop and check.** Put the PNGs in this folder (subfolders are fine), then
   run a dry pass. It does the whole cut in a temp folder and changes nothing:

   ```bash
   node scripts/intakeArt.mjs --dry
   ```

   Read the table. `UNMATCHED` means the file name has no inventory id in it
   (`node scripts/intakeArt.mjs --list` prints every id), `FAILED` means the cut
   came out opaque or empty (usually a backdrop that was not flat white:
   regenerate it), `skipped` means that art is already delivered.

3. **Take it in.**

   ```bash
   node scripts/intakeArt.mjs
   ```

   Each matched file is die-cut (`scripts/diecut.mjs`), given its white
   sticker rim, sized, audited and written to its place under `public/`. A
   chat sticker goes live at once: the intake sets `delivered: true` for it in
   `lib/chatStickers.ts`. Everything else is listed under "Still to wire in
   code" with the exact line to change. Look at the art in the app, commit `public/` and `lib/chatStickers.ts`, then empty this folder.

## Options

| Flag | What it does |
|---|---|
| `--dry` | Cut, size and audit in a temp folder; write nothing to the repo. |
| `--in <dir>` | Read renders from another folder instead of this one. |
| `--force` | Replace art that is already delivered (refused without it). |
| `--list` | Every inventory id, its target, size and whether it is delivered. |
| `--check-doc` | Check that every id has exactly one prompt in the reference sheet. |

Exit code 1 means at least one file failed or did not match.
