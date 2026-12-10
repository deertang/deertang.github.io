// Keep the activation header in sync with the homepage's responsive navigation.
(() => {
  const header = document.querySelector('header');
  const menu = header.querySelector('#phone-menu');
  const toggle = header.querySelector('#clip-toggle');
  const nav = header.querySelector('nav');
  const phone = matchMedia('(max-width:760px)');
  function placeNavigation() {
    if (menu.open) menu.close();
    if (phone.matches) menu.querySelector('.clip-panel').append(nav);
    else toggle.before(nav);
  }
  toggle.addEventListener('click', () => {
    menu.showModal();
    toggle.setAttribute('aria-expanded', 'true');
  });
  menu.addEventListener('close', () => toggle.setAttribute('aria-expanded', 'false'));
  menu.addEventListener('click', event => {
    if (event.target === menu || event.target.closest('button,a')) menu.close();
  });
  phone.addEventListener('change', placeNavigation);
  placeNavigation();
})();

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
