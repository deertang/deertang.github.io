// SDK 1.4.1 also reads the URL for session storage and internal reports outside
// beforeSend. Give the bundle a clean URL without changing the page's location.
const pageUrl = location.origin + location.pathname
export { pageUrl as 'window.location.href' }
