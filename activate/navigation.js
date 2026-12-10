// Keep the activation header in sync with the homepage's responsive navigation.
(() => {
  const header = document.querySelector('header');
  const menu = header.querySelector('#phone-menu');
  const toggle = header.querySelector('#clip-toggle');
  const nav = header.querySelector('nav');
  const download = header.querySelector('.black');
  const phone = matchMedia('(max-width:760px)');
  function placeNavigation() {
    if (menu.open) menu.close();
    if (phone.matches) menu.querySelector('.clip-panel').append(nav, download);
    else toggle.before(nav, download);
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
