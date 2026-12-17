
const header = document.querySelector('.topo');
const menu = document.querySelector('#menu');
const menuButton = document.querySelector('.menu-btn');

function setMenu(open) {
  menu.classList.toggle('aberto', open);
  menuButton.setAttribute('aria-expanded', String(open));
}
menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('aberto')));
menu.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('aberto')) {
    setMenu(false);
    menuButton.focus();
  }
});
function updateHeader() {
  header.classList.toggle('rolou', scrollY > 24);
}
addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

const gallery = [...document.querySelectorAll('.mosaico a')];
const dialog = document.querySelector('.luz');
const photo = dialog.querySelector('img');
const caption = dialog.querySelector('p');
let current = 0;

function showPhoto(index) {
  current = (index + gallery.length) % gallery.length;
  const link = gallery[current];
  photo.src = link.href;
  photo.alt = link.querySelector('img').alt;
  caption.textContent = link.closest('[data-decoracao]')
    ? photo.alt + ' · Sugestão de decoração'
    : photo.alt;
}
gallery.forEach((link, index) => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showPhoto(index);
    dialog.showModal();
  });
});
dialog.querySelector('.fechar').addEventListener('click', () => dialog.close());
dialog.querySelector('.ant').addEventListener('click', () => showPhoto(current - 1));
dialog.querySelector('.prox').addEventListener('click', () => showPhoto(current + 1));
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(current - 1);
  if (event.key === 'ArrowRight') showPhoto(current + 1);
});
