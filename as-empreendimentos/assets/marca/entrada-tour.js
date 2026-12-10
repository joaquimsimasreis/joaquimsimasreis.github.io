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
        link.textContent = '‹ Voltar às casas';
      });
    }, { once: true });
  }

  let pronto = false;
  let verificando = false;
  let indisponivel = false;
  let ultimaAmostra = -Infinity;
  let limite;

  function selecionar(valor) {
    if ([...comodo.options].some(opcao => opcao.value === valor)) comodo.value = valor;
    const casa = entrada.dataset.casa;
    const base = '../img/fotos/c' + casa + '-' + comodo.value;
    foto.srcset = base + '-p.jpg?v=fachadas-20261210 800w, ' + base + '.jpg?v=fachadas-20261210 1600w';
    foto.src = base + '.jpg?v=fachadas-20261210';
    foto.alt = comodo.selectedOptions[0].text + ' da Casa ' + casa;
  }

  function falha() {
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
    repetir.hidden = false;
    if (moviaFoco) comodo.focus();
  }

  function aguardar() {
    clearTimeout(limite);
    if (!pronto && !indisponivel && !document.hidden) limite = setTimeout(falha, 12000);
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
      }
    }
    return cores.size > 1;
  }

  selecionar(url.searchParams.get('comodo'));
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
    get pronto() { return pronto; },
    quadro(renderer, abrirComodo) {
      const canvas = renderer.domElement;
      if (simular || indisponivel || pronto || verificando || document.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
      const agora = performance.now();
      if (agora - ultimaAmostra < 200) return;
      ultimaAmostra = agora;
      if (!quadroTemCena(renderer)) return;
      verificando = true;
      // O quadro recém-desenhado tem uma oportunidade de chegar à tela.
      requestAnimationFrame(() => {
        verificando = false;
        if (indisponivel || document.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
        abrirComodo(comodo.value === 'fachada' ? null : comodo.selectedOptions[0].text);
        pronto = true;
        clearTimeout(limite);
        document.getElementById('tour-conteudo').removeAttribute('inert');
        const moviaFoco = entrada.contains(document.activeElement);
        entrada.hidden = true;
        window.dispatchEvent(new Event('tour-pronto'));
        if (moviaFoco) (document.querySelector('#bTour:not([hidden])') || canvas).focus({preventScroll:true});
      });
    },
  };
})();
