(() => {
  const entrada = document.getElementById('entrada-tour');
  const foto = document.getElementById('entrada-foto');
  const comodo = document.getElementById('entrada-comodo');
  const repetir = document.getElementById('entrada-repetir');
  const status = document.getElementById('entrada-status');
  const url = new URL(location.href);
  const simular = url.searchParams.get('falha3d') === '1';
  if (url.searchParams.get('origem') === 'capa') {
    document.addEventListener('DOMContentLoaded', () => {
      const ficha = '../unidades/casa-' + entrada.dataset.casa + '/';
      document.querySelectorAll('a[href="' + ficha + '"]').forEach(link => {
        link.href = '../#casas';
        link.addEventListener('click', e => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          try { sessionStorage.setItem('cn-volta', entrada.dataset.casa); } catch (_) {}
        });
        link.textContent = '‹ Voltar às casas';
      });
    }, { once: true });
  }

  let pronto = false;
  let somenteFotos = false;
  const porFotos = document.getElementById('entrada-fotos');
  const anuncio = document.getElementById('tour-anuncio');
  let verificando = false;
  let indisponivel = false;
  let ultimaAmostra = -Infinity;
  let limite;

  function selecionar(valor) {
    if ([...comodo.options].some(opcao => opcao.value === valor)) comodo.value = valor;
    const casa = entrada.dataset.casa;
    const base = '../img/fotos/c' + casa + '-' + comodo.value;
    if (/^(fachada|garagem|jardim)$/.test(comodo.value)) foto.removeAttribute("srcset");
    else foto.srcset = base + '-p.jpg?v=render-8824 800w, ' + base + '.jpg?v=render-8824 1600w';
    foto.src = base + '.jpg?v=render-8824';
    foto.alt = comodo.selectedOptions[0].text + ' da Casa ' + casa;
  }

  function abrirFotos() {
    somenteFotos = true;
    document.dispatchEvent(new Event('tour-foto'));
    const atual = [...comodo.options].find(opcao => opcao.text === window.__curStop);
    if (atual) selecionar(atual.value);
    clearTimeout(limite);
    document.getElementById('tour-conteudo')?.setAttribute('inert', '');
    entrada.hidden = false;
    status.textContent = 'Visita por fotos. Selecione um ambiente.';
    porFotos.hidden = true;
    repetir.textContent = 'Abrir tour 3D';
    repetir.hidden = false;
    comodo.focus();
  }

  function falha() {
    if (somenteFotos) return;
    if (indisponivel) return;
    const conteudo = document.getElementById('tour-conteudo');
    const moviaFoco = conteudo?.contains(document.activeElement);
    if (pronto) {
      const atual = [...comodo.options].find(opcao => opcao.text === window.__curStop);
      if (atual) selecionar(atual.value);
    }
    indisponivel = true;
    pronto = false;
    clearTimeout(limite);
    conteudo?.setAttribute('inert', '');
    entrada.hidden = false;
    status.textContent = 'Tour 3D indisponível no momento. Explore pelas imagens.';
    porFotos.hidden = true;
    repetir.hidden = false;
    if (moviaFoco) comodo.focus();
  }

  function aguardar() {
    clearTimeout(limite);
    if (!pronto && !indisponivel && !somenteFotos && !document.hidden) limite = setTimeout(falha, 12000);
  }

  function quadroTemCena(renderer) {
    const gl = renderer.getContext();
    if (gl.isContextLost()) return false;
    const pixel = new Uint8Array(4);
    const cores = new Set();
    for (const x of [0.2, 0.5, 0.8]) {
      for (const y of [0.2, 0.5, 0.8]) {
        gl.readPixels(Math.floor(gl.drawingBufferWidth * x), Math.floor(gl.drawingBufferHeight * y),
          1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        cores.add((pixel[0] >> 4) * 256 + (pixel[1] >> 4) * 16 + (pixel[2] >> 4));
        if (cores.size > 1) return true;
      }
    }
    return cores.size > 1;
  }

  selecionar(url.searchParams.get('comodo'));
  porFotos.addEventListener('click', abrirFotos);
  comodo.addEventListener('change', () => selecionar(comodo.value));
  repetir.addEventListener('click', () => {
    url.searchParams.delete('falha3d');
    url.searchParams.set('comodo', comodo.value);
    location.assign(url);
  });
  document.addEventListener('visibilitychange', aguardar);
  document.addEventListener('webglcontextlost', falha, true);
  window.addEventListener('error', evento => {
    if (!pronto && evento instanceof ErrorEvent) falha();
  }, true);
  aguardar();

  window.entradaTour = {
    simular,
    falha,
    abrirFotos,
    get soFotos() { return somenteFotos; },
    get podeIniciar() { return !somenteFotos && !indisponivel; },
    get pronto() { return pronto; },
    quadro(renderer, abrirComodo) {
      const canvas = renderer.domElement;
      if (simular || indisponivel || somenteFotos || pronto || verificando || document.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
      const agora = performance.now();
      if (agora - ultimaAmostra < 200) return;
      ultimaAmostra = agora;
      if (!quadroTemCena(renderer)) return;
      verificando = true;
      // O quadro recém-desenhado tem uma oportunidade de chegar à tela.
      requestAnimationFrame(() => {
        verificando = false;
        if (indisponivel || somenteFotos || document.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
        abrirComodo(comodo.value === 'fachada' ? null : comodo.selectedOptions[0].text);
        pronto = true;
        clearTimeout(limite);
        document.getElementById('tour-conteudo').removeAttribute('inert');
        const moviaFoco = entrada.contains(document.activeElement);
        entrada.hidden = true;
        performance.mark('tour-visivel');
        window.dispatchEvent(new Event('tour-pronto'));
        anuncio.textContent = 'Tour 3D disponível.';
        if (moviaFoco) {
          const iniciar = document.getElementById('bTour');
          (iniciar?.getClientRects().length ? iniciar : canvas).focus({preventScroll:true});
        }
      });
    },
  };
})();
