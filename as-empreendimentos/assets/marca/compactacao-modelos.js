// O servidor entrega os arquivos compactos como dados. O GLTFLoader
// recebe os mesmos bytes do original, inclusive UV e índices.
async function desembrulhar(url) {
  if (typeof DecompressionStream !== 'function') return null;
  try {
    const response = await fetch(url + '.pack', {priority:'low'});
    if (!response.ok || !response.body) return null;
    const dados = response.body.pipeThrough(new DecompressionStream('gzip'));
    return await new Response(dados).arrayBuffer();
  } catch (_) {
    return null;
  }
}
async function carregarGlb(loader, url) {
  const arquivo = new URL(url, location.href);
  const bytes = await desembrulhar(arquivo.origin + arquivo.pathname);
  if (!bytes) return loader.loadAsync(url);
  try {
    return await new Promise((ok, erro) => loader.parse(bytes, new URL('.', arquivo).href, ok, erro));
  } catch (_) {
    return loader.loadAsync(url);
  }
}
async function carregarModelo(id) {
  const pasta = '../models/' + id + '/';
  const gltf = pasta + id + '.gltf';
  if (id !== 'potted_plant_01') return new THREE.GLTFLoader().loadAsync(gltf);
  const bytes = await desembrulhar(pasta + id + '.bin');
  if (!bytes) return new THREE.GLTFLoader().loadAsync(gltf);
  const blob = URL.createObjectURL(new Blob([bytes], {type:'application/octet-stream'}));
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => url.endsWith('/' + id + '.bin') ? blob : url);
  try {
    return await new THREE.GLTFLoader(manager).loadAsync(gltf);
  } catch (_) {
    return new THREE.GLTFLoader().loadAsync(gltf);
  } finally {
    URL.revokeObjectURL(blob);
  }
}
async function luzDoCeu(loader, url, ok, falha) {
  const bytes = await desembrulhar(url.split('?')[0]);
  if (!bytes) { loader.load(url, ok, undefined, falha); return; }
  const blob = URL.createObjectURL(new Blob([bytes], {type:'application/octet-stream'}));
  loader.load(blob, h => {URL.revokeObjectURL(blob);ok(h);}, undefined, () => {
    URL.revokeObjectURL(blob);
    loader.load(url, ok, undefined, falha);
  });
}

window.tourCompactacao = {carregarGlb, carregarModelo, luzDoCeu};
