const links = [...document.querySelectorAll('[data-photo]')];
const dialog = document.querySelector('#foto');
const house = location.pathname.match(/\/unidades\/casa-([12])\/(?:index\.html)?$/);
if (house) document.querySelectorAll('a[href$="#casas"]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    try { sessionStorage.setItem('cn-volta', house[1]); } catch (_) {}
  });
});
if (dialog && typeof dialog.showModal === 'function') {
  const photo = dialog.querySelector('img');
  const caption = dialog.querySelector('p');
  caption.setAttribute('role', 'status');
  caption.setAttribute('aria-atomic', 'true');
  let index = 0;
  let opener;

  function show(position) {
    index = (position + links.length) % links.length;
    const link = links[index];
    photo.src = link.href;
    photo.alt = link.querySelector('img').alt;
    caption.textContent = photo.alt + ' · ' + (index + 1) + ' de ' + links.length;
  }

  links.forEach((link, position) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener = link;
    show(position);
    dialog.showModal();
    dialog.querySelector('[data-close]').focus();
  }));
  dialog.querySelector('[data-prev]').onclick = () => show(index - 1);
  dialog.querySelector('[data-next]').onclick = () => show(index + 1);
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => opener?.focus());
  const initialPhoto = new URLSearchParams(location.search).get('foto');
  const selected = links.find(link => link.dataset.photo === initialPhoto);
  if (selected) selected.click();
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const destino = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: links.length - 1
    }[event.key];
    if (typeof destino !== 'number') return;
    event.preventDefault();
    show(destino);
  });
}

const visit = document.querySelector('#agendar');
if (visit) {
  const allUnits = visit.href;
  const unit = document.querySelector('#unidade-visita');
  const period = document.querySelector('#periodo-visita');
  function updateVisit() {
    const url = new URL(unit.selectedOptions[0].dataset.whatsapp || allUnits);
    if (period.value) {
      const message = url.searchParams.get('text');
      url.searchParams.set('text', message + ' Para mim, é melhor ' + period.value.toLowerCase() + '.');
    }
    visit.href = url.href;
  }
  unit.addEventListener('change', updateVisit);
  period.addEventListener('change', updateVisit);
  updateVisit();
}

const video = document.querySelector('video');
if (video) {
  function showVideoError() {
    video.hidden = true;
    document.querySelector('[data-video-error]').hidden = false;
  }
  video.addEventListener('error', showVideoError);
  if (video.error) showVideoError();
}
