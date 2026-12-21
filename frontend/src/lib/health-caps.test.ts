import { describe, expect, it } from 'vitest'
import { ALL_CAPS, authorizedVitals, bodyExtrasReadable, bodyKindsReadable, canRead, capsOf, gatedHealth, readsFor, vitalsReadable, BODY_READS } from './health-caps.ts'

// v1.4.7, Google Play review 2026-12-11: what the page offers follows the permissions the build
// declares (HealthConnectPlugin status `available`), never a channel name.
const PLAY = capsOf({ available: ['heartRate', 'weight', 'bodyFat', 'leanMass', 'exercise'] })

describe('health caps', () => {
  it('no list (Apple Health, an older native side) means everything, as before', () => {
    for (const st of [null, undefined, {}, { available: 'x' }]) expect(capsOf(st)).toBe(ALL_CAPS)
    expect(vitalsReadable(ALL_CAPS)).toBe(true)
    expect(bodyExtrasReadable(ALL_CAPS)).toBe(true)
    expect(readsFor(BODY_READS, ALL_CAPS)).toEqual(BODY_READS)
    expect(canRead(null, 'history')).toBe(true)
  })

  it('the Play build: no vitals, body fat and lean mass only, no history', () => {
    expect(vitalsReadable(PLAY)).toBe(false)
    expect(bodyExtrasReadable(PLAY)).toBe(false)
    expect([...bodyKindsReadable(PLAY)]).toEqual(['fat', 'lean'])
    expect(readsFor(BODY_READS, PLAY)).toEqual(['bodyFat', 'leanMass'])
    expect(canRead(PLAY, 'history')).toBe(false)
    expect(canRead(PLAY, 'exercise')).toBe(true)
  })

  it('one vital is enough for the switch', () => {
    expect(vitalsReadable(capsOf({ available: ['steps'] }))).toBe(true)
  })

  it('filters old measurements by both declared and granted reads without mutating the cache', () => {
    const day = { sleepMin: 480, rhr: 60, hrv: 27, steps: 2071 }
    const h = { readVitals: true, vitals: { days: { yesterday: day, today: { sleepMin: 430 } } } }
    const status = { platform: 'android', status: 'available', read: { vitals: true, restingHeartRate: true, steps: true, hrv: true } }
    expect(authorizedVitals(h, status)).toEqual({ days: { yesterday: { rhr: 60, steps: 2071, hrv: 27 } } })
    expect(authorizedVitals(h, { ...status, available: ['steps'] })).toEqual({ days: { yesterday: { steps: 2071 } } })
    expect(authorizedVitals(h, { ...status, available: ['weight'] })).toBeNull()
    expect(authorizedVitals(h, { ...status, read: { vitals: true } })).toBeNull()
    expect(authorizedVitals(h, { ...status, status: 'missing' })).toBeNull()
    expect(authorizedVitals({ ...h, readVitals: false }, status)).toBeNull()
    expect(h.vitals.days.yesterday.sleepMin).toBe(480)
    // Apple Health does not expose the read permission flags.
    expect(authorizedVitals(h, { platform: 'ios', status: 'available' })).toEqual(h.vitals)
  })

  it('gatedHealth turns off what the build cannot read, and leaves the file alone', () => {
    const file = { readVitals: true, readBody: true, wHistory: true, readHr: true, vitals: { days: {} } }
    const g = gatedHealth(file, PLAY)
    expect(g).toMatchObject({ readVitals: false, readBody: true, wHistory: false, readHr: true })
    expect(file.readVitals).toBe(true)
    expect(gatedHealth(file, ALL_CAPS)).toBe(file)
    expect(gatedHealth(file, capsOf({ available: ['heartRate'] })).readBody).toBe(false)
    expect(gatedHealth(null, PLAY)).toBe(null)
  })
})
