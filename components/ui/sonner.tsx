"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { ggIcon, type GGIconGroup } from "@/lib/ggAssets"

/* eslint-disable @next/next/no-img-element -- design art is served straight
   from /public at a fixed size; the optimiser adds a request per toast for no
   benefit. */

/**
 * A toast glyph, drawn from the design's own icon set rather than a line-icon
 * library. The chip it sits in is styled in globals.css (`.gg-toast [data-icon]`)
 * and picks up the type colour.
 */
function ToastGlyph({ group, name }: { group: GGIconGroup; name: string }) {
  return <img src={ggIcon(group, name)} alt="" aria-hidden draggable={false} />
}

/**
 * The app's toaster.
 *
 * `unstyled` is deliberate: every one of sonner's card rules is gated behind
 * `[data-styled='true']`, so turning it off hands the whole surface to the GG
 * token layer in globals.css. The stock treatment — a rounded panel, and with
 * `richColors` a flat green success banner — was the last thing in the app
 * that looked like it came from a component library rather than the design.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: <ToastGlyph group="fun" name="checkmark" />,
        info: <ToastGlyph group="ui" name="bubble-dots" />,
        warning: <ToastGlyph group="ui" name="bubble-alert" />,
        error: <ToastGlyph group="fun" name="cross" />,
        loading: <ToastGlyph group="ui" name="refresh" />,
      }}
      style={{ "--width": "384px" } as React.CSSProperties}
      duration={4000}
      closeButton
      toastOptions={{
        duration: 4000,
        unstyled: true,
        classNames: {
          toast: "gg-toast",
          success: "gg-toast--success",
          error: "gg-toast--error",
          warning: "gg-toast--warning",
          info: "gg-toast--info",
          loading: "gg-toast--loading",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
