import assert from "node:assert/strict"
import test from "node:test"
import { getLetterLoupe } from "../src/components/letters/letter-zoom-geometry"

for (const phoneWidth of [320, 390, 430]) {
    const viewport = { left: 0, top: 0, width: phoneWidth, height: 680 }
    const frame = { left: 16, top: 16, width: phoneWidth - 32, height: 648 }
    const params = { frame, viewport, naturalWidth: 1000, naturalHeight: 1500, touch: true, clampToPhoto: true }
    const letterTop = frame.top + (frame.height - frame.width * 1.5) / 2

    test(`lens fits ${phoneWidth}px and magnifies the actual touch point`, () => {
        const point = { x: phoneWidth * 0.9, y: letterTop + 40 }
        const lens = getLetterLoupe({ ...params, point })
        assert.ok(lens)
        assert.ok(lens.left >= frame.left)
        assert.ok(lens.left + lens.width <= frame.left + frame.width + 0.0001)
        assert.ok(lens.top >= frame.top)
        assert.ok(lens.top + lens.height <= frame.top + frame.height)
        assert.equal(lens.backgroundLeft, lens.width / 2 - (point.x - frame.left) * 2)
        assert.ok(Math.abs(lens.backgroundTop - (lens.height / 2 - 80)) < 0.0001)
    })

    test(`drag past the photo at ${phoneWidth}px clamps the sample, not the lens visibility`, () => {
        const point = { x: frame.left - 10, y: letterTop - 15 }
        assert.equal(getLetterLoupe({ ...params, point, clampToPhoto: false }), null)
        const lens = getLetterLoupe({ ...params, point })
        assert.ok(lens)
        assert.equal(lens.backgroundLeft, lens.width / 2)
        assert.equal(lens.backgroundTop, lens.height / 2)
    })
}

test("touch lens flips below a finger near the top edge and stays above near the bottom", () => {
    const viewport = { left: 0, top: 0, width: 390, height: 500 }
    const frame = { left: 16, top: 16, width: 358, height: 468 }
    const params = { frame, viewport, naturalWidth: 800, naturalHeight: 1400, touch: true, clampToPhoto: false }
    const nearTop = getLetterLoupe({ ...params, point: { x: 195, y: 30 } })
    const nearBottom = getLetterLoupe({ ...params, point: { x: 195, y: 460 } })
    assert.ok(nearTop && nearBottom)
    assert.ok(nearTop.top > 30)
    assert.ok(nearBottom.top + nearBottom.height < 460)
})

test("desktop cursor retains hover zoom on the letter, but hides in landscape letterboxing", () => {
    const frame = { left: 32, top: 32, width: 1000, height: 740 }
    const viewport = { left: 0, top: 0, width: 1064, height: 804 }
    const params = { frame, viewport, naturalWidth: 2000, naturalHeight: 1000, touch: false, clampToPhoto: false }
    assert.equal(getLetterLoupe({ ...params, point: { x: 520, y: 70 } }), null)
    const lens = getLetterLoupe({ ...params, point: { x: 532, y: 402 } })
    assert.ok(lens)
    assert.equal(lens.width, 440)
    assert.equal(lens.height, 200)
    assert.equal(lens.left + lens.width / 2, 532)
    assert.equal(lens.top + lens.height / 2, 402)
})
