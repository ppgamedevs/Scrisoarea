type Box = { left: number; top: number; width: number; height: number }
type Point = { x: number; y: number }

const MAX_WIDTH = 440
const MAX_HEIGHT = 200
const ZOOM = 2
const TOUCH_GAP = 28

function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value))
}

export function getLetterLoupe({
    frame, viewport, naturalWidth, naturalHeight, point, touch, clampToPhoto,
}: {
    frame: Box
    viewport: Box
    naturalWidth: number
    naturalHeight: number
    point: Point
    touch: boolean
    clampToPhoto: boolean
}) {
    if (naturalWidth <= 0 || naturalHeight <= 0 || frame.width <= 0 || frame.height <= 0) return null

    const scale = Math.min(frame.width / naturalWidth, frame.height / naturalHeight)
    const photoWidth = naturalWidth * scale
    const photoHeight = naturalHeight * scale
    const x = point.x - frame.left - (frame.width - photoWidth) / 2
    const y = point.y - frame.top - (frame.height - photoHeight) / 2
    if (!clampToPhoto && (x < 0 || y < 0 || x > photoWidth || y > photoHeight)) return null

    // Inset the lens inside the visible portion of the fullscreen frame, including after browser zoom.
    const left = Math.max(frame.left, viewport.left + 8)
    const top = Math.max(frame.top, viewport.top + 8)
    const right = Math.min(frame.left + frame.width, viewport.left + viewport.width - 8)
    const bottom = Math.min(frame.top + frame.height, viewport.top + viewport.height - 8)
    if (right <= left || bottom <= top) return null

    const width = Math.min(MAX_WIDTH, right - left)
    const height = Math.min(MAX_HEIGHT, (bottom - top) * (touch ? 0.3 : 1))
    let lensTop = point.y - height / 2
    if (touch) {
        const above = point.y - TOUCH_GAP - height
        const below = point.y + TOUCH_GAP
        // Prefer showing the magnified part above the finger, except near the top edge.
        lensTop = above >= top || below + height > bottom ? above : below
    }

    return {
        left: clamp(point.x - width / 2, left, right - width),
        top: clamp(lensTop, top, bottom - height),
        width,
        height,
        backgroundWidth: photoWidth * ZOOM,
        backgroundHeight: photoHeight * ZOOM,
        backgroundLeft: width / 2 - clamp(x, 0, photoWidth) * ZOOM,
        backgroundTop: height / 2 - clamp(y, 0, photoHeight) * ZOOM,
    }
}
