import { useSyncExternalStore } from 'react'
import { subscribeBuildCaps, wellnessBuild } from './build-caps.js'

const DEFAULT_COLORS = { light: '#f2f2f7', dark: '#000000' }
const WELLNESS_COLORS = { light: '#eee9dd', dark: '#181917' }

// Old profiles and new copies both carry the original dark default. Derive the
// Android display preference here so opening one never changes its synced data.
export function effectiveTheme(S, wellness = wellnessBuild()) {
  if (S?.theme === 'light' || S?.theme === 'system') return S.theme
  if (wellness && !S?.edited?.theme && !S?.themeSet) return 'light'
  return 'dark'
}

export function useTheme(S) {
  const wellness = useSyncExternalStore(subscribeBuildCaps, wellnessBuild, wellnessBuild)
  return { theme: effectiveTheme(S, wellness), colors: wellness ? WELLNESS_COLORS : DEFAULT_COLORS }
}

export function chooseTheme(s, value) {
  // Picking Dark from the new light default leaves the stored value unchanged,
  // so the normal per-setting edit stamp alone would miss that choice.
  if (wellnessBuild() && value === 'dark' && s.theme === value && !s.edited?.theme) s.themeSet = true
  s.theme = value
}
