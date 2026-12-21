// Native Android Back bypasses the WebView's usual dialog cancel event.
// A confirmation can be mounted before its parent in the DOM. Use opening order.
const modals = new Set()

export function showModal(dialog) {
  dialog.showModal()
  modals.add(dialog)
  return () => {
    modals.delete(dialog)
    dialog.close()
  }
}

export function modalTakesBack() {
  const dialog = [...modals].reverse().find(item => item.isConnected && item.open)
  if (!dialog) return false
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
  return true
}
