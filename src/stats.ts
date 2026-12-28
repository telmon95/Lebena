// Send named game events to GoatCounter so the dashboard can count plays, shots, and finishes.
type Hit = { path: string; title?: string; event?: boolean; no_session?: boolean }

declare global {
  interface Window {
    goatcounter?: { count?: (vars: Hit) => void }
  }
}

export function track(path: string, title: string) {
  const send = () => window.goatcounter?.count?.({ path, title, event: true, no_session: true })
  if (window.goatcounter?.count) { send(); return }
  let n = 0
  const id = window.setInterval(() => {
    if (window.goatcounter?.count) { window.clearInterval(id); send() }
    else if (++n > 50) window.clearInterval(id)
  }, 100)
}
