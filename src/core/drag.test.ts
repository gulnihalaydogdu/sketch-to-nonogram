import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { dragAxis } from './drag.ts'

describe('dragAxis', () => {
  it('waits until the pointer has clearly moved', () => {
    assert.equal(dragAxis(0, 0), null)
    assert.equal(dragAxis(7, 0), null)
    assert.equal(dragAxis(0, -7), null)
  })

  it('follows the stronger direction and never both', () => {
    assert.equal(dragAxis(20, 3), 'row')
    assert.equal(dragAxis(-20, 3), 'row')
    assert.equal(dragAxis(3, 20), 'col')
    assert.equal(dragAxis(3, -20), 'col')
    assert.equal(dragAxis(12, 12), 'row')
  })
})
