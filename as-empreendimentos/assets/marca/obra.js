(function () {
  'use strict';
  /* Dados da obra: é o que muda de um empreendimento para outro. */
  var V = '?v=render-8824';
  var OBRA = {
    nome: 'Residencial Casa Nobre',
    whats: '5548999674084',
    casas: {
      1: { nome: 'Casa 1', fotos: [['c1-fachada', 'Fachada'], ['c1-jardim', 'Entrada e jardim'], ['c1-garagem', 'Garagem coberta'], ['c1-sala', 'Sala'], ['c1-cozinha', 'Cozinha'], ['c1-suite', 'Suíte'], ['c1-quarto1', 'Quarto 1'], ['c1-quarto2', 'Quarto 2'], ['c1-banheiro', 'Banheiro']] },
      2: { nome: 'Casa 2', fotos: [['c2-fachada', 'Fachada'], ['c2-jardim', 'Entrada e jardim'], ['c2-gourmet', 'Espaço gourmet'], ['c2-sala', 'Sala'], ['c2-cozinha', 'Cozinha'], ['c2-suite', 'Suíte 1'], ['c2-quarto', 'Suíte 2'], ['c2-banho-suite', 'Banheiro da suíte 1'], ['c2-garagem', 'Garagem coberta']] }
    }
  };

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var zap = function (texto) { return 'https://wa.me/' + OBRA.whats + '?text=' + encodeURIComponent(texto); };

  /* ---------- galeria ---------- */
  var mosaico = $('#mosaico'), atual = 1, casaDaGaleria;
  function galeria(n) {
    if (casaDaGaleria === n) return;
    casaDaGaleria = n;
    var c = OBRA.casas[n];
    mosaico.innerHTML = c.fotos.map(function (f, i) {
      return '<button type="button" class="foto" data-i="' + i + '" aria-label="Ampliar: ' + f[1] + ' da ' + c.nome + '">' +
        '<img src="img/fotos/' + f[0] + (/-(fachada|jardim|garagem)$/.test(f[0]) ? '.jpg' : '-p.jpg') + V + '" alt="' + f[1] + ' da ' + c.nome + '" width="800" height="450" loading="lazy" decoding="async"><span>' + f[1] + '</span></button>';
    }).join('');
  }

  /* ---------- escolha da casa: vale para capa, fotos, vídeo e mensagens ---------- */
  var video = $('#video'), tocar = $('#tocar'), aviso = $('#aviso');
  var pertoDoVideo = !('IntersectionObserver' in window);
  function mostrarPoster() {
    video.poster = 'img/fotos/c' + atual + (atual === 1 ? '-video.jpg' : '-fachada.jpg') + V;
  }
  if (!pertoDoVideo) {
    var poster = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      pertoDoVideo = true;
      mostrarPoster();
      poster.disconnect();
    }, {rootMargin:'350px'});
    poster.observe(video);
  }
  function escolher(n, daPessoa) {
    atual = n;
    $$('[data-abrir]').forEach(function (link) {
      link.href = 'casa-' + n + '/?origem=capa';
      link.setAttribute('aria-label', 'Abrir tour 3D da Casa ' + n);
    });
    $$('.barra a[data-wa], .capa a[data-wa]').forEach(function (link) {
      link.href = zap('Olá! Quero agendar uma visita à Casa ' + n + ' do ' + OBRA.nome + '.');
      link.setAttribute('aria-label', 'Agendar visita à Casa ' + n);
    });
    $$('[data-troca] button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.value === n)); });
    $$('.palco img').forEach(function (i) {
      var fora = +i.dataset.casa !== n;
      if (!fora && i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; }
      i.classList.toggle('fora', fora);
      i.setAttribute('aria-hidden', String(fora));
    });
    $$('.fatos[data-casa]').forEach(function (u) { u.hidden = +u.dataset.casa !== n; });
    galeria(n);
    if (video.dataset.casa !== String(n)) {
      video.pause();
      video.dataset.casa = n;
      video.controls = false;
      if (pertoDoVideo) mostrarPoster();
      video.removeAttribute('src');
      video.load();
      video.setAttribute('aria-label', 'Vídeo do passeio pela Casa ' + n);
      tocar.hidden = n !== 1;
      aviso.hidden = n === 1;
      aviso.textContent = n === 1 ? 'O vídeo não carregou.' : '';
      var alternativa = document.createElement('a');
      alternativa.href = 'casa-' + n + '/?origem=capa';
      alternativa.textContent = 'Abrir tour 3D da Casa ' + n;
      aviso.appendChild(alternativa);
    }
    if (daPessoa) {
      $$('a[data-wa="livre"]').forEach(function (a) {
        a.href = zap('Olá! Quero agendar uma visita à Casa ' + n + ' do ' + OBRA.nome + '.');
      });
      var r = $('input[name="casa"][data-n="' + n + '"]');
      if (r) { r.checked = true; recado(); }
    }
  }
  $$('[data-troca] button').forEach(function (b) {
    b.addEventListener('click', function () { escolher(+b.value, true); });
  });
  $$('[data-ver-fotos]').forEach(function (a) {
    a.addEventListener('click', function () { escolher(+a.dataset.verFotos, true); });
  });

  /* ---------- vídeo ---------- */
  function falhou() { tocar.hidden = true; aviso.hidden = false; }
  tocar.addEventListener('click', function () {
    if (atual !== 1) return;
    video.src = 'video/tour-casa-1.mp4' + V;
    video.controls = true;
    tocar.hidden = true;
    video.focus({ preventScroll: true });
    var p = video.play();
    if (p) p.catch(function (e) { if (e.name !== 'AbortError') falhou(); });
  });
  video.addEventListener('error', falhou);

  /* ---------- foto ampliada ---------- */
  var fotoAtiva = null, luz = $('#luz'), grande = $('img', luz), legenda = $('p', luz), i = 0, x0 = null;
  function mostrar(k) {
    var lista = OBRA.casas[atual].fotos;
    i = (k + lista.length) % lista.length;
    grande.src = 'img/fotos/' + lista[i][0] + '.jpg' + V;
    grande.alt = lista[i][1] + ' da ' + OBRA.casas[atual].nome;
    legenda.textContent = grande.alt + ' · ' + (i + 1) + ' de ' + lista.length;
  }
  mosaico.addEventListener('click', function (e) {
    var b = e.target.closest('.foto');
    if (!b) return;
    fotoAtiva = b;
    mostrar(+b.dataset.i);
    luz.showModal();
    document.body.style.overflow = 'hidden';
  });
  $('.ant', luz).addEventListener('click', function () { mostrar(i - 1); });
  $('.prox', luz).addEventListener('click', function () { mostrar(i + 1); });
  $('.fechar', luz).addEventListener('click', function () { luz.close(); });
  luz.addEventListener('close', function () {
    document.body.style.overflow = '';
    if (fotoAtiva) fotoAtiva.focus();
  });
  luz.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') mostrar(i - 1);
    if (e.key === 'ArrowRight') mostrar(i + 1);
  });
  luz.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
  luz.addEventListener('pointerup', function (e) {
    if (x0 === null || e.target.closest('button')) return;
    var d = e.clientX - x0;
    x0 = null;
    if (Math.abs(d) > 45) mostrar(i + (d < 0 ? 1 : -1));
  });

  /* ---------- agendar visita ---------- */
  var form = $('#agenda');
  function recado() {
    var texto = 'Olá! Quero agendar uma visita para conhecer ' + form.elements.casa.value +
      ' do ' + OBRA.nome + '. O melhor período para mim é ' + form.elements.periodo.value + '.';
    $('#recado').textContent = texto;
    $('#enviar').href = zap(texto);
  }
  form.addEventListener('change', function (event) {
    if (event.target.name === 'casa' && event.target.dataset.n) {
      escolher(Number(event.target.dataset.n), true);
    }
    recado();
  });
  recado();

  /* ---------- menu, topo e barra ---------- */
  var menu = $('#menu'), botao = $('.menu-btn'), topo = $('.topo');
  function abrir(sim) {
    menu.classList.toggle('aberto', sim);
    botao.setAttribute('aria-expanded', String(sim));
    document.documentElement.style.overflow = sim ? 'hidden' : '';
  }
  botao.addEventListener('click', function () { abrir(!menu.classList.contains('aberto')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) abrir(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.classList.contains('aberto')) {
      abrir(false);
      botao.focus({preventScroll:true});
    }
  });
  document.addEventListener('focusin', function (e) {
    if (menu.classList.contains('aberto') && !e.target.closest('#menu,.menu-btn')) abrir(false);
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('#menu, .menu-btn')) abrir(false); });
  window.addEventListener('resize', function () { abrir(false); });
  var rolagem = function () { topo.classList.toggle('rolou', window.scrollY > 8); };
  window.addEventListener('scroll', rolagem, { passive: true });
  rolagem();

  if ('IntersectionObserver' in window) {
    var links = $$('a', menu);
    var espia = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) {
          if (a.hash === '#' + e.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach(function (s) { espia.observe(s); });
    new IntersectionObserver(function (es) {
      $('.barra').classList.toggle('some', es[0].isIntersecting);
    }, { threshold: 0.2 }).observe($('#visita'));
  }

  var retorno;
  try {
    retorno = Number(sessionStorage.getItem('cn-volta'));
    sessionStorage.removeItem('cn-volta');
  } catch (_) {}
  if (location.hash === '#casas' && (retorno === 1 || retorno === 2)) escolher(retorno, true);
  else escolher(1, false);
})();
