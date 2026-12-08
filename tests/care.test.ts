import { describe, it, expect } from 'vitest'
import { mapsUrl, telUrl, leaveAt, consumption, BRING } from '../src/lib/life'

describe('care & home helpers', () => {
  it('maps and phone links', () => {
    expect(mapsUrl('12 rue Didouche, Alger')).toBe('https://www.google.com/maps/search/?api=1&query=12%20rue%20Didouche%2C%20Alger')
    expect(mapsUrl('Ghardaïa', true)).toBe('https://maps.apple.com/?q=Gharda%C3%AFa')
    expect(telUrl('+213 (0) 555-12 34')).toBe('tel:+21305551234')
  })
  it('time to leave = start − travel − 10 min', () => { expect(leaveAt('09:30', 25)).toBe('08:55'); expect(leaveAt('09:30', null)).toBeNull() })
  it('what to bring depends on the kind of care', () => { expect(BRING.lab).toContain('br_fasting'); expect(BRING.pediatrician).toContain('br_health_book') })
  it('meter consumption per day', () => {
    const c = consumption([{ date: '2026-11-01', value: 1000 }, { date: '2026-11-11', value: 1050 }, { date: '2026-12-01', value: 1150 }])
    expect(c).toEqual([{ from: '2026-11-01', to: '2026-11-11', used: 50, perDay: 5 }, { from: '2026-11-11', to: '2026-12-01', used: 100, perDay: 5 }])
  })
})
