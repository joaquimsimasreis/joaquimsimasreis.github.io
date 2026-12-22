/* Tour 3D — painel "Sol e luz" (identidade Altura).
   Junta num só botão o que antes eram três controles soltos na tela do celular:
   hora do dia (posição do sol), "Luz realista" e "Ver vazia/mobiliada".
   Não troca nenhuma função do tour: o slider só repassa o valor para o controle de hora que já existe (#hr),
   e "Ver vazia" é o mesmo botão de antes, apenas movido para dentro do painel.
   "Luz realista" (#lz) fica sempre na tela, acima de "Luzes acesas": antes ia para o painel só quando
   já existia neste momento, e mudava de lugar de uma abertura para outra.
   Se algo não existir na página, o script não faz nada e a interface continua como estava. */
(function () {
  'use strict';
  if (window.__tourPele) return;
  var hr = document.getElementById('hr');
  if (!hr || !document.body) return;
  window.__tourPele = 1;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var SOL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>';

  /* rótulos para quem usa leitor de tela (no celular alguns botões ficam só com o ícone) */
  var ph = $('#card .ph'), info = $('#cinfo');
  if (ph) ph.setAttribute('aria-label', 'Ver foto realista deste cômodo');
  if (info) info.setAttribute('aria-label', 'Detalhes do cômodo');

  var btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'ajb';
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'ajp');
  btn.setAttribute('aria-label', 'Sol e luz: hora do dia, luz realista e mobília');
  btn.innerHTML = SOL + '<span>Sol e luz</span>';

  var pn = document.createElement('div');
  pn.id = 'ajp'; pn.hidden = true;
  pn.setAttribute('role', 'group'); pn.setAttribute('aria-label', 'Sol e luz');
  pn.innerHTML = '<div class="aj-sol"><div class="aj-lin"><label for="ajr">Posição do sol</label><b id="ajh" aria-live="off">10:00</b></div>' +
    '<input id="ajr" type="range" aria-label="Hora do dia"><div class="aj-esc"><span>Amanhecer</span><span>Entardecer</span></div></div>';
  var conteudo = $('#tour-conteudo') || document.body;
  conteudo.appendChild(btn);
  conteudo.appendChild(pn);


  btn.innerHTML = SOL + '<span>Opções</span>';
  btn.setAttribute('aria-label', 'Opções do tour');
  pn.setAttribute('aria-label', 'Opções do tour');

  function secao(titulo, elementos) {
    const section = document.createElement('section');
    section.className = 'tour-opcoes-secao';
    const heading = document.createElement('h2');
    heading.textContent = titulo;
    section.append(heading, ...elementos.filter(Boolean));
    return section;
  }

  const fechar = document.createElement('button');
  fechar.type = 'button';
  fechar.className = 'tour-fechar-opcoes';
  fechar.setAttribute('aria-label', 'Fechar opções');
  fechar.textContent = '×';
  fechar.addEventListener('click', () => { abrir(false); btn.focus(); });
  const modo = $('#pv');
  const fotos = document.createElement('button');
  fotos.id = 'tour-ver-fotos';
  fotos.type = 'button';
  fotos.textContent = 'Explorar por fotos';
  fotos.addEventListener('click', () => { abrir(false); window.entradaTour?.abrirFotos(); });
  const visual = secao('Visualização', [$('#bOver'), $('#bCut'), $('#bRoof'), $('#bNames'), fotos, modo]);
  const estilo = secao('Estilo', [$('#styles')]);
  const luz = secao('Sol e luz', [...pn.children]);
  const creditos = secao('Créditos', [$('.osm'), $('#cred3d')]);
  pn.replaceChildren(fechar, visual, estilo, luz, creditos);
  for (const comando of [$('#bOver'), $('#bCut')]) {
    comando?.addEventListener('click', () => { abrir(false); btn.focus({preventScroll:true}); });
  }


  var r = $('#ajr', pn), h = $('#ajh', pn);
  var mm = $('#mm');
  if (mm) pn.appendChild(mm);

  function fmt(v) {
    var hh = Math.floor(v), mi = Math.round((v - hh) * 60);
    if (mi === 60) { hh++; mi = 0; }
    return hh + ':' + (mi < 10 ? '0' : '') + mi;
  }
  function sync() {
    r.min = hr.min || 5.5; r.max = hr.max || 19; r.step = hr.step || 0.25; r.value = hr.value;
    h.textContent = fmt(+hr.value);
  }
  r.addEventListener('input', function () {
    hr.value = r.value;
    hr.dispatchEvent(new Event('input', { bubbles: true }));   // quem escuta é o #hr original (setSun)
    h.textContent = fmt(+r.value);
  });
  r.addEventListener('keydown', function (e) { e.stopPropagation(); });   // setas mexem no slider, não na câmera

  function abrir(sim) {
    pn.hidden = !sim;
    btn.setAttribute('aria-expanded', sim ? 'true' : 'false');
    btn.classList.toggle('on', sim);
    if (sim) sync();
  }
  btn.addEventListener('click', function () { const mostrar=pn.hidden; abrir(mostrar); if(mostrar)fechar.focus(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !pn.hidden) { abrir(false); btn.focus(); }
  });
  document.addEventListener('pointerdown', function (e) {
    if (!pn.hidden && !pn.contains(e.target) && !btn.contains(e.target)) abrir(false);
  });
  /* se a hora mudar pela barra da visão geral, o painel acompanha */
  hr.addEventListener('input', function () { if (!pn.hidden) sync(); });
  sync();
})();
