import assert from 'node:assert/strict'
import { TenFrames, award } from '../rules.js'
for (const [rolls, score] of [
  [Array(12).fill(10), 300],
  [Array(21).fill(5), 150],
  [Array(20).fill(0), 0],
  [Array(10).fill([9, 0]).flat(), 90],
  [[10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1], 167],
  [[...Array(18).fill(0), 10, 0, 10], 20],
  [[...Array(18).fill(0), 0, 10, 10], 20],
]) {
  const b = new TenFrames()
  for (const roll of rolls) b.roll(roll)
  assert.equal(b.total, score)
  assert.ok(b.done)
}
assert.equal(award(10, 0, 1).points, 150)
assert.equal(award(2, 0, 2).points, 45)
assert.equal(award(4, 0, 4).points, 55)
console.log('Scoring tests passed')
