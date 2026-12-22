// Scope this adapter to the APM bundle. The SDK's enhanced metrics also read
// localStorage on load, which throws when the browser blocks site storage.
export const localStorage = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // Storage may be disabled or out of space. Never replace it with cookies.
    }
  },
}
