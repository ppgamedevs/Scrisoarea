"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"

import { getLetterLoupe } from "./letter-zoom-geometry"

const MAGNIFIER_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><circle cx='13' cy='13' r='7.5' fill='white' stroke='black' stroke-width='2'/><path d='M18.5 18.5 L27 27' stroke='black' stroke-width='2.5' stroke-linecap='round'/></svg>`
)}") 13 13, zoom-in`

export function LetterPhotoZoom({ src, alt }: { src: string; alt: string }) {
    const [open, setOpen] = useState(false)
    const frameRef = useRef<HTMLDivElement>(null)
    const imgRef = useRef<HTMLImageElement>(null)
    const loupeRef = useRef<HTMLDivElement>(null)
    const closeRef = useRef<HTMLButtonElement>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const activePointer = useRef<number | null>(null)
    const closeTimer = useRef<number | null>(null)

    useEffect(() => {
        if (!open) return
        const trigger = triggerRef.current
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setOpen(false)
        }
        window.addEventListener("keydown", onKeyDown)
        closeRef.current?.focus()
        return () => {
            activePointer.current = null
            if (closeTimer.current !== null) {
                window.clearTimeout(closeTimer.current)
                closeTimer.current = null
            }
            trigger?.focus({ preventScroll: true })
            document.body.style.overflow = previousOverflow
            window.removeEventListener("keydown", onKeyDown)
        }
    }, [open])

    function hideLoupe() {
        const loupe = loupeRef.current
        const frame = frameRef.current
        if (loupe) loupe.style.opacity = "0"
        if (frame) frame.style.cursor = MAGNIFIER_CURSOR
    }

    function moveLoupe(event: React.PointerEvent<HTMLDivElement>, clampToPhoto = false) {
        const frame = frameRef.current
        const image = imgRef.current
        const loupe = loupeRef.current
        if (!frame || !image || !loupe) return false

        const viewport = window.visualViewport
        const position = getLetterLoupe({
            frame: frame.getBoundingClientRect(),
            viewport: {
                left: viewport?.offsetLeft ?? 0,
                top: viewport?.offsetTop ?? 0,
                width: viewport?.width ?? window.innerWidth,
                height: viewport?.height ?? window.innerHeight,
            },
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            point: { x: event.clientX, y: event.clientY },
            touch: event.pointerType !== "mouse",
            clampToPhoto,
        })
        if (!position) {
            hideLoupe()
            return false
        }

        loupe.style.left = `${position.left}px`
        loupe.style.top = `${position.top}px`
        loupe.style.width = `${position.width}px`
        loupe.style.height = `${position.height}px`
        loupe.style.backgroundSize = `${position.backgroundWidth}px ${position.backgroundHeight}px`
        loupe.style.backgroundPosition = `${position.backgroundLeft}px ${position.backgroundTop}px`
        loupe.style.opacity = "1"
        frame.style.cursor = "none"
        return true
    }

    function startDrag(event: React.PointerEvent<HTMLDivElement>) {
        if (event.pointerType === "mouse" || !event.isPrimary || activePointer.current !== null) return
        if (!moveLoupe(event)) return
        event.preventDefault()
        activePointer.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
    }

    function trackPointer(event: React.PointerEvent<HTMLDivElement>) {
        if (activePointer.current === event.pointerId) moveLoupe(event, true)
        else if (activePointer.current === null && event.pointerType === "mouse") moveLoupe(event)
    }

    function stopDrag(event: React.PointerEvent<HTMLDivElement>) {
        if (activePointer.current !== event.pointerId) return
        activePointer.current = null
        hideLoupe()
    }

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Mărește scrisoarea"
                className="relative flex aspect-[4/3] max-h-[200px] w-full cursor-zoom-in items-center justify-center overflow-hidden bg-slate-100 max-[359px]:max-h-[168px] md:aspect-[4/3] md:max-h-none"
            >
                {/* Use a single preview image. Do not copy revocable child media into the shared optimizer cache. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={src}
                    alt={alt}
                    decoding="async"
                    fetchPriority="high"
                    className="relative w-full h-full object-contain z-10 drop-shadow-xl"
                />
            </button>
            {open && typeof document !== "undefined"
                ? createPortal(
                      <div className="fixed inset-0 z-[120]" role="dialog" aria-modal="true" aria-label={alt}>
                          <button
                              type="button"
                              aria-label="Închide"
                              className="absolute inset-0 touch-manipulation bg-slate-950/85"
                              onClick={() => setOpen(false)}
                          />
                          <button
                              ref={closeRef}
                              type="button"
                              aria-label="Închide"
                              className="absolute right-4 top-4 z-30 flex h-11 w-11 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white text-slate-900 shadow-lg hover:bg-slate-100"
                              onClick={() => setOpen(false)}
                              onPointerUp={(event) => {
                                  if (event.pointerType === "mouse" || !event.isPrimary) return
                                  const target = document.elementFromPoint(event.clientX, event.clientY)
                                  if (!event.currentTarget.contains(target)) return
                                  // Let the native click close first. Keep the dialog in place so
                                  // a delayed touch click cannot land on the underlying page.
                                  if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
                                  closeTimer.current = window.setTimeout(() => setOpen(false), 400)
                              }}
                          >
                              <X aria-hidden="true" className="pointer-events-none h-5 w-5" />
                          </button>
                          <p className="pointer-events-none absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-30 w-max max-w-[calc(100%_-_2rem)] -translate-x-1/2 rounded-2xl bg-black/60 px-4 py-2 text-center text-sm text-white">
                              Glisează degetul sau mișcă mouse-ul peste scrisoare.
                          </p>
                          <div
                              ref={frameRef}
                              className="absolute inset-4 z-10 touch-none md:inset-8"
                              style={{ cursor: MAGNIFIER_CURSOR }}
                              onPointerDown={startDrag}
                              onPointerMove={trackPointer}
                              onPointerUp={stopDrag}
                              onPointerCancel={stopDrag}
                              onLostPointerCapture={stopDrag}
                              onPointerLeave={() => {
                                  if (activePointer.current === null) hideLoupe()
                              }}
                          >
                              <img
                                  ref={imgRef}
                                  src={src}
                                  alt=""
                                  draggable={false}
                                  className="pointer-events-none h-full w-full select-none object-contain"
                              />
                          </div>
                          <div
                              ref={loupeRef}
                              aria-hidden="true"
                              className="pointer-events-none fixed z-20 rounded-md border-4 border-white shadow-2xl"
                              style={{
                                  opacity: 0,
                                  boxSizing: "border-box",
                                  backgroundOrigin: "border-box",
                                  backgroundImage: `url(${src})`,
                                  backgroundRepeat: "no-repeat",
                                  backgroundColor: "#f8f5ef",
                              }}
                          />
                      </div>,
                      document.body
                  )
                : null}
        </>
    )
}
