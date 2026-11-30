import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDateTime } from '../src/utils/date.ts'

test('model creation dates retain their recorded precision', () => {
  assert.equal(formatDateTime('2026-11-30'), '2026-11-30')
  assert.equal(formatDateTime('2024-02-29'), '2024-02-29')
  assert.equal(formatDateTime('2026-02-29'), '-')
  assert.equal(formatDateTime(undefined), '-')
})

test('full timestamps retain local time and support PostgreSQL offsets', () => {
  assert.equal(formatDateTime(new Date(2026, 10, 30, 12, 34, 56)), '2026-11-30 12:34:56')
  assert.equal(
    formatDateTime('2026-11-30 12:34:56.123456+08'),
    formatDateTime('2026-11-30T04:34:56Z')
  )
})
