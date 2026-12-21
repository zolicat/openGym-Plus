import { useEffect } from 'react'

let native
export async function loadWeekly() {
  if (!native) native = import('@capacitor/core').then(({ Capacitor, registerPlugin }) =>
    Capacitor.isPluginAvailable('Weekly') ? { api: registerPlugin('Weekly') } : {})
  return native
}

export function useWeeklyOpen(ready, navigate) {
  useEffect(() => {
    if (!ready) return
    let disposed = false
    let listener
    loadWeekly().then(async ({ api }) => {
      if (disposed || !api) return
      const consume = async () => {
        if (disposed) return
        const { open, issue } = await api.consumeOpen()
        if (open && !disposed && /^\d{4}-\d{2}-\d{2}$/.test(issue)) {
          navigate('/wellness?tab=weekly&issue=' + issue)
        }
      }
      listener = await api.addListener('open', () => consume().catch(() => {}))
      if (disposed) listener.remove()
      else await consume()
    }).catch(() => {})
    return () => { disposed = true; listener?.remove() }
  }, [ready, navigate])
}

