(() => {
  'use strict';
  const button = document.getElementById('open-app');
  if (!button) return;
  let attempt = null;

  function cancel() {
    if (attempt) clearTimeout(attempt.timer);
    attempt = null;
  }

  function goToHomepage(current) {
    if (attempt !== current) return;
    if (document.visibilityState === 'hidden') {
      cancel();
      return;
    }
    cancel();
    window.location.assign('https://tinytypezoo.com/');
  }

  function resume() {
    if (!attempt || document.visibilityState === 'hidden') return;
    const current = attempt;
    clearTimeout(current.timer);
    const remaining = current.deadline - Date.now();
    if (remaining <= 0) goToHomepage(current);
    else current.timer = setTimeout(() => goToHomepage(current), remaining);
  }

  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    cancel();
    if (document.visibilityState === 'hidden') return;
    attempt = { deadline: Date.now() + 2000, timer: null };
    resume();
    // Do not preventDefault: the user's tap follows tinytype://home directly.
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') cancel();
    else resume();
  });
  window.addEventListener('pagehide', cancel);
  window.addEventListener('pageshow', event => {
    if (event.persisted) cancel();
  });
  // A system protocol prompt can suspend the timer. Check the original
  // deadline again when it closes, without treating blur as an app launch.
  window.addEventListener('focus', resume);
})();
