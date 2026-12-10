// Match the fixed header to the section currently beneath it.
(() => {
  const header = document.querySelector('header');
  const downloads = document.getElementById('app-download');
  if (!downloads) return;
  let scheduled = false;
  function update() {
    header.classList.toggle('feature-header', downloads.getBoundingClientRect().top <= header.getBoundingClientRect().bottom);
    scheduled = false;
  }
  window.addEventListener('scroll', () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
