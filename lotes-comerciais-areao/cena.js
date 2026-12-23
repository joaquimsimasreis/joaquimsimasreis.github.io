(() => {
  'use strict';

  const LARGURA = 1600;
  const ALTURA = 899;
  const METRO_POR_PIXEL = .246;
  const TERRA = 0xb34a22;
  const PASTA = new URL('.', document.currentScript?.src || document.baseURI);
  const EXTENSAO = [-9000, -11000, 13000, 11000];
  const RECORTE = [-1700, -1900, 3300, 2700];
  const GRADE = 161;
  const DISTANCIA_MAXIMA = 6100;
  const COR_CEU_GLSL = `
    vec3 corCeu(vec3 d) {
      float alto = pow(clamp(d.y, 0.0, 1.0), 0.58);
      float angulo = max(0.0, dot(d, direcaoSol));
      float halo = (pow(angulo, 17.0) * 0.18 + pow(angulo, 108.0) * 0.31) * smoothstep(0.0, 0.085, d.y);
      return mix(mix(horizonte, zenite, alto), brilhoSol, halo);
    }`;
  const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const limite = (v, min, max) => Math.max(min, Math.min(max, v));
  const mistura = (a, b, t) => a + (b - a) * t;
  const suave = t => t * t * (3 - 2 * t);
  const rad = graus => graus * Math.PI / 180;
  const centro = (a, b) => [mistura(a[0], b[0], .5), mistura(a[1], b[1], .5)];
  const retangulo = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const xyz = ([x, z], y) => [x - LARGURA / 2, y, z - ALTURA / 2];

  // [esquerda, topo, direita, base, altura, parede, laje]
  const EDIFICIOS = [
    [512, 144, 812, 252, 30, 0xd1d3d1], [512, 250, 762, 325, 26, 0xc5c9ca],
    [808, 176, 958, 256, 30, 0xd1d3d1], [786, 262, 958, 325, 24, 0xc5c9ca],
    [281, 133, 314, 204, 20, 0xe4ddd0], [315, 118, 366, 232, 24, 0xe4ddd0],
    [259, 232, 340, 280, 20, 0xd9cfbf], [200, 238, 258, 280, 16, 0xd9cfbf],
    [282, 284, 340, 320, 16, 0xe4ddd0], [0, 148, 80, 198, 22, 0xe4ddd0],
    [874, 2, 975, 68, 24, 0xd5d8d7], [1000, 2, 1055, 42, 18, 0xe4ddd0],
    [996, 54, 1036, 110, 20, 0xd5d8d7], [1126, 0, 1180, 84, 24, 0xc9d2d8],
    [1136, 84, 1176, 118, 16, 0xe4ddd0], [1248, 60, 1288, 112, 20, 0xe4ddd0],
    [1300, 68, 1340, 120, 20, 0xe4ddd0], [1378, 22, 1415, 76, 20, 0xd9cfbf],
    [1422, 32, 1458, 88, 18, 0xe4ddd0], [1492, 20, 1520, 88, 18, 0xd9cfbf],
    [1048, 223, 1086, 286, 20, 0xe4ddd0], [1088, 218, 1140, 266, 18, 0xe4ddd0],
    [1150, 196, 1204, 244, 20, 0xd9cfbf], [1176, 242, 1208, 274, 14, 0xe4ddd0, true],
    [1218, 176, 1270, 216, 18, 0xe4ddd0], [1364, 160, 1414, 218, 20, 0xd9cfbf],
    [1426, 153, 1478, 212, 20, 0xe4ddd0], [1322, 208, 1354, 260, 18, 0xd9cfbf],
    [1488, 238, 1530, 298, 20, 0xe4ddd0], [1492, 330, 1532, 382, 18, 0xd9cfbf],
    [1053, 184, 1085, 220, 18, 0xc9d2d8, true]
  ];

  function cor(hex) {
    return new THREE.Color(hex).convertSRGBToLinear();
  }

  function lambert(opcoes = {}) {
    const { color = 0xffffff, ...resto } = opcoes;
    return new THREE.MeshLambertMaterial({ color: cor(color), ...resto });
  }

  function basico(color, opcoes = {}) {
    return new THREE.MeshBasicMaterial({ color: cor(color), ...opcoes });
  }

  function desenho(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
  }

  function textura(ctx) {
    const mapa = new THREE.CanvasTexture(ctx.canvas);
    mapa.encoding = THREE.sRGBEncoding;
    return mapa;
  }

  function area(pontos) {
    return Math.abs(pontos.reduce((soma, a, i) => {
      const b = pontos[(i + 1) % pontos.length];
      return soma + a[0] * b[1] - a[1] * b[0];
    }, 0)) / 2;
  }

  function uvFoto([x, y]) {
    return [x / LARGURA, 1 - y / ALTURA];
  }

  function geometria(faces) {
    const pos = [], uvs = [], cores = [], indices = [];
    for (const { pontos, uv, tons } of faces) {
      const inicio = pos.length / 3;
      for (let i = 0; i < pontos.length; i++) {
        pos.push(...pontos[i]);
        if (uv) uvs.push(...uv[i]);
        if (tons) cores.push(tons[i].r, tons[i].g, tons[i].b);
      }
      for (let i = 1; i < pontos.length - 1; i++) indices.push(inicio, inicio + i, inicio + i + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uvs.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (cores.length) g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  // Os polígonos da foto são percorridos no sentido horário no plano x/z.
  function faceChao(p, altura, coordenada = uvFoto) {
    const ordem = [0, 3, 2, 1];
    return { pontos: ordem.map(i => xyz(p[i], altura)), uv: ordem.map(i => coordenada(p[i], i)) };
  }

  function paredes(p, base, topo, corBase, corTopo) {
    return p.map((a, i) => {
      const b = p[(i + 1) % p.length];
      return {
        pontos: [xyz(a, base), xyz(a, topo), xyz(b, topo), xyz(b, base)],
        tons: [corBase, corTopo, corTopo, corBase]
      };
    });
  }

  function aguas(p, altura, cumeeira, aoLongoX, uv = uvFoto) {
    const [a, b, c, d] = p;
    const e = aoLongoX ? centro(a, d) : centro(a, b);
    const f = aoLongoX ? centro(b, c) : centro(d, c);
    const vertice = (ponto, y) => ({ ponto, y });
    const [A, B, C, D] = p.map(ponto => vertice(ponto, altura));
    const E = vertice(e, altura + cumeeira);
    const F = vertice(f, altura + cumeeira);
    const face = elementos => ({
      pontos: elementos.map(v => xyz(v.ponto, v.y)),
      uv: elementos.map((v, i) => uv(v.ponto, i))
    });
    return {
      teto: (aoLongoX ? [[A, E, F, B], [E, D, C, F]] : [[A, D, F, E], [E, F, C, B]]).map(face),
      empenas: (aoLongoX ? [[A, D, E], [B, F, C]] : [[A, E, B], [D, C, F]]).map(face)
    };
  }

  function posicionarPredios(pai, lista, mapa) {
    const muros = [], tetos = [];
    for (const [x0, z0, x1, z1, altura, parede, laje] of lista) {
      const claro = cor(parede), escuro = claro.clone().multiplyScalar(.49);
      muros.push(...paredes(retangulo(x0, z0, x1, z1), 0, altura, escuro, claro));
      const beiral = 1.4;
      const base = retangulo(x0 - beiral, z0 - beiral, x1 + beiral, z1 + beiral);
      const largura = x1 - x0, fundo = z1 - z0;
      if (laje || Math.min(largura, fundo) < 33) {
        tetos.push(faceChao(base, altura));
      } else {
        const telhado = aguas(base, altura, Math.min(largura, fundo) * .087, largura >= fundo);
        tetos.push(...telhado.teto);
        muros.push(...telhado.empenas.map(empena => ({ pontos: empena.pontos, tons: [claro, claro, claro] })));
      }
    }
    const paredes3d = new THREE.Mesh(geometria(muros), lambert({ vertexColors: true, side: THREE.DoubleSide }));
    const coberturas = new THREE.Mesh(geometria(tetos), lambert({ map: mapa }));
    for (const malha of [paredes3d, coberturas]) {
      malha.castShadow = malha.receiveShadow = true;
      pai.add(malha);
    }
    return coberturas;
  }

  function recorteMaterial(mapa, granulado = true) {
    const dessaturar = { value: 0 };
    const material = lambert({ map: mapa });
    if (!granulado) return { material, dessaturar };
    material.onBeforeCompile = shader => {
      shader.uniforms.dessaturarFoto = dessaturar;
      shader.vertexShader = 'varying vec3 coordenadaFoto; varying float distanciaFoto;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        coordenadaFoto = (modelMatrix * vec4(transformed, 1.0)).xyz;
        distanciaFoto = -mvPosition.z;`);
      shader.fragmentShader = `varying vec3 coordenadaFoto; varying float distanciaFoto; uniform float dessaturarFoto;
        float sorteSolo(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ruidoSolo(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(sorteSolo(i), sorteSolo(i + vec2(1.0, 0.0)), f.x),
            mix(sorteSolo(i + vec2(0.0, 1.0)), sorteSolo(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        ` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float irregular = 1.0 - smoothstep(80.0, 250.0, distanciaFoto);
        float detalhe = 0.0;
        if (irregular > 0.0) {
          // Tamanho aproximado do pixel no chão: cada camada some antes de cintilar.
          float pegada = distanciaFoto * .0008 * max(1.0, distanciaFoto / 7.0);
          vec2 q = coordenadaFoto.xz;
          detalhe = irregular * ((ruidoSolo(q * .31) - .5) * .30 * (1.0 - smoothstep(1.0, 3.2, pegada))
            + (ruidoSolo(q * 1.3 + 7.0) - .5) * .34 * (1.0 - smoothstep(.26, .85, pegada))
            + (ruidoSolo(q * 4.1 + 3.0) - .5) * .44 * (1.0 - smoothstep(.08, .27, pegada))
            + (ruidoSolo(q * 11.0) - .5) * .46 * (1.0 - smoothstep(.03, .10, pegada)));
        }
        float cinza = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(cinza * .42 + .055), dessaturarFoto) * (1.0 + detalhe);`);
    };
    return { material, dessaturar };
  }

  function solo(cena, foto, luz, movel, carregou) {
    const [x0, z0, x1, z1] = EXTENSAO;
    const [xp, zp, xf, zf] = RECORTE;
    const [xr, , zr] = xyz([xp, zp], 0);
    const largura = x1 - x0, fundo = z1 - z0;
    const grade = new THREE.PlaneGeometry(largura, fundo, GRADE - 1, GRADE - 1);
    grade.rotateX(-Math.PI / 2);
    grade.translate(...xyz([(x0 + x1) / 2, (z0 + z1) / 2], -.8));

    const campo = desenho(1, 1);
    campo.fillStyle = '#647651';
    campo.fillRect(0, 0, 1, 1);
    const liso = textura(campo);
    const perto = { value: liso };
    const temSatelite = { value: 0 };
    const terra = lambert({ map: liso });
    terra.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, luz.valores, { perto, temSatelite });
      shader.vertexShader = 'varying vec3 terreno;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n terreno = position;');
      shader.fragmentShader = `
        varying vec3 terreno;
        uniform sampler2D perto;
        uniform float temSatelite;
        uniform vec3 horizonte, zenite, direcaoSol, brilhoSol;
        ${COR_CEU_GLSL}
        ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          if (temSatelite > 0.0) {
            vec2 local = terreno.xz - vec2(${xr.toFixed(1)}, ${zr.toFixed(1)});
            vec2 tamanho = vec2(${(xf - xp).toFixed(1)}, ${(zf - zp).toFixed(1)});
            vec2 margem = min(local, tamanho - local);
            float misturaPerto = smoothstep(0.0, 500.0, min(margem.x, margem.y));
            vec2 uvPerto = local / tamanho;
            vec3 detalhe = mapTexelToLinear(texture2D(perto, vec2(uvPerto.x, 1.0 - uvPerto.y))).rgb;
            diffuseColor.rgb = mix(diffuseColor.rgb, detalhe, misturaPerto);
          }`).replace('#include <fog_fragment>', `#include <fog_fragment>
          vec2 margemBorda = min(vUv, 1.0 - vUv);
          float borda = 1.0 - smoothstep(0.0, 0.13, min(margemBorda.x, margemBorda.y));
          vec3 ceu = corCeu(normalize(terreno - cameraPosition));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(ceu, 1.0)).rgb, borda);`);
    };
    const base = new THREE.Mesh(grade, terra);
    base.receiveShadow = true;
    cena.add(base);

    async function carregarEntorno() {
      const loader = new THREE.TextureLoader();
      const resultados = await Promise.allSettled([
        loader.loadAsync(new URL(movel ? 'entorno-p.webp' : 'entorno.webp', PASTA).href),
        loader.loadAsync(new URL('entorno-perto.webp', PASTA).href),
        fetch(new URL('relevo.bin', PASTA)).then(resposta => {
          if (!resposta.ok) throw new Error('Relevo indisponível');
          return resposta.arrayBuffer();
        })
      ]);
      const [longe, proximo, relevo] = resultados.map(resultado => resultado.value);
      if (!longe || !proximo || relevo?.byteLength !== GRADE ** 2 * 2) {
        longe?.dispose();
        proximo?.dispose();
        return;
      }
      for (const mapa of [longe, proximo]) {
        mapa.encoding = foto.encoding;
        mapa.anisotropy = foto.anisotropy;
      }
      const dados = new DataView(relevo);
      const pontos = grade.attributes.position;
      for (let i = 0; i < pontos.count; i++) pontos.setY(i, -.8 + dados.getInt16(i * 2, true) / 10 / METRO_POR_PIXEL);
      pontos.needsUpdate = true;
      grade.computeVertexNormals();
      grade.computeBoundingSphere();
      perto.value = proximo;
      terra.map = longe;
      temSatelite.value = 1;
      liso.dispose();
      carregou();
    }

    const claro = desenho(LARGURA, ALTURA);
    const borda = desenho(LARGURA, ALTURA);
    const areia = textura(claro);
    areia.anisotropy = foto.anisotropy;
    const { material } = recorteMaterial(areia);
    material.transparent = true;
    // Mantém profundidade para ruas, lotes e construções no nível do solo.
    material.alphaTest = .012;
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA, ALTURA), material);
    chao.rotation.x = -Math.PI / 2;
    chao.receiveShadow = true;
    chao.visible = false;
    chao.renderOrder = -5;
    cena.add(chao);

    function pintar(imagem) {
      claro.drawImage(imagem, 0, 0, LARGURA, ALTURA);
      const mascara = (x, y, tamanho, largura) => {
        const gradiente = borda.createLinearGradient(0, 0, x, y);
        const f = largura / tamanho;
        gradiente.addColorStop(0, 'transparent');
        gradiente.addColorStop(f, 'black');
        gradiente.addColorStop(1 - f, 'black');
        gradiente.addColorStop(1, 'transparent');
        borda.fillStyle = gradiente;
        borda.fillRect(0, 0, LARGURA, ALTURA);
      };
      mascara(LARGURA, 0, LARGURA, 58);
      borda.globalCompositeOperation = 'destination-in';
      mascara(0, ALTURA, ALTURA, 104);
      claro.globalCompositeOperation = 'destination-in';
      claro.drawImage(borda.canvas, 0, 0);
      areia.needsUpdate = true;
      chao.visible = true;
    }
    return { pintar, carregarEntorno };
  }

  function posicaoSolar(hora, agora = new Date()) {
    const local = new Date(agora.getTime() - 3 * 3600000);
    const ano = local.getUTCFullYear();
    const dia = (Date.UTC(ano, local.getUTCMonth(), local.getUTCDate()) - Date.UTC(ano, 0, 0)) / 86400000;
    const diasNoAno = (Date.UTC(ano + 1, 0, 1) - Date.UTC(ano, 0, 1)) / 86400000;
    const g = 2 * Math.PI / diasNoAno * (dia - 1 + (hora - 12) / 24);
    const eqTempo = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g)
      - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    const declinacao = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g)
      - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g)
      - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    const latitude = rad(-27.26);
    const angulo = rad((hora * 60 + eqTempo + 4 * (-48.77 - 15 * -3)) / 4 - 180);
    const norte = Math.cos(latitude) * Math.sin(declinacao)
      - Math.sin(latitude) * Math.cos(declinacao) * Math.cos(angulo);
    const leste = -Math.cos(declinacao) * Math.sin(angulo);
    const vertical = Math.sin(latitude) * Math.sin(declinacao)
      + Math.cos(latitude) * Math.cos(declinacao) * Math.cos(angulo);
    const azimute = Math.atan2(leste, norte);
    const altura = Math.max(rad(4), Math.asin(limite(vertical, -1, 1)));
    return new THREE.Vector3(Math.cos(altura) * Math.cos(azimute), Math.sin(altura), Math.cos(altura) * Math.sin(azimute));
  }

  function ceu(cena, movel) {
    const valores = {
      horizonte: { value: cor(0xcbd8d5) },
      zenite: { value: cor(0x769eb8) },
      direcaoSol: { value: new THREE.Vector3() },
      brilhoSol: { value: cor(0xffedd1) }
    };
    const domo = new THREE.Mesh(new THREE.SphereGeometry(25000, 48, 24), new THREE.ShaderMaterial({
      uniforms: valores, side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: `
        varying vec3 direcao;
        void main() {
          direcao = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 direcao;
        uniform vec3 horizonte, zenite, direcaoSol, brilhoSol;
        ${COR_CEU_GLSL}
        void main() {
          gl_FragColor = vec4(corCeu(normalize(direcao)), 1.0);
          #include <encodings_fragment>
        }`
    }));
    domo.renderOrder = -10;
    domo.frustumCulled = false;
    const ambiente = new THREE.HemisphereLight(0xffffff, 0xffffff, .92);
    ambiente.groundColor.copy(cor(0x929382));
    const sol = new THREE.DirectionalLight(0xffffff, .65);
    sol.castShadow = true;
    sol.target.position.set(-25, 0, -20);
    sol.shadow.mapSize.setScalar(movel ? 1024 : 2048);
    sol.shadow.bias = -.00036;
    sol.shadow.normalBias = .7;
    Object.assign(sol.shadow.camera, { left: -1050, right: 1050, top: 950, bottom: -950, near: 80, far: 4100 });
    sol.shadow.camera.updateProjectionMatrix();
    cena.fog = new THREE.Fog(0xffffff, 4100, 13900);
    cena.add(domo, ambiente, sol, sol.target);

    const atualizar = hora => {
      const direcao = posicaoSolar(hora);
      const dia = suave(limite((direcao.y - .12) / .54, 0, 1));
      valores.horizonte.value.copy(cor(0xe4b89c)).lerp(cor(0xcddedb), dia);
      valores.zenite.value.copy(cor(0x718398)).lerp(cor(0x749fbd), dia);
      valores.brilhoSol.value.copy(cor(0xffb777)).lerp(cor(0xfff4dc), dia);
      valores.direcaoSol.value.copy(direcao);
      cena.fog.color.copy(valores.horizonte.value).convertLinearToSRGB();
      sol.position.copy(direcao).multiplyScalar(2050).add(sol.target.position);
      sol.color.copy(cor(0xffa864)).lerp(cor(0xfff8ed), dia);
      sol.intensity = mistura(.91, .77, dia);
      ambiente.color.copy(cor(0xece7ed)).lerp(cor(0xf4f9ff), dia);
      ambiente.intensity = mistura(.89, .96, dia);
    };
    return { domo, valores, atualizar };
  }

  function fita(a, b, y, largura) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const k = largura / (Math.hypot(dx, dz) * 2);
    return [[a[0] + dz * k, a[1] - dx * k], [b[0] + dz * k, b[1] - dx * k],
      [b[0] - dz * k, b[1] + dx * k], [a[0] - dz * k, a[1] + dx * k]]
      .map(p => xyz(p, y));
  }

  function divisa(p) {
    let perimetro = 0;
    const trechos = p.map((a, i) => {
      const b = p[(i + 1) % p.length];
      const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const trecho = { pontos: fita(a, b, 1.68, 2.4), ini: perimetro, fim: perimetro + comprimento };
      perimetro += comprimento;
      return trecho;
    });
    const g = geometria(trechos.map(({ pontos }) => ({ pontos: [pontos[0], pontos[3], pontos[2], pontos[1]] })));
    g.setAttribute('percurso', new THREE.Float32BufferAttribute(trechos.flatMap(({ ini, fim }) =>
      [ini / perimetro, ini / perimetro, fim / perimetro, fim / perimetro]), 1));
    const material = basico(0xffffff, { side: THREE.DoubleSide });
    const mostrar = { value: 0 };
    material.onBeforeCompile = shader => {
      shader.uniforms.mostrarDivisa = mostrar;
      shader.vertexShader = 'attribute float percurso; varying float caminho;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n caminho = percurso;');
      shader.fragmentShader = 'uniform float mostrarDivisa; varying float caminho;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\n if (caminho > mostrarDivisa) discard;');
    };
    return { malha: new THREE.Mesh(g, material), mostrar };
  }

  function hachura() {
    const ctx = desenho(64, 64);
    ctx.strokeStyle = 'rgba(214, 220, 216, .62)';
    ctx.lineWidth = 6;
    for (const x of [-64, 0, 64]) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 64, 0);
      ctx.stroke();
    }
    const mapa = textura(ctx);
    mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping;
    return mapa;
  }

  function criarLote(cena, camada, l, foto, trama) {
    const p = l.points.trim().split(/\s+/).map(s => s.split(',').map(Number));
    const c = p.reduce(([x, z], a) => [x + a[0] / p.length, z + a[1] / p.length], [0, 0]);
    const grupo = new THREE.Group();
    const lateral = new THREE.Mesh(geometria(paredes(p, -12, .72, cor(0x51362a), cor(0xb27050))),
      lambert({ vertexColors: true, side: THREE.DoubleSide }));
    const { material, dessaturar } = recorteMaterial(foto);
    const topo = new THREE.Mesh(geometria([faceChao(p, .72)]), material);
    topo.receiveShadow = true;
    const veu = new THREE.Mesh(geometria([faceChao(p, 1.06)]),
      basico(0xffffff, { transparent: true, depthWrite: false, opacity: 0 }));
    const vendido = new THREE.Mesh(geometria([faceChao(p, 1.15, ([x, y]) => [x / 15, -y / 15])]),
      basico(0xffffff, { map: trama, transparent: true, depthWrite: false, opacity: .65 }));
    vendido.renderOrder = 1;
    const { malha: borda, mostrar } = divisa(p);
    grupo.add(lateral, topo, veu, vendido, borda);
    cena.add(grupo);
    topo.userData.n = l.n;

    const pino = document.createElement('button');
    pino.type = 'button';
    pino.className = 'pino';
    pino.hidden = true;
    Object.assign(pino.style, { position: 'absolute', left: '0', top: '0' });
    const numero = document.createElement('b');
    const preco = document.createElement('span');
    const haste = document.createElement('i');
    haste.setAttribute('aria-hidden', 'true');
    Object.assign(haste.style, { position: 'absolute', left: '50%', top: '100%', pointerEvents: 'none', transformOrigin: 'top center' });
    pino.append(numero, preco, haste);
    pino.style.touchAction = 'pan-y';
    camada.append(pino);
    return { l, p, c, grupo, lateral, topo, veu, vendido, borda, mostrar, dessaturar, pino, numero, preco, haste,
      y: 0, fora: false, dimensoes: null };
  }

  function rua(cena, texto, a, b, largura) {
    const ctx = desenho(1024, 72);
    ctx.font = '600 38px Archivo, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    ctx.shadowColor = 'rgba(19, 28, 24, .87)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = 'rgba(255,255,255,.86)';
    ctx.fillText(texto, 512, 37, 990);
    const malha = new THREE.Mesh(new THREE.PlaneGeometry(largura, largura * 72 / 1024),
      basico(0xffffff, { map: textura(ctx), transparent: true, depthWrite: false, alphaTest: .03 }));
    const grupo = new THREE.Group();
    grupo.position.set(...xyz(centro(a, b), .38));
    grupo.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    malha.rotation.x = -Math.PI / 2;
    malha.name = 'rua3d';
    grupo.add(malha);
    cena.add(grupo);
  }

  function cotas(lote, camada) {
    const faces = [], textos = [];
    const alturas = MEDIDAS[lote.l.id]?.lados;
    if (!alturas) return null;
    for (let i = 0; i < lote.p.length; i++) {
      const a = lote.p[i], b = lote.p[(i + 1) % lote.p.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const d = Math.hypot(dx, dz), nx = dz / d, nz = -dx / d;
      const offset = (p, k) => [p[0] + nx * k, p[1] + nz * k];
      const c = offset(a, 10), e = offset(b, 10);
      for (const pontos of [fita(c, e, 1.24, 1.45), fita(offset(a, 6), offset(a, 15), 1.24, 1.75),
        fita(offset(b, 6), offset(b, 15), 1.24, 1.75)]) faces.push({ pontos });
      const no = document.createElement('span');
      no.className = 'cota';
      no.textContent = decimal.format(alturas[i]) + ' m';
      Object.assign(no.style, { position: 'absolute', left: '0', top: '0', pointerEvents: 'none' });
      camada.append(no);
      // Do meio da divisa para as pontas, para uma medida poder desviar da outra.
      const posicoes = [.5, .39, .61, .28, .72].map(t =>
        xyz(offset([mistura(a[0], b[0], t), mistura(a[1], b[1], t)], 21), 2));
      textos.push({ no, posicoes });
    }
    const malha = new THREE.Mesh(geometria(faces), basico(0xffffff, { side: THREE.DoubleSide }));
    return { malha, textos };
  }

  function copa() {
    const pos = [], normais = [], cores = [];
    const sombra = cor(0x7d8870), luz = cor(0xffffff);
    /* várias bolotas pequenas com normal esférica: lê como folhagem, não como pedra */
    const volumes = [
      [0, 1.0, 0, .66, .8, .66, 1], [-.5, .86, .2, .46, .48, .5, 1], [.48, .92, .2, .5, .52, .44, 1],
      [.06, .88, -.52, .48, .5, .46, 1], [.1, .8, .55, .44, .42, .42, 1], [-.24, 1.42, -.14, .4, .4, .42, 1],
      [.3, 1.36, .12, .38, .38, .36, 1]
    ];
    for (const [x, y, z, sx, sy, sz, detalhe] of volumes) {
      const g = new THREE.IcosahedronGeometry(1, detalhe);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i), b = p.getY(i), c = p.getZ(i);
        const deformacao = 1 + .2 * Math.sin(a * 9 + c * 6) * Math.cos(b * 10 - c * 3);
        const altura = y + b * sy * deformacao;
        pos.push(x + a * sx * deformacao, altura, z + c * sz * deformacao);
        normais.push(a, b, c);
        const tom = sombra.clone().lerp(luz, limite((altura - .48) / 1.55, 0, 1));
        cores.push(tom.r, tom.g, tom.b);
      }
      g.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normais, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    return g;
  }

  function arvoredo(entorno, lotes, imagem, movel) {
    const amostra = desenho(400, 225);
    amostra.drawImage(imagem, 0, 0, 400, 225);
    const dados = amostra.getImageData(0, 0, 400, 225).data;
    const geometria = copa();
    const material = lambert({ vertexColors: true });
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 folha;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n folha = position * 5.5 + vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);');
      shader.fragmentShader = 'varying vec3 folha;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float manchas = sin(folha.x * 2.1 + sin(folha.y * 3.3)) * sin(folha.y * 2.7 + folha.z) * sin(folha.z * 2.3 + sin(folha.x * 2.9));
        diffuseColor.rgb *= 1.28 + 0.45 * manchas;`);
    };
    const arvore = new THREE.Object3D();
    let semente = 77;
    const acaso = () => (semente = semente * 16807 % 2147483647) / 2147483647;
    const posicao = (x, z) => (Math.floor(z / ALTURA * 224) * 400 + Math.floor(x / LARGURA * 399)) * 4;
    const nove = lotes.find(o => o.l.n === 9), dez = lotes.find(o => o.l.n === 10);
    const dentroDaDivisa = (x, z, p) => p.every((a, i) => {
      const b = p[(i + 1) % p.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      return dx * (z - a[1]) - dz * (x - a[0]) >= 24 * Math.hypot(dx, dz);
    });
    const pertoDaDivisa = (x, z, p) => p.some((a, i) => {
      const b = p[(i + 1) % p.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = limite(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < 22;
    });

    function bosque(pai, [x0, z0, x1, z1], total, lote, desbastar = false) {
      const pontos = [];
      let candidatos = 0;
      for (let tentativa = 0; tentativa < total * 30 && pontos.length < total; tentativa++) {
        const x = mistura(x0, x1, acaso()), z = mistura(z0, z1, acaso());
        const i = posicao(x, z), r = dados[i], g = dados[i + 1], b = dados[i + 2];
        if (g <= r + 6 || g >= 125 || g <= 25) continue;
        if (lote && !dentroDaDivisa(x, z, lote.p)) continue;
        if (!lote && x >= 1100 && z >= 305 && (pertoDaDivisa(x, z, nove.p) || pertoDaDivisa(x, z, dez.p))) continue;
        if (!lote && EDIFICIOS.some(([a, c, d, e]) => x > a - 3 && x < d + 3 && z > c - 3 && z < e + 3)) continue;
        if (pontos.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 29)) continue;
        const borda = desbastar ? Math.min(x, LARGURA - x, ALTURA - z) : 120;
        const densidade = suave(limite((borda - 8) / 108, 0, 1));
        if (desbastar && ++candidatos > total * 1.35) break;
        if (desbastar && acaso() > densidade) continue;
        pontos.push({ x, z, tom: new THREE.Color(r / 255, g / 255, b / 255).convertSRGBToLinear(),
          escala: (6 + acaso() * (lote ? 6 : 8)) * mistura(.35, 1, densidade),
          altura: 1 + acaso() * .65, rotacao: acaso() * Math.PI * 2 });
      }
      const malha = new THREE.InstancedMesh(geometria, material, pontos.length);
      malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      malha.castShadow = true;
      pai.add(malha);

      function redesenhar(esconder = () => false) {
        for (let i = 0; i < pontos.length; i++) {
          const { x, z, escala, altura, rotacao } = pontos[i];
          const raio = esconder(x, z, lote) ? 0 : escala;
          arvore.position.set(...xyz([x, z], lote ? -.9 : -2));
          arvore.rotation.y = rotacao;
          arvore.scale.set(raio, raio * altura, raio);
          arvore.updateMatrix();
          malha.setMatrixAt(i, arvore.matrix);
        }
        malha.instanceMatrix.needsUpdate = true;
      }
      pontos.forEach(({ tom }, i) => malha.setColorAt(i, tom));
      redesenhar();
      return redesenhar;
    }

    return [
      bosque(entorno, [0, 707, 1600, 899], movel ? 200 : 425, null, true),
      bosque(entorno, [1495, 330, 1600, 694], movel ? 45 : 110, null, true),
      bosque(entorno, [1053, 215, 1500, 325], movel ? 25 : 55),
      bosque(nove.grupo, [1127, 338, 1299, 672], movel ? 35 : 75, nove),
      bosque(dez.grupo, [1300, 336, 1487, 671], movel ? 35 : 75, dez)
    ];
  }

  function frentes(lote) {
    const [a, b, c, d] = lote.p;
    return MEDIDAS[lote.l.id]?.rua === 'silvestre' ? [a, d, b, c] : [d, c, a, b];
  }

  function mapaLote(lote) {
    const [a, b, c, d] = frentes(lote);
    return (u, v) => [mistura(mistura(a[0], b[0], u), mistura(c[0], d[0], u), v),
      mistura(mistura(a[1], b[1], u), mistura(c[1], d[1], u), v)];
  }

  function chapa(metal) {
    const ctx = desenho(64, 32);
    const cinza = metal ? '#8d9ba0' : '#e1e3df';
    const canal = metal ? '#6d7d83' : '#bec5c4';
    const brilho = metal ? '#a5b1b5' : '#f2f4ef';
    ctx.fillStyle = cinza;
    ctx.fillRect(0, 0, 64, 32);
    ctx.fillStyle = canal;
    ctx.fillRect(2, 0, 17, 32);
    ctx.fillRect(48, 0, 15, 32);
    ctx.fillStyle = brilho;
    ctx.fillRect(20, 0, 7, 32);
    const mapa = textura(ctx);
    mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping;
    mapa.anisotropy = 4;
    return mapa;
  }

  function materiaisGalpao() {
    const doisLados = { side: THREE.DoubleSide };
    return {
      paredes: lambert({ map: chapa(false), ...doisLados }),
      metal: lambert({ map: chapa(true), ...doisLados }),
      terra: lambert({ color: TERRA, ...doisLados }),
      doca: lambert({ color: 0x586365, ...doisLados }),
      vidro: lambert({ color: 0xa1bac3, ...doisLados }),
      claraboia: lambert({ color: 0xaabcc0, transparent: true, opacity: .70, depthWrite: false, ...doisLados }),
      concreto: lambert({ color: 0x92938b, ...doisLados }),
      pintura: basico(0xecefe8, doisLados),
      rodas: lambert({ color: 0x343b38 }),
      chassi: lambert({ color: 0x5c6460 }),
      branco: lambert({ color: 0xdfe5df }),
      verde: lambert({ color: 0x4c675d }),
      azul: lambert({ color: 0x687c88 })
    };
  }

  function veiculo(mapa, u, v, caminhao, sentido, materiais, pintura) {
    const grupo = new THREE.Group();
    const m = 1 / METRO_POR_PIXEL;
    const p = mapa(u, v), d = mapa(u, v + .01);
    grupo.position.set(...xyz(p, 1.2));
    grupo.rotation.y = Math.atan2(d[0] - p[0], d[1] - p[1]) + (sentido ? Math.PI : 0);
    const caixa = (l, a, c, x, y, z, material) => {
      const malha = new THREE.Mesh(new THREE.BoxGeometry(l * m, a * m, c * m), material);
      malha.position.set(x * m, y * m, z * m);
      malha.castShadow = true;
      grupo.add(malha);
    };
    if (caminhao) {
      caixa(2.38, .48, 13.5, 0, .74, 0, materiais.chassi);
      caixa(2.55, 2.85, 10.65, 0, 2.35, -1.675, materiais.branco);
      caixa(2.48, 2.68, 2.8, 0, 1.98, 5.6, pintura);
      caixa(2.14, .61, .22, 0, 2.77, 6.92, materiais.vidro);
    } else {
      caixa(1.83, .73, 4.4, 0, .7, 0, pintura);
      caixa(1.64, .53, 2.2, 0, 1.32, -.19, materiais.vidro);
      caixa(1.66, .12, 1.63, 0, 1.62, -.3, pintura);
    }
    const eixos = caminhao ? [-5.2, -3.7, 5.2] : [-1.43, 1.34];
    const r = caminhao ? .49 : .32;
    const roda = new THREE.CylinderGeometry(r * m, r * m, (caminhao ? .34 : .22) * m, 8);
    roda.rotateZ(Math.PI / 2);
    for (const z of eixos) {
      for (const lado of [-1, 1]) {
        const malha = new THREE.Mesh(roda, materiais.rodas);
        malha.position.set(lado * (caminhao ? 1.02 : .77) * m, r * m, z * m);
        grupo.add(malha);
      }
    }
    return grupo;
  }

  function galpaoIlustrativo(lote, ocupacao, altura, materiais) {
    const grupo = new THREE.Group();
    const m = 1 / METRO_POR_PIXEL;
    const mapa = mapaLote(lote);
    const quad = (a, b, c, d) => [mapa(a, d), mapa(b, d), mapa(b, c), mapa(a, c)];
    const u0 = .066, u1 = .934, fundo = .94;
    const alvo = area(lote.p) * ocupacao;
    let inicio = .12, fim = fundo;
    for (let i = 0; i < 24; i++) {
      const v = (inicio + fim) / 2;
      if (area(quad(u0, u1, v, fundo)) > alvo) inicio = v;
      else fim = v;
    }
    const frente = (inicio + fim) / 2;
    const contorno = quad(u0, u1, frente, fundo);
    const distancia = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const largura = distancia(contorno[2], contorno[3]);
    const profundidade = distancia(centro(contorno[0], contorno[1]), centro(contorno[2], contorno[3]));
    const cumeeira = Math.min(Math.min(largura, profundidade) * .095, altura * m * .22);
    const y0 = 1.16, y1 = altura * m - cumeeira;
    const faces = Object.fromEntries(['paredes', 'metal', 'terra', 'doca', 'claraboia', 'concreto', 'pintura']
      .map(tipo => [tipo, []]));
    const piso = (a, b, c, d, y, tipo) => faces[tipo].push(faceChao(quad(a, b, c, d), y));
    const faixa = (a, b, baixo, alto, tipo) => {
      const unidade = distancia(a, b) / 2.6;
      faces[tipo].push({
        pontos: [xyz(a, baixo), xyz(a, alto), xyz(b, alto), xyz(b, baixo)],
        uv: [[0, 0], [0, 1], [unidade, 1], [unidade, 0]]
      });
    };
    for (let i = 0; i < 4; i++) {
      const a = contorno[i], b = contorno[(i + 1) % 4];
      faixa(a, b, y0, y1 - 2.1, 'paredes');
      faixa(a, b, y1 - 2.1, y1, 'terra');
    }
    const metalUV = ([x, z]) => largura >= profundidade ? [x / 2.65, z / 28] : [z / 2.65, x / 28];
    const aoLongoX = largura >= profundidade;
    const beiral = quad(u0 - .012, u1 + .012, Math.max(.015, frente - .007), fundo + .007);
    const telhado = aguas(beiral, y1, cumeeira, aoLongoX, metalUV);
    faces.paredes.push(...aguas(contorno, y1, cumeeira, aoLongoX, metalUV).empenas);

    // A mesma faixa começa na cumeeira e segue reta até cada beiral.
    const passoTelha = limite(5.5 / Math.max(largura, profundidade), .014, .045);
    for (const agua of telhado.teto) {
      const [a, b, c, d] = agua.pontos;
      const degrau = (p, q, f) => p.map((v, i) => mistura(v, q[i], f));
      const fatiar = (ini, fim, tipo) => {
        const pontos = aoLongoX ?
          [degrau(a, d, ini), degrau(b, c, ini), degrau(b, c, fim), degrau(a, d, fim)] :
          [degrau(a, b, ini), degrau(a, b, fim), degrau(d, c, fim), degrau(d, c, ini)];
        faces[tipo].push({ pontos, uv: pontos.map(([x, y, z]) => metalUV([x, z])) });
      };
      let ini = 0;
      for (const s of [.26, .49, .72]) {
        fatiar(ini, s, 'metal');
        fatiar(s, s + passoTelha, 'claraboia');
        ini = s + passoTelha;
      }
      fatiar(ini, 1, 'metal');
    }

    const docas = limite(Math.round(largura / (5.1 * m)), 2, 5);
    const marquise = Math.min(y1 - 2.2, 4.7 * m);
    const pisoDianteiro = frente - .002;
    const porta = Math.min(3.3 * m / largura * (u1 - u0), .12);
    for (let i = 0; i < docas; i++) {
      const centro = mistura(u0, u1, (i + .5) / docas);
      const a = centro - porta / 2, b = centro + porta / 2;
      faixa(mapa(a - .012, pisoDianteiro), mapa(b + .012, pisoDianteiro), y0, marquise - .6, 'doca');
      for (let r = 1; r < 6; r++) {
        const y = mistura(y0, marquise - .6, r / 6);
        faixa(mapa(a, pisoDianteiro - .001), mapa(b, pisoDianteiro - .001), y, y + .28, 'metal');
      }
    }
    const vMarquise = frente - Math.min(.061, 3.2 * m * (fundo - frente) / profundidade);
    piso(u0, u1, vMarquise, frente, marquise, 'metal');
    faixa(mapa(u0, vMarquise), mapa(u1, vMarquise), marquise - .9, marquise, 'terra');
    piso(.044, .956, .026, fundo, y0, 'concreto');
    for (let i = 0; i <= 5; i++) {
      const u = .59 + i * .065;
      piso(u, u + .004, .036, .112, y0 + .12, 'pintura');
    }
    piso(.59, .92, .036, .039, y0 + .12, 'pintura');

    for (const [tipo, lista] of Object.entries(faces)) {
      if (!lista.length) continue;
      const malha = new THREE.Mesh(geometria(lista), materiais[tipo]);
      malha.castShadow = !['concreto', 'pintura', 'claraboia'].includes(tipo);
      malha.receiveShadow = true;
      grupo.add(malha);
    }
    const vVeiculos = (.026 + frente) / 2;
    grupo.add(veiculo(mapa, .26, vVeiculos, true, false, materiais, materiais.verde),
      veiculo(mapa, .43, vVeiculos, true, true, materiais, materiais.azul));
    for (let i = 0; i < 4; i++) {
      grupo.add(veiculo(mapa, .625 + i * .065, .077, false, i % 2, materiais,
        [materiais.branco, materiais.verde, materiais.azul, materiais.chassi][i]));
    }
    return grupo;
  }

  function criarCena({ canvas, rotulos, aoEscolher = () => {}, aoPassar = () => {}, aoMexer = () => {},
    aoCarregar = () => {}, aoFalhar = () => {} }, renderer) {
    const movel = matchMedia('(pointer: coarse)').matches;
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
    const palco = canvas.parentElement;
    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 2, 28000);
    const entorno = new THREE.Group();
    cena.add(entorno);
    const luz = ceu(cena, movel);
    let fotoPronta = false, arvores = [], corredor = null;
    let hora = 9.5;
    luz.atualizar(hora);

    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, movel ? 1.6 : 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    // A página mostra a foto aérea até a maquete ter imagem; sem isso os lotes surgem pretos.
    const revelar = () => {
      if (fotoPronta) return;
      fotoPronta = true;
      pedir();
      requestAnimationFrame(() => requestAnimationFrame(aoCarregar));
    };
    const comFoto = imagem => {
      terreno.pintar(imagem);
      arvores = arvoredo(entorno, lotes, imagem, movel);
      aplicarCorredor();
      sombraMudou();
      setTimeout(revelar, 2500);
      requestAnimationFrame(() => terreno.carregarEntorno().finally(revelar));
    };
    const enderecoFoto = new URL('terreno.webp', PASTA).href;
    const foto = new THREE.TextureLoader().load(enderecoFoto, mapa => comFoto(mapa.image), undefined, () => {
      new THREE.ImageLoader().load(enderecoFoto + '?2', imagem => {
        foto.image = imagem;
        foto.needsUpdate = true;
        comFoto(imagem);
      }, undefined, aoFalhar);
    });
    foto.encoding = THREE.sRGBEncoding;
    foto.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const terreno = solo(cena, foto, luz, movel, pedir);
    posicionarPredios(entorno, EDIFICIOS, foto);
    rua(cena, RUAS.bela, [265, 692], [1300, 692], 380);
    rua(cena, RUAS.silvestre, [30, 640], [195, 150], 350);
    const trama = hachura();
    const lotes = LOTS.map(l => criarLote(cena, rotulos, l, foto, trama));
    const porNumero = new Map(lotes.map(o => [o.l.n, o]));
    const clicaveis = lotes.map(o => o.topo);
    const existente = porNumero.get(8);
    const tetoExistente = posicionarPredios(existente.grupo, [[815, 534, 1066, 627, 34, 0xc9ceca]], foto);
    tetoExistente.userData.n = 8;
    clicaveis.push(tetoExistente);

    let ativo = 0, hover = 0, filtro = () => true;
    let cotasLigadas = false, cotasAtuais = null;
    let simular = null, simAtual = null, materiais = null;
    let w = 0, h = 0, visivel = !('IntersectionObserver' in window), perdido = false;
    let quadroId = 0, ultimoQuadro = null, relogio = 0, sujo = true;
    let modo = 'geral', girando = false, tour = null, transicao = null;
    let intro = null, introPendente = !reduzir.matches, mexeu = false;
    let estado = { x: -50, y: 9, z: 55, yaw: -.35, pitch: .82, dist: 1450, ceu: 0 };
    let margens = { direita: 0, baixo: 0, esquerda: 0, topo: 0 };
    let margemAlvo = { ...margens }, mudancaMargem = null;
    let velocidadeYaw = 0, velocidadePitch = 0;
    const projetado = new THREE.Vector3();
    const raio = new THREE.Raycaster();
    const ponteiro = new THREE.Vector2();
    const toques = new Map();
    let gesto = null, duplo = null, zoomArmado = false;

    const disponivel = o => o.l.price !== null;
    const aptoVoo = o => disponivel(o) && !o.fora;
    const duracao = ms => reduzir.matches ? 0 : ms;
    const encurtarYaw = (de, para) => de + Math.atan2(Math.sin(para - de), Math.cos(para - de));
    const suspenso = () => !visivel || document.hidden || perdido || !w || !h;

    function agendar() {
      if (!quadroId && !suspenso()) quadroId = requestAnimationFrame(quadro);
    }

    function pedir() {
      sujo = true;
      agendar();
    }

    function sombraMudou() {
      renderer.shadowMap.needsUpdate = true;
      pedir();
    }

    function suspender() {
      if (quadroId) cancelAnimationFrame(quadroId);
      quadroId = 0;
      ultimoQuadro = null;
    }

    function livre() {
      let { esquerda, direita, topo, baixo } = margens;
      const maxX = Math.max(0, w - Math.min(148, w * .64));
      const maxY = Math.max(0, h - Math.min(148, h * .35));
      const fx = Math.min(1, maxX / Math.max(1, esquerda + direita));
      const fy = Math.min(1, maxY / Math.max(1, topo + baixo));
      esquerda *= fx;
      direita *= fx;
      topo *= fy;
      baixo *= fy;
      return { esquerda, direita, topo, baixo, largura: w - esquerda - direita, altura: h - topo - baixo };
    }

    function enquadrar(alvo, pontos, escala = .82) {
      if (!w || !h) return 1450;
      const espaco = livre();
      const seno = Math.sin(alvo.yaw), cosseno = Math.cos(alvo.yaw);
      const incl = Math.sin(alvo.pitch), cp = Math.cos(alvo.pitch);
      const tangente = Math.tan(rad(camera.fov / 2)) * escala;
      const horizontal = tangente * espaco.largura / h, vertical = tangente * espaco.altura / h;
      let dist = 0;
      for (const [x, y, z] of pontos) {
        const dx = x - alvo.x, dy = y - alvo.y, dz = z - alvo.z;
        const lateral = dx * cosseno - dz * seno;
        const plano = dx * seno + dz * cosseno;
        const cima = dy * cp - plano * incl;
        dist = Math.max(dist, plano * cp + dy * incl + Math.max(Math.abs(lateral) / horizontal, Math.abs(cima) / vertical));
      }
      return limite(dist, 145, DISTANCIA_MAXIMA);
    }

    function visaoGeral(tipo) {
      const estreito = limite((1.38 - w / Math.max(h, 1)) / .95, 0, 1);
      const compacto = limite((375 - w) / 55, 0, 1);
      const alto = tipo === 'alto';
      const cantos = lotes.flatMap(o => o.p.flatMap(p => [xyz(p, 0), xyz(p, o.l.n === 8 ? 52 : 12)]));
      if (tipo === 'entorno') {
        const alvo = { x: -40, y: 10, z: 55, yaw: mistura(-1.26, -1.45, estreito), pitch: .32, dist: 2800, ceu: .22 };
        alvo.dist = Math.max(mistura(2800, 5850, estreito) + 220 * compacto, enquadrar(alvo, cantos, .74));
        return alvo;
      }
      const alvo = { x: -50, y: 9, z: 55, yaw: alto ? mistura(0, -1.35, estreito) : mistura(-.25, -1.29, estreito),
        pitch: alto ? 1.554 : mistura(.79, .83, estreito) - .14 * compacto, dist: 1450, ceu: 0 };
      alvo.dist = enquadrar(alvo, cantos, .85);
      return alvo;
    }

    function foco(lote, yaw = estado.yaw, pitch = .71) {
      const [x, y, z] = xyz(lote.c, 10);
      const alvo = { x, y, z, yaw, pitch, dist: 460 };
      alvo.dist = Math.max(movel ? 475 : 430, enquadrar(alvo, lote.p.flatMap(p => [xyz(p, 0), xyz(p, 52)]), .73));
      return alvo;
    }

    function trechoRua(lote) {
      const [a, b] = frentes(lote);
      const [x, z] = centro(a, b);
      if (MEDIDAS[lote.l.id]?.rua !== 'silvestre') return [x, 694];
      const t = limite(((x - 195) * -165 + (z - 150) * 490) / (165 ** 2 + 490 ** 2), 0, 1);
      return [195 - 165 * t, 150 + 490 * t];
    }

    function vistaRua(lote) {
      const a = trechoRua(lote), b = mapaLote(lote)(.53, .34);
      const [x, y, z] = xyz(b, movel ? -5 : -2);
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const dy = 1.7 / METRO_POR_PIXEL - y;
      corredor = { a, b };
      aplicarCorredor();
      return { x, y, z, yaw: Math.atan2(a[0] - b[0], a[1] - b[1]), pitch: Math.atan2(dy, d), dist: Math.hypot(d, dy) };
    }

    function aplicarCorredor() {
      if (!arvores.length) return;
      let esconder;
      if (corredor) {
        const { a, b } = corredor;
        const dx = b[0] - a[0], dz = b[1] - a[1];
        esconder = (x, z) => {
          const t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz);
          return t > -.15 && t < .92 && Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < mistura(19, 49, limite(t, 0, 1));
        };
      }
      arvores.forEach(redesenhar => redesenhar((x, z, lote) =>
        simAtual && lote?.l.n === simAtual.n || esconder?.(x, z)));
      sombraMudou();
    }

    function limparCorredor() {
      if (!corredor) return;
      corredor = null;
      aplicarCorredor();
    }

    function animar(para, ms, arco = 0) {
      para = { ceu: 0, ...para, yaw: encurtarYaw(estado.yaw, para.yaw) };
      const tempo = duracao(ms);
      if (tempo) transicao = { de: { ...estado }, para, tempo, inicio: relogio, arco };
      else {
        estado = para;
        transicao = null;
      }
      pedir();
    }

    function pousar() {
      if (introPendente || intro) {
        if (intro) transicao = null;
        introPendente = false;
        intro = null;
        lotes.forEach(o => { o.mostrar.value = 1; });
        pedir();
      }
    }

    function iniciarIntro() {
      if (!introPendente || !fotoPronta || !w || !h) return;
      if (reduzir.matches) {
        pousar();
        return;
      }
      introPendente = false;
      intro = { inicio: relogio };
      const para = visaoGeral('geral');
      estado = { ...para, yaw: para.yaw - .64, pitch: 1.48, dist: Math.min(DISTANCIA_MAXIMA, para.dist * 1.19) };
      animar(para, 2160);
    }

    function sinalizarInteracao() {
      if (mexeu) return;
      mexeu = true;
      aoMexer();
    }

    function pararVoo(notificar) {
      if (!tour) return;
      const fim = tour.aoFim;
      tour = null;
      transicao = null;
      if (modo === 'voo') modo = 'livre';
      if (notificar) fim();
      pedir();
    }

    function interromper() {
      pousar();
      pararVoo(true);
      transicao = null;
      girando = false;
      velocidadeYaw = velocidadePitch = 0;
    }

    function prepararOrbita() {
      limparCorredor();
      modo = 'livre';
      estado.pitch = limite(estado.pitch, .13, 1.554);
      estado.dist = limite(estado.dist, 145, DISTANCIA_MAXIMA);
    }

    function vista(tipo) {
      if (!['geral', 'alto', 'chao', 'entorno'].includes(tipo)) return;
      interromper();
      if (tipo === 'chao') {
        const lote = porNumero.get(ativo);
        if (!lote) return;
        modo = 'chao';
        animar(vistaRua(lote), 1690, 31);
      } else {
        limparCorredor();
        modo = tipo;
        animar(visaoGeral(tipo), 940);
      }
    }

    function atualizarCotas() {
      if (cotasAtuais) {
        cena.remove(cotasAtuais.malha);
        cotasAtuais.malha.geometry.dispose();
        cotasAtuais.malha.material.dispose();
        cotasAtuais.textos.forEach(({ no }) => no.remove());
      }
      cotasAtuais = cotasLigadas && ativo ? cotas(porNumero.get(ativo), rotulos) : null;
      if (cotasAtuais) cena.add(cotasAtuais.malha);
    }

    function atualizarSimulacao() {
      const o = porNumero.get(ativo);
      const chave = simular && o && disponivel(o) ? [ativo, simular.ocupacao, simular.altura].join(':') : '';
      if (chave === (simAtual?.chave || '')) return;
      if (simAtual) {
        const geometrias = new Set();
        simAtual.grupo.traverse(obj => { if (obj.geometry) geometrias.add(obj.geometry); });
        simAtual.grupo.parent.remove(simAtual.grupo);
        geometrias.forEach(g => g.dispose());
        simAtual = null;
      }
      if (chave) {
        materiais ||= materiaisGalpao();
        const grupo = galpaoIlustrativo(o, simular.ocupacao, simular.altura, materiais);
        grupo.scale.y = duracao(600) ? .006 : 1;
        o.grupo.add(grupo);
        simAtual = { grupo, chave, inicio: relogio, n: o.l.n, altura: simular.altura / METRO_POR_PIXEL };
      }
      aplicarCorredor();
      sombraMudou();
    }

    function aplicarLotes() {
      for (const o of lotes) {
        const n = o.l.n, sel = n === ativo, sobre = n === hover, vendido = !disponivel(o);
        o.fora = !filtro(n);
        o.pino.classList.toggle('pino--ativo', sel);
        o.pino.classList.toggle('pino--vendido', vendido);
        o.pino.classList.toggle('pino--fora', o.fora);
        const texto = vendido ? 'Vendido' : 'R$ ' + Math.round(o.l.price / 1000).toLocaleString('pt-BR') + ' mil';
        if (o.preco.textContent !== texto || o.numero.textContent !== o.l.id) {
          o.preco.textContent = texto;
          o.numero.textContent = o.l.id;
          o.dimensoes = null;
        }
        o.pino.setAttribute('aria-label', 'Lote ' + o.l.id + ', ' + decimal.format(o.l.area) + ' metros quadrados, ' +
          (vendido ? 'vendido' : 'disponível, ' + reais.format(o.l.price)));
        o.pino.tabIndex = o.fora ? -1 : 0;
        o.pino.setAttribute('aria-disabled', String(o.fora));
        o.dessaturar.value = vendido ? .86 : 0;
        o.topo.material.color.setScalar(o.fora ? .40 : 1);
        o.vendido.visible = vendido;
        o.vendido.material.opacity = o.fora ? .16 : .3;
        o.veu.material.color.copy(cor(sel ? TERRA : 0xffffff));
        o.veu.material.opacity = sel ? .13 : sobre && !o.fora ? .19 : 0;
        o.veu.visible = o.veu.material.opacity > 0;
        o.borda.material.color.copy(cor(sel ? TERRA : o.fora ? 0xa1aaa5 : 0xffffff));
        o.borda.position.y = sel ? .12 : 0;
      }
      pedir();
    }

    function selecionar(n, { voar = true } = {}) {
      const lote = porNumero.get(Number(n));
      const proximo = lote?.l.n || 0;
      if (proximo !== ativo) {
        ativo = proximo;
        atualizarCotas();
        atualizarSimulacao();
        aplicarLotes();
      }
      if (!voar || !lote || tour?.n === proximo) return;
      pousar();
      pararVoo(true);
      girando = false;
      velocidadeYaw = velocidadePitch = 0;
      if (modo === 'chao') {
        animar(vistaRua(lote), 1450, 18);
      } else {
        limparCorredor();
        modo = 'foco';
        animar(foco(lote), 1030, 30);
      }
    }

    function avancarVoo() {
      if (!tour) return;
      const proximo = tour.fila.find(o => aptoVoo(o) && !tour.visitados.has(o.l.n));
      if (!proximo) {
        const tinhaLotes = tour.visitados.size > 0;
        if (tinhaLotes) {
          modo = 'geral';
          animar(visaoGeral('geral'), 940);
        } else modo = 'livre';
        const fim = tour.aoFim;
        tour = null;
        fim();
        return;
      }
      const atual = tour;
      const n = proximo.l.n;
      atual.n = n;
      atual.visitados.add(n);
      atual.proximo = relogio + 3800;
      selecionar(n, { voar: false });
      atual.aoLote(n);
      if (tour !== atual) return;
      const yaw = -.77 + Math.sin(atual.visitados.size * .78) * .73;
      animar(foco(proximo, yaw, .61 + (atual.visitados.size % 2) * .13), 3000, 132);
    }

    function passeio(ligado, { aoLote = () => {}, aoFim = () => {} } = {}) {
      if (!ligado) {
        pararVoo(false);
        return;
      }
      interromper();
      limparCorredor();
      modo = 'voo';
      tour = { fila: lotes.slice(), visitados: new Set(), aoLote, aoFim, n: 0, proximo: 0 };
      avancarVoo();
      pedir();
    }

    function mudarMargem(margem) {
      const alvo = {};
      for (const k of Object.keys(margens)) alvo[k] = Math.max(0, Number(margem?.[k]) || 0);
      if (Object.keys(alvo).every(k => alvo[k] === margemAlvo[k])) return;
      margemAlvo = alvo;
      if (reduzir.matches) {
        margens = alvo;
        mudancaMargem = null;
        ajustarAoEspaco();
      } else {
        mudancaMargem = { de: { ...margens }, inicio: relogio };
      }
      pedir();
    }

    function ajustarAoEspaco() {
      let destino;
      if (['geral', 'alto', 'entorno'].includes(modo)) destino = visaoGeral(modo);
      const o = porNumero.get(ativo);
      if (o && modo === 'foco') destino = foco(o, transicao?.para.yaw ?? estado.yaw);
      if (o && modo === 'voo' && transicao) destino = foco(o, transicao.para.yaw, transicao.para.pitch);
      if (!destino) return;
      if (transicao) transicao.para.dist = destino.dist;
      else estado.dist = destino.dist;
    }

    function projetar(pos) {
      projetado.set(...pos).project(camera);
      return { x: (projetado.x + 1) / 2 * w, y: (1 - projetado.y) / 2 * h, fundo: projetado.z };
    }

    function posicionarCamera() {
      const a = livre();
      const ceuVisivel = a.altura * estado.ceu;
      camera.setViewOffset(w, h, (a.direita - a.esquerda) / 2, (a.baixo - a.topo) / 2 - ceuVisivel, w, h);
      const d = estado.dist * Math.cos(estado.pitch);
      camera.position.set(
        estado.x + d * Math.sin(estado.yaw),
        Math.max(1.7 / METRO_POR_PIXEL, estado.y + estado.dist * Math.sin(estado.pitch)),
        estado.z + d * Math.cos(estado.yaw)
      );
      camera.lookAt(estado.x, estado.y, estado.z);
      camera.updateMatrixWorld();
      luz.domo.position.copy(camera.position);
    }

    function ver(no, visivel) {
      if (no.hidden === !visivel && no.style.display === (visivel ? '' : 'none')) return;
      no.hidden = !visivel;
      no.style.display = visivel ? '' : 'none';
    }

    function dimensoes(o) {
      if (o.dimensoes) return o.dimensoes;
      o.pino.style.visibility = 'hidden';
      ver(o.pino, true);
      ver(o.preco, true);
      const total = [o.pino.offsetWidth, o.pino.offsetHeight];
      ver(o.preco, false);
      const reduzido = [o.pino.offsetWidth, o.pino.offsetHeight];
      o.pino.style.visibility = '';
      o.dimensoes = { total, reduzido };
      return o.dimensoes;
    }

    function rotular() {
      const area = livre();
      const usados = [];
      const panoramica = ['geral', 'alto', 'entorno'].includes(modo);
      const comPreco = rotulos.classList.contains('mostrar-valores');
      const colide = (r, s, toque) => Math.abs(r.x - s.x) < (Math.max(toque, r.largura) + Math.max(toque, s.largura)) / 2 + 3 &&
        Math.abs(r.y - r.altura / 2 - s.y + s.altura / 2) < (Math.max(toque, r.altura) + Math.max(toque, s.altura)) / 2 + 3;
      // Cada medida fica sobre a sua divisa; os números dos lotes desviam delas.
      const medidos = [];
      for (const { no, posicoes } of cotasAtuais?.textos || []) {
        ver(no, true);
        const largura = no.offsetWidth, altura = no.offsetHeight;
        const ret = posicoes.map(pos => projetar(pos))
          .filter(p => p.fundo > -1 && p.fundo < 1 && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h)
          .map(p => ({ x: p.x, y: p.y + altura / 2, largura, altura }))
          .find(r => !medidos.some(s => colide(r, s, 0)));
        ver(no, Boolean(ret));
        if (!ret) continue;
        medidos.push(ret);
        no.style.transform = 'translate3d(' + ret.x + 'px,' + ret.y + 'px,0) translate(-50%,-100%)';
      }
      const cabe = (r, toque) => !usados.some(s => colide(r, s, toque)) && !medidos.some(s => colide(r, s, 0));
      const deslocamentos = [[0, 0], [-27, 0], [27, 0], [0, -28], [0, 28], [-29, -27], [29, -27], [-29, 28], [29, 28],
        [-51, 0], [51, 0], [0, -58], [0, 58], [-56, -31], [56, -31], [-56, 31], [56, 31],
        [-74, 0], [74, 0], [-42, -52], [42, -52], [-42, 52], [42, 52]];
      // O rótulo fica dentro do próprio lote, sem haste; o preço que não couber no celular vira só o número.
      const interno = panoramica || (modo === 'livre' && !ativo);
      const lugares = [[.5, .5], [.5, .34], [.5, .66], [.34, .5], [.66, .5], [.5, .2], [.5, .8], [.2, .5], [.8, .5], [.32, .32], [.68, .68]];
      const soltos = panoramica || interno ? deslocamentos.length : 1;
      const tentativasToque = modo === 'entorno' && w <= 760 ? 3 : soltos;
      const ordem = [...lotes].sort((a, b) => (b.l.n === ativo) - (a.l.n === ativo) ||
        (b.l.n === hover) - (a.l.n === hover) || Number(a.fora) - Number(b.fora) ||
        Number(disponivel(b)) - Number(disponivel(a)) || a.l.n - b.l.n);
      for (const o of ordem) {
        const base = projetar(xyz(o.c, o.y + .85));
        if (base.fundo < -1 || base.fundo > 1 || base.x < 0 || base.x > w || base.y < 0 || base.y > h) {
          ver(o.pino, false);
          continue;
        }
        const alto = projetar(xyz(o.c, o.y + (o.l.n === 8 ? 56 : simAtual?.n === o.l.n ? simAtual.altura + 10 : 25)));
        const medidas = dimensoes(o);
        const posicao = ([largura, altura], dx, dy) => {
          const x = limite(alto.x + dx, area.esquerda + largura / 2 + 5, w - area.direita - largura / 2 - 5);
          const y = limite(limite(alto.y, base.y - 96, base.y - 9) + dy, area.topo + altura + 5, h - area.baixo - 5);
          return { x, y, largura, altura };
        };
        const achar = (tamanho, toque, total) => {
          for (let i = 0; i < total; i++) {
            const [dx, dy] = deslocamentos[i];
            const ret = posicao(tamanho, dx, dy);
            if (cabe(ret, toque)) return ret;
          }
        };
        if (!panoramica && o.l.n !== ativo && (base.y > h - area.baixo || base.y < area.topo ||
          base.x < area.esquerda || base.x > w - area.direita)) {
          ver(o.pino, false);
          continue;
        }
        const acharDentro = ([largura, altura]) => {
          const [a, b, c, d] = o.p;
          for (const [u, v] of lugares) {
            const p = projetar(xyz([mistura(mistura(a[0], b[0], u), mistura(d[0], c[0], u), v),
              mistura(mistura(a[1], b[1], u), mistura(d[1], c[1], u), v)], o.y + 1));
            const ret = { x: p.x, y: p.y + altura / 2, largura, altura };
            if (cabe(ret, 0)) return ret;
          }
        };
        const precoDentro = comPreco && interno && acharDentro(medidas.total);
        const inteiro = precoDentro || (comPreco && (!interno || w > 760) && achar(medidas.total, 44, tentativasToque));
        const dentro = precoDentro || (!inteiro && interno && acharDentro(medidas.reduzido));
        const ret = dentro || inteiro || achar(medidas.reduzido, 44, tentativasToque) ||
          achar(medidas.reduzido, 0, !medidos.length || soltos > 1 ? soltos : o.l.n === ativo ? deslocamentos.length : 5);
        if (!ret) {
          ver(o.pino, false);
          continue;
        }
        usados.push(ret);
        ret.pino = o.pino;
        ver(o.preco, Boolean(inteiro));
        ver(o.pino, true);
        o.pino.style.transform = 'translate3d(' + ret.x + 'px,' + ret.y + 'px,0) translate(-50%,-100%)';
        o.haste.style.display = dentro ? 'none' : '';
        o.pino.classList.toggle('pino--solto', !dentro);
        const dx = base.x - ret.x, dy = base.y - ret.y;
        o.haste.style.height = Math.hypot(dx, dy) + 'px';
        o.haste.style.transform = 'rotate(' + Math.atan2(-dx, dy) + 'rad)';
      }
      for (const ret of usados) {
        ret.pino.classList.toggle('pino--toque', !usados.some(outro => outro !== ret && colide(ret, outro, 44)));
      }
    }

    function quadro(agora) {
      quadroId = 0;
      if (suspenso()) return;
      const dt = ultimoQuadro === null ? 0 : agora - ultimoQuadro;
      ultimoQuadro = agora;
      relogio += dt;
      iniciarIntro();
      if (intro) {
        const tempo = relogio - intro.inicio;
        lotes.forEach((o, i) => { o.mostrar.value = limite((tempo - i * 139) / 680, 0, 1); });
        if (tempo >= 2160) intro = null;
        sujo = true;
      }
      if (mudancaMargem) {
        const t = limite((relogio - mudancaMargem.inicio) / 420, 0, 1);
        for (const k of Object.keys(margens)) margens[k] = mistura(mudancaMargem.de[k], margemAlvo[k], suave(t));
        if (t === 1) mudancaMargem = null;
        ajustarAoEspaco();
        sujo = true;
      }
      if (tour && relogio >= tour.proximo) avancarVoo();
      if (transicao) {
        const { inicio, tempo, de, para, arco } = transicao;
        const t = limite((relogio - inicio) / tempo, 0, 1), f = suave(t);
        for (const k of Object.keys(para)) estado[k] = mistura(de[k], para[k], f);
        if (arco) {
          estado.dist = Math.min(DISTANCIA_MAXIMA, estado.dist + Math.sin(t * Math.PI) * arco);
          if (modo === 'voo') estado.yaw += Math.sin(t * Math.PI) * .29;
        }
        if (t === 1) transicao = null;
        sujo = true;
      } else if (girando && !reduzir.matches) {
        estado.yaw += Math.min(dt, 60) * .00016;
        sujo = true;
      }

      if (!toques.size && (Math.abs(velocidadeYaw) + Math.abs(velocidadePitch) > .000035)) {
        const decaimento = Math.exp(-Math.min(dt, 60) / 105);
        estado.yaw += velocidadeYaw * Math.min(dt, 60);
        estado.pitch = limite(estado.pitch + velocidadePitch * Math.min(dt, 60), .13, 1.554);
        velocidadeYaw *= decaimento;
        velocidadePitch *= decaimento;
        sujo = true;
      }
      let levantando = false;
      for (const o of lotes) {
        // Na altura dos olhos o pavimento fica nivelado com a rua.
        const alvo = modo === 'chao' ? 0 : o.l.n === ativo ? 12 : o.l.n === hover && !o.fora ? 6 : 0;
        if (o.y === alvo) continue;
        o.y = reduzir.matches || Math.abs(o.y - alvo) < .07 ? alvo : mistura(o.y, alvo, 1 - Math.exp(-dt / 71));
        o.grupo.position.y = o.y;
        o.lateral.visible = o.topo.castShadow = o.lateral.castShadow = o.y > .03;
        levantando ||= o.y !== alvo;
        renderer.shadowMap.needsUpdate = true;
        sujo = true;
      }
      let crescendo = false;
      if (simAtual && simAtual.grupo.scale.y < 1) {
        const f = reduzir.matches ? 1 : limite((relogio - simAtual.inicio) / 600, .006, 1);
        simAtual.grupo.scale.y = 1 - (1 - f) ** 3;
        crescendo = f < 1;
        renderer.shadowMap.needsUpdate = true;
        sujo = true;
      }
      if (sujo) {
        posicionarCamera();
        renderer.render(cena, camera);
        rotular();
        sujo = false;
      }
      if (intro || transicao || mudancaMargem || tour || girando && !reduzir.matches || levantando || crescendo ||
          !toques.size && Math.abs(velocidadeYaw) + Math.abs(velocidadePitch) > .000035) agendar();
      else ultimoQuadro = null;
    }

    function medir() {
      const rect = canvas.getBoundingClientRect();
      const largura = Math.round(rect.width), altura = Math.round(rect.height);
      if (largura === w && altura === h) return;
      const primeira = !w || !h;
      w = largura;
      h = altura;
      lotes.forEach(o => { o.dimensoes = null; });
      if (!w || !h) {
        suspender();
        return;
      }
      renderer.setSize(w, h, false);
      if (['geral', 'alto', 'entorno'].includes(modo)) {
        const para = visaoGeral(modo);
        if (primeira || !transicao) estado = { ...para, yaw: encurtarYaw(estado.yaw, para.yaw) };
        else transicao.para = { ...para, yaw: encurtarYaw(transicao.de.yaw, para.yaw) };
      } else ajustarAoEspaco();
      pedir();
    }

    function acertar(e) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height || perdido) return 0;
      const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return 0;
      ponteiro.set(x * 2 - 1, 1 - y * 2);
      posicionarCamera();
      cena.updateMatrixWorld();
      raio.setFromCamera(ponteiro, camera);
      const n = raio.intersectObjects(clicaveis)[0]?.object.userData.n || 0;
      return n && !porNumero.get(n).fora ? n : 0;
    }

    function sobrevoar(n, e) {
      if (n && porNumero.get(n).fora) n = 0;
      aoPassar(n, e?.clientX || 0, e?.clientY || 0);
      if (n === hover) return;
      hover = n;
      canvas.classList.toggle('hot', !!n);
      aplicarLotes();
    }

    function acionar(n) {
      if (!n || porNumero.get(n).fora) return;
      interromper();
      aoEscolher(n);
    }

    function mover(dx, dy) {
      const escala = estado.dist * 2 * Math.tan(rad(camera.fov / 2)) / h;
      const c = Math.cos(estado.yaw), s = Math.sin(estado.yaw);
      estado.x = limite(estado.x - escala * (dx * c + dy * s), -865, 865);
      estado.z = limite(estado.z + escala * (dx * s - dy * c), -525, 525);
    }

    function pinça() {
      const [a, b] = [...toques.values()];
      return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }

    function pressionar(e, lote = 0) {
      if (e.button !== 0 && e.button !== 2) return;
      interromper();
      sinalizarInteracao();
      sobrevoar(0);
      zoomArmado = true;
      if (e.pointerType === 'mouse') canvas.focus({ preventScroll: true });
      try { canvas.setPointerCapture(e.pointerId); } catch { /* Ponteiros sintéticos podem não estar ativos. */ }
      toques.set(e.pointerId, { x: e.clientX, y: e.clientY, iniX: e.clientX, iniY: e.clientY,
        tempo: e.timeStamp, mover: e.button === 2 || e.shiftKey, botao: e.button, lote });
      if (toques.size === 1) gesto = null;
      else if (toques.size === 2) {
        prepararOrbita();
        gesto = 'pinça';
        duplo = pinça();
      }
      canvas.classList.add('drag');
      pedir();
    }

    function arrastar(e) {
      const p = toques.get(e.pointerId);
      if (!p) {
        if (e.pointerType === 'mouse') sobrevoar(acertar(e), e);
        return;
      }
      let dx = e.clientX - p.x, dy = e.clientY - p.y;
      const t = limite(e.timeStamp - p.tempo, 12, 42);
      p.x = e.clientX;
      p.y = e.clientY;
      p.tempo = e.timeStamp;
      if (toques.size === 2) {
        const par = pinça();
        if (duplo) {
          estado.dist = limite(estado.dist * duplo.d / par.d, 145, DISTANCIA_MAXIMA);
          mover(par.x - duplo.x, par.y - duplo.y);
        }
        duplo = par;
      } else if (toques.size === 1 && gesto !== 'pinça') {
        const toque = e.pointerType === 'touch';
        if (!gesto) {
          dx = p.x - p.iniX;
          dy = p.y - p.iniY;
          if (Math.hypot(dx, dy) < 5) return;
          gesto = toque && Math.abs(dy) > Math.abs(dx) ? 'rolar' : p.mover || e.shiftKey ? 'mover' : 'orbitar';
          if (gesto !== 'rolar') prepararOrbita();
        }
        if (gesto === 'rolar') return;
        if (gesto === 'mover') mover(dx, dy);
        else {
          const yaw = -dx * .0054, pitch = toque ? 0 : dy * .0045;
          estado.yaw += yaw;
          estado.pitch = limite(estado.pitch + pitch, .13, 1.554);
          if (!reduzir.matches) {
            velocidadeYaw = limite(yaw / t * .62, -.004, .004);
            velocidadePitch = limite(pitch / t * .62, -.003, .003);
          }
        }
      }
      pedir();
    }

    function soltar(e, cancelar) {
      const p = toques.get(e.pointerId);
      if (!p) return;
      toques.delete(e.pointerId);
      duplo = null;
      if (toques.size) return;
      canvas.classList.remove('drag');
      if (cancelar || e.timeStamp - p.tempo > 95) velocidadeYaw = velocidadePitch = 0;
      if (!gesto && !cancelar && p.botao === 0) acionar(p.lote || acertar(e));
      gesto = null;
      pedir();
    }

    function comando(para) {
      interromper();
      sinalizarInteracao();
      prepararOrbita();
      animar({ ...estado, ...para }, 340);
    }

    function ajustarZoom(fator) {
      if (!Number.isFinite(fator) || fator <= 0) return;
      comando({ dist: limite(estado.dist * fator, 145, DISTANCIA_MAXIMA) });
    }

    function rodar(radiano) {
      if (Number.isFinite(radiano)) comando({ yaw: estado.yaw + radiano });
    }

    canvas.style.touchAction = 'pan-y';
    if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
    if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-label', 'Maquete 3D dos Lotes Areão');
    for (const o of lotes) {
      o.lateral.visible = false;
      o.mostrar.value = introPendente ? 0 : 1;
      o.pino.addEventListener('click', e => { if (e.pointerType !== 'touch') acionar(o.l.n); });
      o.pino.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch') pressionar(e, o.l.n);
        else pousar();
      });
      o.pino.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') sobrevoar(o.l.n, e); });
      o.pino.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') sobrevoar(o.l.n, e); });
      o.pino.addEventListener('pointerleave', () => sobrevoar(0));
    }
    canvas.addEventListener('pointerdown', pressionar);
    canvas.addEventListener('pointermove', arrastar);
    canvas.addEventListener('pointerup', e => soltar(e, false));
    canvas.addEventListener('pointercancel', e => soltar(e, true));
    canvas.addEventListener('lostpointercapture', e => soltar(e, true));
    canvas.addEventListener('pointerleave', () => sobrevoar(0));
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('blur', () => { zoomArmado = false; });
    canvas.addEventListener('wheel', e => {
      if (!zoomArmado && !document.fullscreenElement?.contains(canvas)) return;
      e.preventDefault();
      interromper();
      sinalizarInteracao();
      prepararOrbita();
      const passo = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
      estado.dist = limite(estado.dist * Math.exp(limite(e.deltaY * passo, -700, 700) * .00105), 145, DISTANCIA_MAXIMA);
      pedir();
    }, { passive: false });
    canvas.addEventListener('keydown', e => {
      const teclas = {
        ArrowLeft: () => rodar(.35), ArrowRight: () => rodar(-.35),
        ArrowUp: () => comando({ pitch: limite(estado.pitch + .15, .13, 1.554) }),
        ArrowDown: () => comando({ pitch: limite(estado.pitch - .15, .13, 1.554) }),
        '+': () => ajustarZoom(.8), '-': () => ajustarZoom(1.25), Home: () => vista('geral')
      };
      if (Object.hasOwn(teclas, e.key)) {
        e.preventDefault();
        teclas[e.key]();
      }
    });

    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      perdido = true;
      suspender();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      perdido = false;
      sombraMudou();
    });
    document.addEventListener('visibilitychange', () => document.hidden ? suspender() : pedir());
    reduzir.addEventListener('change', () => {
      if (reduzir.matches) {
        if (transicao) estado = transicao.para;
        if (mudancaMargem) margens = { ...margemAlvo };
        transicao = mudancaMargem = null;
        velocidadeYaw = velocidadePitch = 0;
        pousar();
        ajustarAoEspaco();
      }
      pedir();
    });
    if ('ResizeObserver' in window) new ResizeObserver(medir).observe(palco);
    window.addEventListener('resize', medir);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visivel = e.isIntersecting;
        if (visivel) pedir();
        else suspender();
      }).observe(canvas);
    }
    document.fonts?.ready.then(() => {
      lotes.forEach(o => { o.dimensoes = null; });
      pedir();
    });
    new MutationObserver(() => {
      lotes.forEach(o => { o.dimensoes = null; });
      pedir();
    }).observe(rotulos, { attributes: true, attributeFilter: ['class'] });
    aplicarLotes();
    medir();

    return {
      canvas,
      escolher: selecionar,
      filtrar(fn) {
        filtro = typeof fn === 'function' ? fn : () => true;
        if (hover && !filtro(hover)) sobrevoar(0);
        aplicarLotes();
      },
      atualizar() {
        for (const l of LOTS) {
          const o = porNumero.get(l.n);
          if (o) o.l = l;
        }
        aplicarLotes();
        atualizarSimulacao();
      },
      margem: mudarMargem,
      vista,
      girar(ligado) {
        if (!ligado) {
          girando = false;
          pedir();
          return;
        }
        interromper();
        prepararOrbita();
        girando = !reduzir.matches;
        pedir();
      },
      zoom: ajustarZoom,
      rodar,
      medidas(ligado) {
        if (cotasLigadas === !!ligado) return;
        cotasLigadas = !!ligado;
        atualizarCotas();
        pedir();
      },
      sol(valor) {
        if (!Number.isFinite(valor)) return;
        hora = limite(valor, 6, 18.5);
        luz.atualizar(hora);
        sombraMudou();
      },
      galpao(opcoes) {
        simular = opcoes ? { ocupacao: limite(Number(opcoes.ocupacao) || .15, .15, .60),
          altura: limite(Number(opcoes.altura) || 5, 5, 12) } : null;
        atualizarSimulacao();
      },
      voo: passeio,
      estado: () => ({ ativo, yaw: estado.yaw, pitch: estado.pitch, dist: estado.dist, x: estado.x, z: estado.z,
        voo: !!tour, girando, lotes: lotes.map(o => ({ n: o.l.n, y: o.y })) }),
      ponto(n) {
        const o = porNumero.get(Number(n));
        if (!o || !w || !h) return undefined;
        posicionarCamera();
        const p = projetar(xyz(o.c, o.y + .72));
        const r = canvas.getBoundingClientRect();
        return { x: r.left + p.x, y: r.top + p.y };
      }
    };
  }

  let instancia;
  window.Cena = {
    iniciar(opcoes) {
      if (!opcoes?.canvas?.parentElement || !opcoes?.rotulos || !window.THREE ||
          typeof LOTS === 'undefined' || typeof MEDIDAS === 'undefined' || typeof RUAS === 'undefined') return false;
      if (instancia) return instancia.canvas === opcoes.canvas;
      let renderer;
      try {
        const canvas = opcoes.canvas;
        const atributos = { alpha: false, antialias: true, powerPreference: 'high-performance' };
        const context = canvas.getContext('webgl2', atributos) || canvas.getContext('webgl', atributos);
        if (!context) return false;
        renderer = new THREE.WebGLRenderer({ canvas, context, ...atributos });
        instancia = criarCena(opcoes, renderer);
        return true;
      } catch (erro) {
        renderer?.dispose();
        console.warn('Maquete 3D indisponível.', erro);
        return false;
      }
    },
    escolher: (...args) => instancia?.escolher(...args),
    filtrar: (...args) => instancia?.filtrar(...args),
    atualizar: (...args) => instancia?.atualizar(...args),
    margem: (...args) => instancia?.margem(...args),
    vista: (...args) => instancia?.vista(...args),
    girar: (...args) => instancia?.girar(...args),
    zoom: (...args) => instancia?.zoom(...args),
    rodar: (...args) => instancia?.rodar(...args),
    medidas: (...args) => instancia?.medidas(...args),
    sol: (...args) => instancia?.sol(...args),
    galpao: (...args) => instancia?.galpao(...args),
    voo: (...args) => instancia?.voo(...args),
    estado: () => instancia?.estado(),
    ponto: n => instancia?.ponto(n)
  };
})();
