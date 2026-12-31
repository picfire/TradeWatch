import { describe, expect, it } from 'vitest'
import { instrumentKey, parseInstrument } from './marketData'

describe('instrumentKey', () => {
  it('returns the ticker alone when no MIC is provided', () => {
    expect(instrumentKey({ ticker: 'AAPL', mic: null })).toBe('AAPL')
  })

  it('appends the MIC separated by a colon', () => {
    expect(instrumentKey({ ticker: 'AAPL', mic: 'XNGS' })).toBe('AAPL:XNGS')
  })
})

describe('parseInstrument', () => {
  it.each([
    ['AAPL', { ticker: 'AAPL', mic: null }],
    ['  aapl  ', { ticker: 'AAPL', mic: null }],
    ['brk.b', { ticker: 'BRK.B', mic: null }],
    ['a-b', { ticker: 'A-B', mic: null }],
    ['AAPL:XNGS', { ticker: 'AAPL', mic: 'XNGS' }],
    ['  brk.b:xnys ', { ticker: 'BRK.B', mic: 'XNYS' }],
    ['A'.repeat(24), { ticker: 'A'.repeat(24), mic: null }],
  ])('parses valid symbol %j', (input, expected) => {
    expect(parseInstrument(input)).toEqual(expected)
  })

  it.each([
    '',
    '   ',
    '.AAPL',
    '-AAPL',
    'AAPL$',
    'AAP L',
    'AAPL/USD',
    'A'.repeat(25),
    'AAPL:',
    'AAPL:XN',
    'AAPL:XNGSX',
    'AAPL:XNG$',
    'AAPL:XNGS:EXTRA',
    ':XNGS',
  ])('rejects invalid symbol %j', (input) => {
    expect(parseInstrument(input)).toBeNull()
  })
})
