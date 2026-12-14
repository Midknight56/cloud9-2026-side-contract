import assert from 'node:assert/strict'

// Compare the browser's painted decoration with the same rectangle after
// removing its background. A successful SVG request alone cannot prove it drew.
export async function checkArtwork(page, expected = 'visible') {
  const art = page.locator('.hinge')
  assert.equal(await art.getAttribute('aria-hidden'), 'true')
  if (expected === 'hidden') {
    assert.ok(await art.isHidden())
    return
  }
  const shape = await art.evaluate((node) => {
    const bounds = node.getBoundingClientRect()
    const siblings = [...node.parentElement.children].filter(child => child !== node)
    return {
      url: getComputedStyle(node).backgroundImage,
      width: bounds.width,
      height: bounds.height,
      clear: siblings.every(sibling => {
        const other = sibling.getBoundingClientRect()
        return bounds.left >= other.right || bounds.right <= other.left ||
          bounds.bottom <= other.top || bounds.top >= other.bottom
      })
    }
  })
  assert.ok(shape.url.includes('hinge.svg'))
  assert.ok(shape.width >= 196 && shape.height >= 80 && shape.clear)
  if (expected === 'visible') {
    await page.evaluate(async () => {
      const image = new Image()
      image.src = '/hinge.svg'
      await image.decode()
    })
  }
  const before = await art.screenshot()
  await art.evaluate(n => n.style.setProperty('background-image', 'none'))
  const blank = await art.screenshot()
  await art.evaluate(n => n.style.removeProperty('background-image'))
  if (expected === 'visible') {
    assert.ok(before.length > blank.length + 1500, 'The header artwork must paint visible detail')
  } else {
    assert.equal(expected, 'missing')
    assert.ok(before.equals(blank), 'A failed illustration request must leave the slot clear')
  }
}
