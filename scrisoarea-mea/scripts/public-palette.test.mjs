import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const css = readFileSync(new URL('../src/app/public-palette.css', import.meta.url), 'utf8')
const tokens = new Map(Array.from(css.matchAll(/--vph-([\w-]+):\s*(#[\da-f]{6});/gi), ([, key, value]) => [key, value]))

function luminance(token) {
    const value = tokens.get(token)
    assert.ok(value, `Missing ${token}`)
    const channels = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255)
        .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function check(a, b, min) {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
    const ratio = (light + 0.05) / (dark + 0.05)
    assert.ok(ratio >= min, `${a}/${b}: ${ratio.toFixed(2)}:1, needs ${min}:1`)
}

test('public text, actions, and verification meet WCAG AA text contrast', () => {
    for (const surface of ['paper', 'sheet', 'sand', 'sage', 'blush']) {
        for (const ink of ['ink', 'subtle', 'clay', 'pine']) check(surface, ink, 4.5)
    }
    check('clay', 'sheet', 4.5)
    check('clay-hover', 'sheet', 4.5)
    check('ochre', 'sand', 4.5)
    check('plum', 'sheet', 4.5)
})

test('input edges and focus stay visible on public surfaces', () => {
    for (const surface of ['paper', 'sheet', 'sand', 'sage', 'blush']) {
        check(surface, 'control', 3)
        check(surface, 'pine', 3)
    }
})
