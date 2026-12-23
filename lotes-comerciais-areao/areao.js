(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const todos = (selector, root = document) => [...root.querySelectorAll(selector)];
  const porId = id => document.getElementById(id);
  const dinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const reais = valor => dinheiro.format(valor);
  const metros = valor => decimal.format(valor) + ' m';
  const area = valor => decimal.format(valor) + ' m²';
  const lote = n => LOTS.find(item => item.n === Number(n));
  const disponivel = item => item.price !== null;
  const situacao = item => disponivel(item) ? 'Disponível' : 'Vendido';
  const metragem = item => MEDIDAS[item.id];
  const rua = item => metragem(item).esquina ? RUAS.silvestre + ' / ' + RUAS.bela : RUAS[metragem(item).rua];
  const frente = item => {
    const medida = metragem(item);
    return metros(medida.frente) + (medida.esquina ? ' / ' + metros(medida.frente2) : '');
  };
  const preco = item => disponivel(item) ? reais(item.price) : '—';
  const porMetro = item => disponivel(item) ? reais(item.price / item.area) : '—';
  const icone = nome => '<svg class="icone" aria-hidden="true"><use href="#i-' + nome + '"/></svg>';
  const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
  const celular = matchMedia('(max-width: 760px)');
  const urlCanonica = $('link[rel="canonical"]').href;

  const capa = porId('explorar');
  const ficha = porId('ficha');
  const regua = porId('regua');
  const menuLotes = porId('menu-lotes');
  const cabecalho = porId('cabecalho');
  const nav = porId('navegacao');
  const abrirLotes = porId('abrir-lotes');
  const abrirNav = porId('abrir-nav');
  const formulario = porId('filtros');
  const linhas = porId('linhas-lotes');
  const comparador = porId('comparador-lotes');
  const barraComparar = porId('barra-comparar');
  const condicoes = porId('lote-condicoes');
  const dica = porId('dica');
  const filtros = { situacao: 'todos', area: null, valor: null };
  const ordem = { campo: 'n', sentido: 1 };
  const comparados = new Set();
  let cena;
  let ativo = 0;
  let realce = 0;
  let origemFicha = null;
  let painel = '';
  let voo = false;
  let giro = false;
  let medidas = false;
  let valores = false;
  let margemAnterior = '';
  let antesComparador = '';
  let consultando = false;
  let quadro = 0;

  const formas = new Map(LOTS.map(item => {
    const pontos = item.points.split(' ').map(par => par.split(',').map(Number));
    const xs = pontos.map(([x]) => x);
    const ys = pontos.map(([, y]) => y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return [item.n, {
      pontos,
      minX,
      minY,
      largura: Math.max(...xs) - minX,
      altura: Math.max(...ys) - minY,
      centro: [xs.reduce((a, x) => a + x, 0) / 4, ys.reduce((a, y) => a + y, 0) / 4]
    }];
  }));
  const larguraComum = Math.max(...[...formas.values()].map(forma => forma.largura)) + 18;
  const alturaComum = Math.max(...[...formas.values()].map(forma => forma.altura)) + 18;

  function silhueta(item, comCotas = false) {
    const { pontos, largura, altura, centro } = formas.get(item.n);
    // Quadro de cerca de 311 x 114 px: a medida sai sempre com 13 px, seja qual for o lote.
    const escala = Math.min(250 / largura, 78 / altura);
    const fonte = 13 / escala;
    const larguraVista = comCotas ? 311 / escala : larguraComum;
    const alturaVista = comCotas ? 114 / escala : alturaComum;
    const vista = [centro[0] - larguraVista / 2, centro[1] - alturaVista / 2, larguraVista, alturaVista];
    const cotas = comCotas ? pontos.map(([x, y], i) => {
      const [xx, yy] = pontos[(i + 1) % 4];
      const comprimento = Math.hypot(xx - x, yy - y);
      const mx = (x + xx) / 2 + (yy - y) / comprimento * fonte * 1.04;
      const my = (y + yy) / 2 - (xx - x) / comprimento * fonte * .76;
      let angulo = Math.atan2(yy - y, xx - x) * 180 / Math.PI;
      if (angulo > 90 || angulo < -90) angulo += 180;
      const texto = metros(metragem(item).lados[i]);
      return '<text x="' + mx + '" y="' + my + '" font-size="' + fonte
        + '" transform="rotate(' + angulo + ' ' + mx + ' ' + my + ')">' + texto + '</text>';
    }).join('') : '';
    const rotulo = comCotas
      ? 'role="img" aria-label="Lados do lote, a partir do topo em sentido horário: ' + metragem(item).lados.map(metros).join(', ') + '"'
      : 'aria-hidden="true"';
    return '<svg class="' + (comCotas ? 'ficha-forma' : 'mini-forma') + '" viewBox="' + vista.join(' ') + '" '
      + rotulo + '><polygon class="' + (disponivel(item) ? '' : 'vendido') + '" points="' + item.points + '"/>' + cotas + '</svg>';
  }

  function poligonos(interativos) {
    return LOTS.map(item => '<polygon points="' + item.points + '"'
      + (interativos ? ' data-lote="' + item.n + '"' : '') + '/>').join('');
  }

  function montarSeletor(el) {
    el.innerHTML = '<svg viewBox="0 317 1500 377" aria-hidden="true">' + poligonos(true) + '</svg>'
      + '<div class="regua-botoes">' + LOTS.map(item =>
        '<button type="button" data-lote="' + item.n + '" aria-pressed="false">' + item.id + '</button>'
      ).join('') + '</div>';
    el.addEventListener('click', evento => {
      const alvo = evento.target.closest('[data-lote]');
      if (!alvo) return;
      const origem = alvo.closest('button') || el.querySelector('button[data-lote="' + alvo.dataset.lote + '"]');
      if (el === menuLotes) irAoLote(alvo.dataset.lote, abrirLotes);
      else selecionar(alvo.dataset.lote, { origem, focar: evento.detail === 0 });
    });
    el.addEventListener('keydown', evento => {
      const botao = evento.target.closest('button[data-lote]');
      const passos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 };
      const passo = passos[evento.key];
      if (!botao || (!passo && evento.key !== 'Home' && evento.key !== 'End')) return;
      evento.preventDefault();
      const i = Number(botao.dataset.lote) - 1;
      const proximo = evento.key === 'Home' ? 1 : evento.key === 'End' ? LOTS.length
        : (i + passo + LOTS.length) % LOTS.length + 1;
      $('button[data-lote="' + proximo + '"]', el).focus();
    });
  }

  function montarMapas() {
    const marca = LOTS.map(item => 'M' + item.points.replaceAll(',', ' ') + 'Z').join('');
    $('.svg-defs defs').insertAdjacentHTML('beforeend', '<path id="silhueta-marca" d="' + marca + '"/>');
    montarSeletor(regua);
    montarSeletor(menuLotes);
    regua.hidden = abrirLotes.hidden = abrirNav.hidden = false;
    porId('mapa-poligonos').innerHTML = poligonos(true);
    porId('local-poligonos').innerHTML = poligonos(false);
    porId('rua-bela').textContent = RUAS.bela;
    porId('rua-silvestre').textContent = RUAS.silvestre;
    const mapa = porId('mapa-svg');
    mapa.addEventListener('click', evento => {
      const item = lote(evento.target.dataset.lote);
      if (item && atende(item)) selecionar(item.n);
    });
    mapa.addEventListener('pointermove', evento => {
      if (evento.pointerType === 'mouse') mostrarDica(evento.target.dataset.lote, evento.clientX, evento.clientY);
    });
    mapa.addEventListener('pointerleave', ocultarDica);
  }

  function atualizarSeletores() {
    todos('[data-lote]', regua).concat(todos('[data-lote]', menuLotes), todos('[data-lote]', porId('mapa-svg'))).forEach(el => {
      const item = lote(el.dataset.lote);
      el.classList.toggle('vendido', !disponivel(item));
      el.classList.toggle('ativo', item.n === ativo);
      el.classList.toggle('realce', item.n === realce);
      el.classList.toggle('fora', !atende(item));
      if (el.matches('button')) {
        el.setAttribute('aria-pressed', String(item.n === ativo));
        el.setAttribute('aria-label', 'Lote ' + item.id + ', ' + situacao(item));
      }
    });
  }

  function mostrarDica(n, x, y) {
    const item = lote(n);
    if (!item || !atende(item)) {
      ocultarDica();
      return;
    }
    if (dica.dataset.lote !== item.id || dica.hidden) {
      dica.dataset.lote = item.id;
      dica.innerHTML = '<strong>Lote ' + item.id + '</strong>' + area(item.area)
        + ' · ' + (disponivel(item) ? preco(item) : 'Vendido');
    }
    dica.hidden = false;
    const { offsetWidth: w, offsetHeight: h } = dica;
    dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 15)) + 'px';
    dica.style.top = Math.max(8, y + h + 16 < innerHeight ? y + 14 : y - h - 10) + 'px';
  }

  function ocultarDica() { dica.hidden = true; }
  function textoNaCapa(mostrar) {
    capa.classList.toggle('sem-texto', !mostrar);
    agendarLayout();
  }
  function rolarParaMapa() {
    capa.scrollIntoView({ behavior: movimentoReduzido.matches ? 'auto' : 'smooth' });
  }

  function montarCena() {
    const canvas = porId('cena-canvas');
    const rotulos = porId('rotulos');
    const voltarParaFoto = () => {
      cena = undefined;
      fecharFerramenta();
      canvas.hidden = porId('ferramentas').hidden = porId('zoom').hidden = true;
      rotulos.replaceChildren();
      porId('mapa-foto').hidden = false;
      capa.classList.remove('em-3d', 'esperando');
      agendarLayout();
    };
    const motor = window.Cena;
    if (typeof motor?.iniciar !== 'function') return;
    canvas.hidden = false;
    try {
      if (motor.iniciar({
        canvas,
        rotulos,
        aoEscolher: n => {
          const origem = document.activeElement;
          selecionar(n, { origem, focar: origem?.matches('.pino:focus-visible') });
        },
        aoPassar: mostrarDica,
        aoMexer: () => {
          textoNaCapa(false);
          pararVoo();
          pararGiro();
        },
        aoCarregar: () => {
          if (!cena) return;
          capa.classList.remove('esperando');
          setTimeout(() => { if (cena) porId('mapa-foto').hidden = true; }, 600);
        },
        aoFalhar: voltarParaFoto
      })) cena = motor;
    } catch {
      cena = undefined;
    }
    canvas.hidden = !cena;
    capa.classList.toggle('esperando', Boolean(cena));
    if (!cena) rotulos.replaceChildren();
    capa.classList.toggle('em-3d', Boolean(cena));
    porId('ferramentas').hidden = porId('zoom').hidden = !cena;
    porId('tela-cheia').disabled = !capa.requestFullscreen;
    canvas.addEventListener('pointerdown', evento => {
      if (evento.button === 0 || evento.button === 2) pararGiro();
    });
    canvas.addEventListener('wheel', evento => {
      if (evento.defaultPrevented) pararGiro();
    });
    canvas.addEventListener('webglcontextlost', voltarParaFoto);
  }

  function margemDaCena() {
    if (!capa.clientHeight) return;
    const topoCabecalho = document.fullscreenElement === capa ? 0 : cabecalho.offsetHeight;
    const margem = { direita: 0, baixo: 0, esquerda: 0, topo: 0 };
    const alturaCapa = capa.clientHeight;
    const rodape = $('.capa-rodape', capa).offsetHeight;
    const ferramentas = porId('ferramentas');
    capa.style.setProperty('--base-texto', rodape + (celular.matches ? 14 : 24) + 'px');
    margem.topo = cena ? ferramentas.offsetTop + ferramentas.offsetHeight + 8 : topoCabecalho;
    if (!ativo) {
      const texto = porId('capa-texto');
      const reserva = capa.classList.contains('sem-texto') ? 0 : alturaCapa - texto.offsetTop + 8;
      margem.baixo = Math.max(rodape + 12, reserva);
    }
    if (ativo && celular.matches) margem.baixo = alturaCapa - ficha.offsetTop;
    if (ativo && !celular.matches) {
      margem.direita = capa.clientWidth - ficha.offsetLeft + 12;
      margem.baixo = rodape + 12;
    }
    const chave = JSON.stringify(margem);
    if (chave === margemAnterior) return;
    margemAnterior = chave;
    cena?.margem(margem);
    const mapa = porId('mapa-foto');
    const svg = porId('mapa-svg');
    mapa.classList.toggle('com-lote', Boolean(ativo));
    if (!ativo) {
      svg.setAttribute('viewBox', '0 0 1600 899');
      return;
    }
    const { centro, largura, altura } = formas.get(ativo);
    const w = Math.max(largura * 1.85, 455);
    const h = Math.max(altura * 1.6, 220);
    svg.setAttribute('viewBox', [centro[0] - w / 2, centro[1] - h / 2, w, h].join(' '));
    mapa.style.setProperty('--mapa-direita', margem.direita + 'px');
    mapa.style.setProperty('--mapa-baixo', margem.baixo + 'px');
    mapa.style.setProperty('--mapa-topo', margem.topo + 'px');
  }

  function agendarLayout() {
    if (quadro) return;
    quadro = requestAnimationFrame(() => {
      quadro = 0;
      document.documentElement.style.setProperty('--barra', barraComparar.offsetHeight + 'px');
      margemDaCena();
      const claro = capa.getBoundingClientRect().bottom <= cabecalho.offsetHeight + 2;
      cabecalho.classList.toggle('claro', claro);
    });
  }

  function pagar(item, compacto = false) {
    const centavos = Math.round(item.price * 100);
    const entrada = Math.round(centavos * .3);
    return '<div class="pagamento' + (compacto ? ' pagamento--ficha' : '') + '">'
      + '<div><span>Entrada (30%)</span><strong>' + reais(entrada / 100) + '</strong></div>'
      + '<div><span>Saldo em até 24 parcelas</span><strong>' + reais((centavos - entrada) / 100) + '</strong></div></div>';
  }

  function proximoDisponivel(item) {
    return LOTS.filter(disponivel).sort((a, b) => Math.abs(a.area - item.area) - Math.abs(b.area - item.area))[0];
  }

  function montarFicha() {
    const item = lote(ativo);
    if (!item) return;
    const medida = metragem(item);
    const temValor = disponivel(item);
    const frenteFicha = medida.esquina
      ? '<span>Esquina</span><span>' + metros(medida.frente) + ' · ' + RUAS[medida.rua]
        + '</span><span>' + metros(medida.frente2) + ' · ' + RUAS.bela + '</span>'
      : metros(medida.frente) + ' · ' + RUAS[medida.rua];
    const alternativa = temValor ? null : proximoDisponivel(item);
    porId('ficha-titulo').textContent = 'Lote ' + item.id;
    porId('ficha-situacao').textContent = situacao(item);
    porId('ficha-situacao').classList.toggle('vendido', !temValor);
    porId('ficha-corpo').innerHTML = silhueta(item, true) + '<dl class="ficha-dados">'
      + dado('Área', area(item.area)) + dado('Frente', frenteFicha)
      + (temValor ? dado('Valor', preco(item)) + dado('Valor por m²', porMetro(item)) : '') + '</dl>'
      + (temValor ? pagar(item, true) : '<div class="ficha-vendida"><p>Este lote já foi vendido</p>'
        + (alternativa ? '<button type="button" class="botao" data-alternativa="' + alternativa.n
          + '">Ver lote disponível de área parecida (' + alternativa.id + ')</button>' : '') + '</div>');
    const whatsapp = porId('ficha-whatsapp');
    whatsapp.href = whatsappUrl('Lote ' + item.id + ' · Lotes Comerciais Areão (Canelinha/SC): '
      + area(item.area) + ', ' + (temValor ? preco(item) : 'vendido') + '\n' + linkDeLote(item));
    atualizarSelecaoComparador();
    const navegaveis = LOTS.filter(atende).length;
    todos('[data-passo]', ficha).forEach(botao => { botao.disabled = navegaveis < 2; });
  }

  function dado(nome, valor) { return '<div><dt>' + nome + '</dt><dd>' + valor + '</dd></div>'; }

  function selecionar(n, { origem, focar = false, doVoo = false } = {}) {
    const item = lote(n);
    if (!item) return;
    if (!atende(item)) limparFiltros();
    if (!doVoo) {
      pararVoo();
      pararGiro();
    }
    if (origem?.isConnected && !ficha.contains(origem)) origemFicha = origem;
    if (ativo !== item.n) {
      ficha.scrollTop = 0;
      ocultarLink('ficha');
    }
    ativo = item.n;
    ficha.hidden = false;
    capa.classList.add('com-ficha');
    textoNaCapa(false);
    ocultarDica();
    atualizarSeletores();
    atualizarLinhaAtiva();
    montarFicha();
    if (disponivel(item)) {
      condicoes.value = String(item.n);
      atualizarCondicoes();
    }
    if (painel === 'galpao') {
      if (disponivel(item)) atualizarGalpao();
      else fecharFerramenta();
    }
    margemAnterior = '';
    margemDaCena();
    if (!doVoo) cena?.escolher(item.n);
    atualizarUrl(item.id);
    if (focar) porId('fechar-ficha').focus({ preventScroll: true });
  }

  function fecharFicha({ focar = true, manterVoo = false } = {}) {
    if (!ativo) return;
    if (!manterVoo) pararVoo();
    if (painel === 'galpao') fecharFerramenta();
    ativo = 0;
    ficha.hidden = true;
    capa.classList.remove('com-ficha');
    atualizarSeletores();
    atualizarLinhaAtiva();
    margemAnterior = '';
    margemDaCena();
    cena?.escolher(0, { voar: false });
    atualizarUrl();
    if (focar) {
      const origemVisivel = origemFicha?.isConnected && origemFicha.getBoundingClientRect().width > 0;
      const destino = origemVisivel ? origemFicha : $('button[data-lote]', regua);
      destino.focus({ preventScroll: capa.contains(destino) || cabecalho.contains(destino) });
    }
    origemFicha = null;
  }

  function irAoLote(n, origem) {
    abrirMenu('');
    selecionar(n, { origem, focar: true });
    rolarParaMapa();
  }

  function proximoLote(passo) {
    const candidatos = LOTS.filter(atende);
    const anterior = candidatos.findIndex(item => item.n === ativo);
    const proximo = (anterior + passo + candidatos.length) % candidatos.length;
    if (candidatos[proximo]) selecionar(candidatos[proximo].n);
  }

  function atualizarUrl(id) {
    if (comparador.open) return;
    const url = new URL(location.href);
    if (id) url.searchParams.set('lote', id);
    else url.searchParams.delete('lote');
    history.replaceState(null, '', url);
  }

  function linkDeLote(item) {
    const url = new URL(urlCanonica);
    url.searchParams.set('lote', item.id);
    url.hash = 'explorar';
    return url.href;
  }

  function whatsappUrl(texto) { return 'https://wa.me/?text=' + encodeURIComponent(texto); }

  function disponiveisNaCapa() {
    const livres = LOTS.filter(disponivel);
    porId('capa-disponiveis').textContent = livres.length
      ? livres.length + (livres.length === 1 ? ' disponível' : ' disponíveis') + ', a partir de '
        + reais(Math.min(...livres.map(item => item.price)))
      : 'Nenhum lote disponível';
  }

  function abrirMenu(nome) {
    const abrirLista = nome === 'lotes' && menuLotes.hidden;
    const abrirNavegacao = nome === 'nav' && !nav.classList.contains('aberta');
    abrirLotes.setAttribute('aria-expanded', String(abrirLista));
    abrirNav.setAttribute('aria-expanded', String(abrirNavegacao));
    if ((abrirLista || abrirNavegacao) && painel !== 'galpao') fecharFerramenta();
    menuLotes.hidden = !abrirLista;
    nav.classList.toggle('aberta', abrirNavegacao);
    if (abrirLista) ($('button.ativo', menuLotes) || $('button', menuLotes)).focus();
    if (abrirNavegacao) $('a', nav).focus();
  }

  function fecharFerramenta() {
    if (!painel) return;
    porId('controle-' + painel).hidden = true;
    $('[data-painel="' + painel + '"]').setAttribute('aria-expanded', 'false');
    if (painel === 'galpao') {
      cena?.galpao(null);
      ficha.classList.remove('simulando');
      ficha.scrollTop = 0;
    }
    painel = '';
  }

  function posicionarControleGalpao() {
    const controle = porId('controle-galpao');
    if (celular.matches) porId('ficha-corpo').before(controle);
    else porId('controle-sol').before(controle);
  }

  function abrirFerramenta(nome) {
    if (!cena) return;
    const repetido = painel === nome;
    fecharFerramenta();
    if (repetido) return;
    if (nome === 'galpao') {
      const disponivelAtual = ativo && disponivel(lote(ativo));
      const livre = LOTS.find(disponivel);
      if (!disponivelAtual && !livre) {
        porId('retorno-comparar').textContent = 'Nenhum lote disponível para simular.';
        return;
      }
      if (!disponivelAtual) selecionar(livre.n);
    }
    painel = nome;
    if (nome === 'galpao') {
      ficha.classList.add('simulando');
      atualizarGalpao();
    }
    const controle = porId('controle-' + nome);
    controle.hidden = false;
    $('[data-painel="' + nome + '"]').setAttribute('aria-expanded', 'true');
    $('input, button', controle)?.focus({ preventScroll: true });
  }

  function atualizarGalpao() {
    const item = lote(ativo);
    if (!item || !disponivel(item)) return;
    const ocupacao = Number(porId('ocupacao').value) / 100;
    const altura = Number(porId('altura').value);
    porId('ocupacao-valor').textContent = Math.round(ocupacao * 100) + '%';
    porId('altura-valor').textContent = altura + ' m';
    porId('galpao-area').textContent = area(item.area * ocupacao) + ' cobertos · ' + area(item.area * (1 - ocupacao)) + ' de pátio';
    cena?.galpao({ ocupacao, altura });
  }

  function atualizarSol() {
    const minutos = Number(porId('hora').value);
    const hora = Math.floor(minutos / 60) + 'h' + String(minutos % 60).padStart(2, '0');
    porId('hora-valor').textContent = hora;
    porId('hora').setAttribute('aria-valuetext', hora);
    cena?.sol(minutos / 60);
  }

  function estadoBotao(nome, ligado) {
    $('[data-cena="' + nome + '"]').setAttribute('aria-pressed', String(ligado));
  }

  function pararVoo() {
    if (!voo) return;
    voo = false;
    cena?.voo(false, {});
    estadoBotao('voo', false);
  }

  function iniciarVoo() {
    if (voo) {
      pararVoo();
      return;
    }
    if (!LOTS.some(item => disponivel(item) && atende(item))) {
      porId('retorno-comparar').textContent = 'Nenhum lote disponível para o voo com esses filtros.';
      return;
    }
    pararGiro();
    fecharFerramenta();
    voo = true;
    estadoBotao('voo', true);
    cena?.voo(true, {
      aoLote: n => {
        if (voo) selecionar(n, { doVoo: true });
      },
      aoFim: () => {
        voo = false;
        estadoBotao('voo', false);
      }
    });
  }

  function pararGiro() {
    if (!giro) return;
    giro = false;
    cena?.girar(false);
    estadoBotao('giro', false);
  }

  function escolherVista(vista) {
    pararVoo();
    pararGiro();
    const gatilho = $('[data-painel="mais"]');
    if (painel === 'mais') gatilho.focus({ preventScroll: true });
    fecharFerramenta();
    if (vista === 'geral' || vista === 'entorno') {
      fecharFicha({ focar: false });
      textoNaCapa(vista === 'geral');
    } else {
      textoNaCapa(false);
    }
    if (vista === 'chao' && !ativo) {
      const item = LOTS.find(l => disponivel(l) && atende(l)) || LOTS.find(atende);
      if (item) selecionar(item.n);
    }
    cena?.vista(vista);
  }

  function telaCheia() {
    const acao = document.fullscreenElement === capa ? document.exitFullscreen() : capa.requestFullscreen();
    acao?.catch(() => { porId('retorno-comparar').textContent = 'A tela cheia está indisponível no navegador.'; });
  }

  function acaoDaCena(nome) {
    if (nome === 'voo') iniciarVoo();
    if (nome === 'medidas') {
      medidas = !medidas;
      cena.medidas(medidas);
      estadoBotao(nome, medidas);
      if (medidas && !ativo) {
        const primeiro = LOTS.find(atende);
        if (primeiro) selecionar(primeiro.n);
      }
    }
    if (nome === 'giro') {
      pararVoo();
      cena.girar(!giro && !movimentoReduzido.matches);
      giro = Boolean(cena.estado()?.girando);
      estadoBotao(nome, giro);
      if (giro) textoNaCapa(false);
    }
    if (nome === 'valores') {
      valores = !valores;
      porId('rotulos').classList.toggle('mostrar-valores', valores);
      estadoBotao(nome, valores);
    }
    if (nome === 'tela') telaCheia();
  }

  function atende(item) {
    if (!item) return false;
    if (filtros.situacao === 'disponiveis' && !disponivel(item)) return false;
    if (filtros.situacao === 'vendidos' && disponivel(item)) return false;
    return (filtros.area === null || item.area >= filtros.area)
      && (filtros.valor === null || (disponivel(item) && item.price <= filtros.valor));
  }

  const ordenarPor = {
    n: item => item.n,
    situacao: item => disponivel(item) ? 0 : 1,
    frente: item => metragem(item).frente,
    rua: item => RUAS[metragem(item).rua],
    area: item => item.area,
    valor: item => item.price,
    metro: item => disponivel(item) ? item.price / item.area : null
  };

  function ordenar(a, b) {
    const valor = ordenarPor[ordem.campo];
    const x = valor(a);
    const y = valor(b);
    if (x === y) return a.n - b.n;
    if (x === null) return 1;
    if (y === null) return -1;
    return ordem.sentido * (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y);
  }

  function linhaDoLote(item) {
    const escolhido = comparados.has(item.n);
    const temValor = disponivel(item);
    return '<tr role="row" data-linha="' + item.n + '"' + (item.n === ativo ? ' class="ativo"' : '') + '>'
      + '<td role="cell" class="linha-forma">' + silhueta(item) + '</td>'
      + '<th scope="row" role="rowheader" class="linha-ident"><a data-mapa href="?lote=' + item.id + '#explorar">Lote ' + item.id + '</a></th>'
      + '<td role="cell" class="linha-situacao' + (temValor ? '' : ' vendido') + '">' + situacao(item) + '</td>'
      + '<td role="cell" class="linha-frente">' + frente(item) + '</td><td role="cell" class="linha-rua">' + rua(item) + '</td>'
      + '<td role="cell" class="linha-area">' + area(item.area) + '</td>'
      + '<td role="cell" class="linha-valor valor' + (temValor ? '' : ' vendido') + '">' + (temValor ? preco(item) : 'Vendido') + '</td>'
      + '<td role="cell" class="linha-metro valor">' + porMetro(item) + '</td>'
      + '<td role="cell" class="linha-comparar"><label class="selecionar-lote"><input type="checkbox" data-comparar="' + item.n
      + '" aria-label="Comparar lote ' + item.id + '"' + (escolhido ? ' checked' : '') + '></label></td></tr>';
  }

  function montarTabela() {
    const foco = document.activeElement;
    const linha = foco?.closest('[data-linha]');
    const id = linha?.dataset.linha;
    const acao = foco?.matches('[data-comparar]') ? '[data-comparar]' : '[data-mapa]';
    const itens = LOTS.filter(atende).sort(ordenar);
    linhas.innerHTML = itens.map(linhaDoLote).join('');
    porId('resultado').textContent = itens.length
      ? itens.length + (itens.length === 1 ? ' lote encontrado' : ' lotes encontrados')
      : 'Nenhum lote com esses filtros.';
    if (id) $('[data-linha="' + id + '"] ' + acao, linhas)?.focus({ preventScroll: true });
  }

  function atualizarLinhaAtiva() {
    todos('[data-linha]', linhas).forEach(el => el.classList.toggle('ativo', Number(el.dataset.linha) === ativo));
  }

  function atualizarFiltros() {
    pararVoo();
    if (ativo && !atende(lote(ativo))) fecharFicha({ focar: false });
    ocultarDica();
    montarTabela();
    atualizarSeletores();
    cena?.filtrar(n => atende(lote(n)));
    todos('[data-filtro]', formulario).forEach(botao => {
      botao.setAttribute('aria-pressed', String(botao.dataset.filtro === filtros.situacao));
    });
  }

  function limparFiltros() {
    filtros.situacao = 'todos';
    filtros.area = filtros.valor = null;
    porId('area-minima').value = porId('valor-maximo').value = '';
    atualizarFiltros();
  }

  function mudarOrdem(campo, sentido) {
    ordem.campo = campo;
    ordem.sentido = sentido;
    todos('[data-ordem]').forEach(botao => {
      const th = botao.closest('th');
      if (botao.dataset.ordem === campo) th.setAttribute('aria-sort', sentido === 1 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
    porId('ordem-celular').value = campo + ':' + sentido;
    montarTabela();
  }

  function realcarLinha(linha) {
    const atual = Number(linha?.dataset.linha) || 0;
    if (atual === realce) return;
    realce = atual;
    atualizarSeletores();
  }

  function montarCondicoes() {
    const anterior = condicoes.value;
    const livres = LOTS.filter(disponivel);
    const preferido = livres.find(item => String(item.n) === anterior) || livres[0];
    condicoes.replaceChildren(...livres.map(item => new Option('Lote ' + item.id, item.n, false, item === preferido)));
    condicoes.disabled = !livres.length;
    if (!livres.length) condicoes.add(new Option('Nenhum lote disponível', ''));
    atualizarCondicoes();
  }

  function atualizarCondicoes() {
    const item = lote(condicoes.value);
    porId('valores-condicoes').innerHTML = item && disponivel(item) ? pagar(item) : '';
  }

  function atualizarSelecaoComparador() {
    todos('input[data-comparar]', linhas).forEach(el => { el.checked = comparados.has(Number(el.dataset.comparar)); });
    porId('ficha-comparar').setAttribute('aria-pressed', String(comparados.has(ativo)));
  }

  function montarBarraComparar() {
    const escolhas = [...comparados].map(lote);
    porId('escolhas-comparar').innerHTML = escolhas.map(item => '<button type="button" class="botao" data-retirar="'
      + item.n + '" aria-label="Remover lote ' + item.id + ' da comparação">' + item.id + '<span aria-hidden="true">×</span></button>').join('');
    barraComparar.hidden = escolhas.length === 0;
    porId('abrir-comparador').disabled = escolhas.length < 2;
    atualizarSelecaoComparador();
    agendarLayout();
  }

  function alterarComparados(n) {
    const item = lote(n);
    if (!item) return;
    if (comparados.has(item.n)) comparados.delete(item.n);
    else if (comparados.size < 3) comparados.add(item.n);
    else {
      porId('retorno-comparar').textContent = 'Selecione até três lotes para comparar. Remova um lote antes de adicionar outro.';
      atualizarSelecaoComparador();
      return;
    }
    montarBarraComparar();
    porId('retorno-comparar').textContent = comparados.size
      ? comparados.size + (comparados.size === 1 ? ' lote selecionado.' : ' lotes selecionados.')
      : 'Seleção de comparação vazia.';
  }

  function linkComparador(base) {
    const url = new URL(base);
    url.searchParams.delete('lote');
    url.searchParams.set('comparar', [...comparados].map(n => lote(n).id).join(','));
    url.hash = 'comparador-lotes';
    return url.href;
  }

  function montarComparador() {
    const itens = [...comparados].map(lote);
    const minimo = Math.min(...itens.filter(disponivel).map(item => item.price / item.area));
    const linhasDeDados = [
      ['Situação', situacao],
      ['Área', item => area(item.area)],
      ['Frente', frente],
      ['Rua', rua],
      ['Valor', preco],
      ['Por m²', porMetro],
      ['Entrada (30%)', item => disponivel(item) ? reais(Math.round(item.price * 30) / 100) : '—']
    ];
    const colunas = itens.map(item => '<th scope="col">Lote ' + item.id + silhueta(item) + '</th>').join('');
    const corpo = linhasDeDados.map(([titulo, formatar]) => {
      const dados = itens.map(item => {
        const melhor = titulo === 'Por m²' && disponivel(item) && item.price / item.area === minimo;
        const valor = formatar(item).replace(/^R\$\s(.+)$/, 'R$ <span class="quantia">$1</span>');
        return '<td' + (melhor ? ' class="melhor"' : '') + '>' + valor
          + (melhor ? '<small>Menor por m²</small>' : '') + '</td>';
      }).join('');
      return '<tr><th scope="row">' + titulo + '</th>' + dados + '</tr>';
    }).join('');
    porId('dados-comparador').innerHTML = '<table class="comparacao" aria-label="Comparação entre os lotes escolhidos">'
      + '<thead><tr><th scope="col"><span class="sr">Informação</span></th>' + colunas + '</tr></thead><tbody>' + corpo + '</tbody></table>';
    porId('compartilhar-comparador').href = whatsappUrl('Compare os lotes ' + itens.map(item => item.id).join(', ')
      + ' no Areão, em Canelinha/SC:\n' + linkComparador(urlCanonica));
  }

  function abrirComparador(porLink = false) {
    if (comparados.size < 2 || comparador.open) return;
    montarComparador();
    ocultarLink('comparador');
    const retorno = new URL(location.href);
    if (porLink) {
      retorno.searchParams.delete('comparar');
      retorno.hash = 'lotes';
    }
    antesComparador = retorno.href;
    history.replaceState(null, '', linkComparador(location.href));
    comparador.showModal();
  }

  function restaurarComparador() {
    if (antesComparador) history.replaceState(null, '', antesComparador);
    antesComparador = '';
    if (document.activeElement === document.body && !barraComparar.hidden) {
      porId('abrir-comparador').focus({ preventScroll: true });
    }
  }

  const camposLink = {
    ficha: [porId('ficha-link'), porId('ficha-retorno')],
    comparador: [porId('link-comparador'), porId('retorno-link-comparador')]
  };
  const tentativasLink = { ficha: 0, comparador: 0 };

  function ocultarLink(chave) {
    tentativasLink[chave]++;
    const [campo, retorno] = camposLink[chave];
    campo.hidden = true;
    retorno.textContent = '';
  }

  async function copiarLink(chave, url) {
    ocultarLink(chave);
    const tentativa = tentativasLink[chave];
    const [campo, retorno] = camposLink[chave];
    try {
      await navigator.clipboard.writeText(url);
      if (tentativa === tentativasLink[chave]) retorno.textContent = 'Link copiado.';
    } catch {
      if (tentativa !== tentativasLink[chave]) return;
      campo.value = url;
      campo.hidden = false;
      campo.focus();
      campo.select();
      retorno.textContent = 'Copie o endereço selecionado.';
    }
  }

  async function consultarPlanilha() {
    if (consultando || document.hidden) return;
    consultando = true;
    const fonte = porId('fonte-planilha');
    try {
      const dados = await AreaoPlanilha.read();
      fonte.hidden = AreaoPlanilha.source === 'google';
      const mudou = dados.some(dado => {
        const item = LOTS.find(l => l.id === dado.id);
        return item.area !== dado.area || item.price !== dado.price;
      });
      if (!mudou) return;
      for (const dado of dados) {
        const item = LOTS.find(l => l.id === dado.id);
        Object.assign(item, { area: dado.area, price: dado.price });
      }
      ocultarDica();
      cena?.atualizar();
      atualizarFiltros();
      disponiveisNaCapa();
      montarCondicoes();
      if (ativo) montarFicha();
      if (comparador.open) montarComparador();
      if (painel === 'galpao') {
        if (ativo && disponivel(lote(ativo))) atualizarGalpao();
        else fecharFerramenta();
      }
      agendarLayout();
    } catch {
      fonte.hidden = false;
    } finally {
      consultando = false;
    }
  }

  function abrirLinkInicial() {
    const params = new URL(location.href).searchParams;
    const n = params.get('lote');
    if (/^\d{1,2}$/.test(n || '') && lote(n)) {
      selecionar(n);
      capa.scrollIntoView();
    }
    const ids = (params.get('comparar') || '').split(',');
    if (ids.length < 2 || ids.length > 3 || !ids.every(id => /^\d{1,2}$/.test(id) && lote(id))) return;
    const numeros = ids.map(Number);
    if (new Set(numeros).size !== numeros.length) return;
    numeros.forEach(numero => comparados.add(numero));
    montarBarraComparar();
    porId('lotes').scrollIntoView();
    abrirComparador(true);
  }

  function lidarComEscape(evento) {
    if (evento.key !== 'Escape' || comparador.open || porId('dialogo-planta').open) return;
    if (!menuLotes.hidden || nav.classList.contains('aberta')) {
      (menuLotes.hidden ? abrirNav : abrirLotes).focus();
      abrirMenu('');
    } else if (painel) {
      $('[data-painel="' + painel + '"]').focus();
      fecharFerramenta();
    } else if (ativo) fecharFicha();
  }

  function instalarEventos() {
    abrirLotes.addEventListener('click', () => abrirMenu('lotes'));
    abrirNav.addEventListener('click', () => abrirMenu('nav'));
    document.addEventListener('click', evento => {
      if (!cabecalho.contains(evento.target)) abrirMenu('');
      const link = evento.target.closest('a[href^="#"]');
      if (!link) return;
      abrirMenu('');
      if (link.hash === '#explorar') escolherVista('geral');
      if (link.classList.contains('pular')) porId('titulo-lotes').focus({ preventScroll: true });
    });
    document.addEventListener('keydown', lidarComEscape);
    window.addEventListener('scroll', () => { ocultarDica(); agendarLayout(); }, { passive: true });
    window.addEventListener('resize', () => { margemAnterior = ''; agendarLayout(); });
    posicionarControleGalpao();
    celular.addEventListener('change', posicionarControleGalpao);
    const resize = new ResizeObserver(agendarLayout);
    for (const elemento of [capa, ficha, barraComparar, porId('capa-texto'), $('.capa-rodape'), porId('ferramentas')]) resize.observe(elemento);
    document.addEventListener('fullscreenchange', () => {
      const emTelaCheia = document.fullscreenElement === capa;
      porId('tela-cheia').textContent = emTelaCheia ? 'Sair da tela cheia' : 'Tela cheia';
      if (emTelaCheia) capa.append(barraComparar);
      else comparador.before(barraComparar);
      ocultarDica();
      agendarLayout();
    });
    porId('ferramentas').addEventListener('click', evento => {
      const botao = evento.target.closest('button');
      if (!botao || !cena) return;
      const { cena: acao, painel: ferramenta, vista } = botao.dataset;
      if (ferramenta) abrirFerramenta(ferramenta);
      if (vista) escolherVista(vista);
      if (acao) acaoDaCena(acao);
    });
    porId('zoom').addEventListener('click', evento => {
      const botao = evento.target.closest('[data-zoom]');
      if (!botao) return;
      textoNaCapa(false);
      pararVoo();
      cena?.zoom(Number(botao.dataset.zoom));
    });
    ['ocupacao', 'altura'].forEach(id => porId(id).addEventListener('input', atualizarGalpao));
    porId('hora').addEventListener('input', atualizarSol);
    porId('fechar-ficha').addEventListener('click', () => fecharFicha());
    porId('ficha-corpo').addEventListener('click', evento => {
      const botao = evento.target.closest('[data-alternativa]');
      if (botao) selecionar(botao.dataset.alternativa, { focar: true });
    });
    porId('ficha-copiar').addEventListener('click', () => copiarLink('ficha', linkDeLote(lote(ativo))));
    porId('ficha-comparar').addEventListener('click', () => alterarComparados(ativo));
    todos('[data-passo]', ficha).forEach(botao => botao.addEventListener('click', () => proximoLote(Number(botao.dataset.passo))));
    formulario.addEventListener('submit', evento => evento.preventDefault());
    formulario.addEventListener('reset', limparFiltros);
    formulario.addEventListener('click', evento => {
      const botao = evento.target.closest('[data-filtro]');
      if (!botao) return;
      filtros.situacao = botao.dataset.filtro;
      atualizarFiltros();
    });
    formulario.addEventListener('input', evento => {
      if (evento.target.type !== 'number') return;
      const areaMinima = porId('area-minima').valueAsNumber;
      const valorMaximo = porId('valor-maximo').valueAsNumber;
      filtros.area = Number.isFinite(areaMinima) && areaMinima >= 0 ? areaMinima : null;
      filtros.valor = Number.isFinite(valorMaximo) && valorMaximo >= 0 ? valorMaximo : null;
      atualizarFiltros();
    });
    todos('[data-ordem]').forEach(botao => botao.addEventListener('click', () => {
      const campo = botao.dataset.ordem;
      mudarOrdem(campo, campo === ordem.campo ? -ordem.sentido : 1);
    }));
    porId('ordem-celular').addEventListener('change', evento => {
      const [campo, sentido] = evento.target.value.split(':');
      mudarOrdem(campo, Number(sentido));
    });
    linhas.addEventListener('click', evento => {
      const linha = evento.target.closest('[data-linha]');
      if (!linha || evento.target.closest('label, input') || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      irAoLote(linha.dataset.linha, $('[data-mapa]', linha));
    });
    linhas.addEventListener('change', evento => alterarComparados(evento.target.dataset.comparar));
    linhas.addEventListener('pointerover', evento => realcarLinha(evento.target.closest('[data-linha]')));
    linhas.addEventListener('pointerleave', () => realcarLinha(null));
    linhas.addEventListener('focusin', evento => realcarLinha(evento.target.closest('[data-linha]')));
    linhas.addEventListener('focusout', evento => realcarLinha(evento.relatedTarget?.closest('[data-linha]')));
    condicoes.addEventListener('change', atualizarCondicoes);
    porId('escolhas-comparar').addEventListener('click', evento => {
      const botao = evento.target.closest('[data-retirar]');
      if (!botao) return;
      alterarComparados(botao.dataset.retirar);
      const proximo = $('[data-retirar]');
      (proximo || $('[data-comparar="' + botao.dataset.retirar + '"]', linhas) || porId('titulo-lotes')).focus({ preventScroll: true });
    });
    porId('abrir-comparador').addEventListener('click', () => {
      if (document.fullscreenElement === capa) document.exitFullscreen().then(() => abrirComparador(), () => abrirComparador());
      else abrirComparador();
    });
    porId('copiar-comparador').addEventListener('click', () => copiarLink('comparador', linkComparador(urlCanonica)));
    comparador.addEventListener('close', () => { ocultarLink('comparador'); restaurarComparador(); });
    todos('[data-local]').forEach(botao => botao.addEventListener('click', () => {
      const foto = botao.dataset.local === 'foto';
      porId('local-foto').hidden = !foto;
      porId('local-planta').hidden = foto;
      todos('[data-local]').forEach(outro => outro.setAttribute('aria-pressed', String(outro === botao)));
    }));
    porId('abrir-planta').addEventListener('click', evento => {
      const ampliada = porId('planta-ampliada');
      if (!ampliada.firstChild) {
        const img = $('img', evento.currentTarget).cloneNode();
        img.loading = 'eager';
        ampliada.append(img);
      }
      porId('dialogo-planta').showModal();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) consultarPlanilha(); });
  }

  montarMapas();
  montarTabela();
  montarCondicoes();
  disponiveisNaCapa();
  atualizarSeletores();
  montarCena();
  instalarEventos();
  agendarLayout();
  abrirLinkInicial();
  porId('fonte-planilha').textContent = 'Mostrando a última tabela disponível. Confirme a disponibilidade antes de negociar.';
  porId('fonte-planilha').hidden = AreaoPlanilha.source === 'google';
  consultarPlanilha();
  setInterval(consultarPlanilha, 60000);
})();
