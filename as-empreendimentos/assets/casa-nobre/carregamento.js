/* Abertura do tour do Residencial Casa Nobre.
   Segura a fachada na tela enquanto o essencial da primeira cena chega, mostra
   o andamento real e só libera quando a casa já foi desenhada com a luz final.
   Se este arquivo faltar, a página volta sozinha ao carregamento antigo. */
(() => {
  const tela = document.getElementById('entrada-tour');
  const status = document.getElementById('entrada-status');
  if (!tela || !status) return;

  const LIMITE = 12000;        // ms de tela visível esperando a rede
  const OFERECER = 5000;       // quando surge "Entrar agora"
  const LIMITE_MATERIAIS = 10000;
  // Peso de cada etapa da primeira cena. Os últimos 2 pontos são do quadro pronto.
  const PESOS = { codigo: 8, cena: 14, leitor: 4, texturas: 18, luz: 28, carro: 8, materiais: 18 };
  const TEXTOS = [
    [0, 'Preparando a visita'],
    [22, 'Trazendo os acabamentos'],
    [50, 'Acendendo as luzes'],
    [80, 'Últimos detalhes'],
    [100, 'Tudo pronto'],
  ];

  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  const casa = tela.dataset.casa;
  const pedido = new URL(location.href).searchParams.get('comodo');
  // Quem chega direto num cômodo precisa dos móveis já no primeiro quadro.
  tela.dataset.comeco = pedido && pedido !== 'fachada' ? 'comodo' : 'fachada';
  if (tela.dataset.comeco === 'comodo') PESOS.moveis = 24;

  tela.querySelector('.entrada-visual').insertAdjacentHTML('afterbegin',
    '<picture class="cortina-foto">' +
    '<source media="(orientation: portrait)" srcset="../assets/casa-nobre/fachada-' + casa + '-retrato.webp">' +
    '<img src="../assets/casa-nobre/fachada-' + casa + '.webp" alt="Fachada da Casa ' + casa + '" fetchpriority="high"></picture>');
  tela.querySelector('.entrada-marca').insertAdjacentHTML('beforebegin',
    '<div class="cortina-marca"><img src="../img/simbolo-portal.png" alt="" width="199" height="120"><span>AS<br>Empreendimentos</span></div>');
  status.insertAdjacentHTML('beforebegin',
    '<div class="cortina-progresso"><div class="cortina-trilho" role="progressbar" aria-label="Carregamento do tour 3D"' +
    ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>' +
    '<div class="cortina-linha"><b aria-hidden="true">0%</b></div></div>');
  const titulo = tela.querySelector('h1');
  const [nome, resumo] = titulo.textContent.split(' · ');
  if (resumo) titulo.innerHTML = nome + ' <span class="ponto">·</span> <small>' + resumo + '</small>';
  const trilho = tela.querySelector('.cortina-trilho');
  const barra = trilho.firstElementChild;
  const numero = tela.querySelector('.cortina-linha b');
  numero.before(status);
  const entrar = document.createElement('button');
  entrar.id = 'cortina-entrar';
  entrar.type = 'button';
  entrar.hidden = true;
  entrar.textContent = 'Entrar agora';
  tela.querySelector('.entrada-acoes').prepend(entrar);

  const feito = {};
  const tarefas = new Map();
  let valor = 0;
  let texto = '';
  let ultimoAvanco = performance.now();

  function pintar(novo) {
    if (novo > valor) { valor = novo; ultimoAvanco = performance.now(); }
    barra.style.transform = 'scaleX(' + valor / 100 + ')';
    trilho.setAttribute('aria-valuenow', valor);
    numero.textContent = valor + '%';
    const frase = TEXTOS.filter(([de]) => valor >= de).pop()[1];
    if (frase !== texto && tela.dataset.modo === 'abrindo') status.textContent = texto = frase;
  }
  function etapa(nome, parte) {
    feito[nome] = Math.max(feito[nome] || 0, Math.min(1, parte));
    let soma = 0;
    let total = 0;
    for (const chave in PESOS) { soma += PESOS[chave] * (feito[chave] || 0); total += PESOS[chave]; }
    pintar(Math.min(98, Math.round(98 * soma / total)));
  }
  // Uma tarefa que falha também encerra: a casa abre com o que houver.
  function tarefa(nome, promessa) {
    tarefas.set(nome, false);
    Promise.resolve(promessa).catch(erro => console.warn('Abertura do tour:', nome, erro)).then(() => {
      tarefas.set(nome, true);
      etapa(nome, 1);
    });
  }

  let resolver;
  const comecar = new Promise(resolve => { resolver = resolve; });
  let concluirEssencial;
  const essencial = new Promise(resolve => { concluirEssencial = resolve; });
  let cenaPronta = false;
  let espera = 0;
  let fase = 'rede';
  let aquecedor = null;
  let liberado = false;
  const conhecidas = new WeakSet();
  let chegando = null;
  const fila = [];
  const chegaram = [];

  // A partir da preparação dos materiais, anota o que entra na cena. Sem
  // compilação em paralelo no aparelho, tudo segue como sempre.
  function observarChegadas(R) {
    if (!R.getContext().getExtension('KHR_parallel_shader_compile')) return;
    const add = THREE.Object3D.prototype.add;
    THREE.Object3D.prototype.add = function (...pecas) {
      chegaram.push(...pecas);
      return add.apply(this, pecas);
    };
  }

  entrar.addEventListener('click', () => { liberado = true; entrar.hidden = true; });

  const temMaterial = o => o.material && (o.isMesh || o.isSprite || o.isLine || o.isPoints);

  // Prepara os materiais de uma lista de peças. O motor 3D consulta cada
  // programa logo ao criar, o que trava a página enquanto a placa compila.
  // Aqui todos são pedidos antes e consultados só depois de prontos.
  function criarAquecedor(R, cena, camera, pecas, fatia) {
    const gl = R.getContext();
    const paralelo = gl.getExtension('KHR_parallel_shader_compile');
    const visiveis = [];
    const vistos = new Set();
    for (const o of pecas) {
      const cor = o.geometry && o.geometry.attributes.color;
      const chave = [].concat(o.material).map(m => m.uuid).join() + !!o.isInstancedMesh + !!o.instanceColor + (cor ? cor.itemSize : 0);
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      visiveis.push(o);
    }
    const total = visiveis.length;
    const antigos = new Set(R.info.programs);
    const materiais = [];
    const pendentes = new Set();
    let novos = 0;

    function pedir(lote) {
      const consulta = gl.getProgramParameter;
      cena.traverse = visitar => lote.forEach(visitar);
      if (paralelo) gl.getProgramParameter = function (programa, campo) {
        return campo === gl.ACTIVE_UNIFORMS ? 0 : consulta.call(gl, programa, campo);
      };
      try {
        R.compile(cena, camera);
      } finally {
        delete cena.traverse;
        if (paralelo) delete gl.getProgramParameter;
      }
      if (!paralelo) return;
      for (const o of lote) for (const m of [].concat(o.material)) materiais.push(m);
      for (const p of R.info.programs) if (!antigos.has(p)) { antigos.add(p); pendentes.add(p); novos++; }
    }
    function completar(p) {
      const campos = p.getUniforms();
      const cheio = new campos.constructor(gl, p.program);
      campos.seq = cheio.seq;
      campos.map = cheio.map;
      pendentes.delete(p);
    }
    const comeco = performance.now();
    return function passo() {
      const inicio = performance.now();
      // Passou do limite: entra com o que já está pronto, o resto vem no passeio.
      const esgotou = inicio - comeco > LIMITE_MATERIAIS;
      if (esgotou) visiveis.length = 0;
      while (visiveis.length && performance.now() - inicio < fatia) pedir(visiveis.splice(0, 2));
      if (gl.isContextLost()) return true;
      for (const p of [...pendentes]) {
        if (esgotou || gl.getProgramParameter(p.program, paralelo.COMPLETION_STATUS_KHR)) completar(p);
      }
      const pedidos = total ? 1 - visiveis.length / total : 1;
      etapa('materiais', pedidos * .3 + (visiveis.length ? 0 : .7 * (novos ? 1 - pendentes.size / novos : 1)));
      if (visiveis.length || pendentes.size) return false;
      for (const m of materiais) {
        const dados = R.properties.get(m);
        if (!dados.currentProgram || !dados.uniforms) continue;
        const campos = dados.currentProgram.getUniforms();
        dados.uniformsList = campos.constructor.seqWithValue(campos.seq, dados.uniforms);
      }
      return true;
    };
  }

  window.cargaCN = {
    comecar,
    essencial,
    etapa,
    tarefa,
    comodo: tela.dataset.comeco === 'comodo',
    get cenaPronta() { return cenaPronta; },
    get parada() { return performance.now() - ultimoAvanco > 9000; },
    // Chamado a cada volta do motor, antes de desenhar. Devolve true quando já pode.
    pode(elapsed, R, cena, camera, parado) {
      if (fase === 'desenho') return true;
      if (!cenaPronta) {
        cenaPronta = true;
        etapa('codigo', 1);
        etapa('cena', 1);
        resolver();
        return false;
      }
      if (fase === 'rede') {
        espera += Math.min(250, Math.max(0, elapsed));
        const falta = [...tarefas.values()].some(pronta => !pronta);
        if (falta && espera > OFERECER && !liberado) entrar.hidden = false;
        if (!parado || (falta && !liberado && espera < LIMITE)) return false;
        entrar.hidden = true;
        fase = 'materiais';
        concluirEssencial();
        cena.updateMatrixWorld();
        camera.updateMatrixWorld();
        observarChegadas(R);
        const pecas = [];
        cena.traverse(o => { if (temMaterial(o)) conhecidas.add(o); });
        cena.traverseVisible(o => { if (temMaterial(o) && o.layers.test(camera.layers)) pecas.push(o); });
        // Primeiro o que aparece na tela de abertura.
        const vista = new THREE.Frustum().setFromProjectionMatrix(
          new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const naVista = new Set(pecas.filter(o => o.isSprite || vista.intersectsObject(o)));
        pecas.sort((a, b) => naVista.has(b) - naVista.has(a));
        try { aquecedor = criarAquecedor(R, cena, camera, pecas, 14); }
        catch (erro) { console.warn('Abertura do tour: materiais', erro); }
        return false;
      }
      let pronto = true;
      try { pronto = !aquecedor || aquecedor(); }
      catch (erro) { console.warn('Abertura do tour: materiais', erro); }
      if (!pronto) return false;
      aquecedor = null;
      fase = 'desenho';
      etapa('materiais', 1);
      return true;
    },
    // O móvel que chega depois é preparado antes de aparecer, para não travar
    // quem está andando. Chamado antes de cada quadro.
    acompanhar(R, cena, camera) {
      for (const raiz of chegaram.splice(0)) {
        let topo = raiz;
        while (topo.parent) topo = topo.parent;
        if (topo !== cena) continue;
        raiz.traverse(o => {
          if (!temMaterial(o) || conhecidas.has(o)) return;
          conhecidas.add(o);
          if (![].concat(o.material).some(m => !R.properties.get(m).currentProgram)) return;
          fila.push([o, o.layers.mask]);
          o.layers.mask = 0;
        });
      }
      if (chegando) {
        let pronto = true;
        try { pronto = chegando.passo(); }
        catch (erro) { console.warn('Abertura do tour: móveis', erro); }
        if (!pronto) return;
        for (const [o, mascara] of chegando.pecas) o.layers.mask = mascara;
        chegando = null;
        R.shadowMap.needsUpdate = true;
      }
      if (!fila.length) return;
      const pecas = fila.splice(0);
      chegando = { pecas, passo: criarAquecedor(R, cena, camera, pecas.map(([o]) => o), 5) };
    },
    // O quadro final já está na tela por baixo: a fachada só desaparece.
    abrir(aoTerminar) {
      pintar(100);
      const sair = () => {
        tela.classList.add('saindo');
        setTimeout(() => {
          tela.classList.remove('saindo');
          this.encerrar();
          aoTerminar();
        }, reduzir.matches ? 160 : 620);
      };
      setTimeout(sair, reduzir.matches ? 0 : 260);
    },
    // Volta ao desenho da visita por fotos.
    encerrar() {
      delete tela.dataset.modo;
      entrar.hidden = true;
      tela.querySelector('.entrada-acoes').before(status);
    },
  };
  pintar(0);
  etapa('codigo', .3);
})();
