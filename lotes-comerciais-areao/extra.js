/* Interação extra. Tudo parte de LOTS, então acompanha a planilha (render/select são refeitos a cada mudança). */
(()=>{
const calmo=matchMedia('(prefers-reduced-motion: reduce)');
const brl=n=>money.format(n);
const tip=document.createElement('div');tip.className='tip';tip.hidden=true;document.body.append(tip);
function mostraDica(n,x,y){
 if(!n){tip.hidden=true;return}
 const l=LOTS[n-1];
 tip.classList.toggle('sold',!l.price);
 tip.innerHTML='<b>Lote '+l.id+'</b><i>'+(l.price?'Disponível':'Vendido')+'</i> · '+area(l.area)+(l.price?'<br>'+brl(l.price):'')+'<small>Clique para abrir a ficha</small>';
 (document.fullscreenElement||document.body).append(tip);tip.hidden=false;
 const w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=Math.max(8,Math.min(innerWidth-w-8,x+16))+'px';
 tip.style.top=Math.max(8,y+16+h>innerHeight?y-h-12:y+16)+'px';
}
addEventListener('scroll',()=>{tip.hidden=true},{passive:true});
document.addEventListener('lote-hover',e=>mostraDica(e.detail.n,e.detail.x,e.detail.y));

/* foto do topo clicável */
const foto=document.querySelector('.hero-photo');
const svg=document.createElementNS(ns,'svg');svg.setAttribute('class','hero-map');svg.setAttribute('viewBox','0 0 1600 899');svg.setAttribute('preserveAspectRatio','xMidYMid slice');svg.setAttribute('aria-label','Lotes na foto aérea');
LOTS.forEach(l=>{
 const p=document.createElementNS(ns,'polygon');p.setAttribute('points',l.points);p.setAttribute('role','button');p.setAttribute('tabindex','0');p.dataset.n=l.n;
 const abre=()=>{tip.hidden=true;document.querySelector('#three').click();select(l.n);document.querySelector('#explorar').scrollIntoView({behavior:calmo.matches?'auto':'smooth'})};
 p.addEventListener('click',abre);
 p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abre()}});
 p.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')mostraDica(l.n,e.clientX,e.clientY)});
 p.addEventListener('pointerleave',()=>{tip.hidden=true});
 p.addEventListener('focus',()=>{if(!p.matches(':focus-visible'))return;const r=p.getBoundingClientRect();mostraDica(l.n,r.left+r.width/2,r.top+r.height/2)});
 p.addEventListener('blur',()=>{tip.hidden=true});
 svg.append(p);
});
foto.append(svg);

/* destaques do topo */
const stats=document.createElement('div');stats.className='stats';document.querySelector('.hero-copy').append(stats);
function destaques(){
 const livres=LOTS.filter(l=>l.price),lista=livres.length?livres:LOTS,areas=lista.map(l=>l.area);
 const m2=n=>Math.round(n).toLocaleString('pt-BR');
 stats.innerHTML='<span><b>'+livres.length+' de '+LOTS.length+'</b>lotes disponíveis</span><span><b>'+m2(Math.min(...areas))+' a '+m2(Math.max(...areas))+' m²</b>área dos '+(livres.length?'disponíveis':'lotes')+'</span>'+(livres.length?'<span><b>'+brl(Math.min(...livres.map(l=>l.price))).replace(',00','')+'</b>a partir de</span>':'');
 svg.querySelectorAll('polygon').forEach(p=>{const l=LOTS[p.dataset.n-1];p.classList.toggle('sold',!l.price);p.setAttribute('aria-label','Lote '+l.id+', '+area(l.area)+', '+(l.price?'disponível':'vendido'))});
}

/* filtro também no mapa, e ordem da lista */
const ordem=document.createElement('label');ordem.className='sort';
ordem.innerHTML='Ordenar <select><option value="n">por número</option><option value="preco">menor valor</option><option value="area">maior área</option></select>';
document.querySelector('.inventory-head').append(ordem);
const escolha=ordem.querySelector('select');
const fa=document.querySelector('#f-area'),fp=document.querySelector('#f-preco');
function limites(){
 const ar=LOTS.map(l=>l.area),pr=LOTS.filter(l=>l.price).map(l=>l.price);
 const ajusta=(el,min,max,passo,fim)=>{const solto=!el.dataset.usado;el.min=min;el.max=max;el.step=passo;if(solto)el.value=fim==='max'?max:min};
 ajusta(fa,Math.floor(Math.min(...ar)/100)*100,Math.floor(Math.max(...ar)/100)*100,100,'min');
 if(pr.length)ajusta(fp,Math.floor(Math.min(...pr)/1e4)*1e4,Math.ceil(Math.max(...pr)/1e4)*1e4,1e4,'max');
 document.querySelector('#o-area').textContent=Number(fa.value).toLocaleString('pt-BR')+' m²';
 document.querySelector('#o-preco').textContent=brl(Number(fp.value)).replace(',00','');
}
const cabe=l=>(filter==='all'||(filter==='open'?!!l.price:!l.price))&&l.area>=Number(fa.value)&&(!fp.dataset.usado||!!l.price&&l.price<=Number(fp.value));
window.loteFora=n=>!cabe(LOTS[n-1]);
[fa,fp].forEach(el=>el.addEventListener('input',()=>{el.dataset.usado=1;render()}));
document.querySelector('#f-limpa').addEventListener('click',()=>{delete fa.dataset.usado;delete fp.dataset.usado;document.querySelector('[data-filter=all]').click()});
function arruma(){
 const cards=document.querySelector('#cards'),v=escolha.value;
 [...cards.children].sort((a,b)=>{const x=LOTS[a.dataset.lot-1],y=LOTS[b.dataset.lot-1];
  if(v==='preco')return (x.price||Infinity)-(y.price||Infinity)||x.n-y.n;
  if(v==='area')return y.area-x.area||x.n-y.n;
  return x.n-y.n}).forEach(c=>{c.hidden=!cabe(LOTS[c.dataset.lot-1]);cards.append(c)});
 const n=[...cards.querySelectorAll('.card')].filter(c=>!c.hidden).length;
 cards.querySelector('.empty')?.remove();
 if(!n){const p=document.createElement('p');p.className='empty';p.textContent='Nenhum lote com esses filtros.';cards.append(p)}
 if(fa.dataset.usado||fp.dataset.usado)document.querySelector('#count').textContent=n+(n===1?' lote encontrado':' lotes encontrados');
 document.querySelectorAll('#polygons polygon').forEach(p=>p.classList.toggle('off',!cabe(LOTS[p.dataset.lot-1])));
 svg.querySelectorAll('polygon').forEach(p=>p.classList.toggle('off',!cabe(LOTS[p.dataset.n-1])));
 window.Maquete?.redraw();
}
escolha.addEventListener('change',arruma);
const renderBase=render;render=function(){limites();renderBase();arruma();destaques()};

/* ficha: anterior/próximo, entrada e saldo, compartilhar */
const zap=document.createElement('a');zap.className='link wa';zap.target='_blank';zap.rel='noopener noreferrer';zap.textContent='Compartilhar no WhatsApp';
document.querySelector('.detail-actions').prepend(zap);
const passos=document.createElement('div');passos.className='step';
passos.innerHTML='<button type="button" data-p="-1">‹ Lote anterior</button><button type="button" data-p="1">Próximo lote ›</button>';
document.querySelector('#data').before(passos);
passos.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;const passo=Number(b.dataset.p);for(let i=1;i<LOTS.length;i++){const n=(selected-1+passo*i+LOTS.length)%LOTS.length+1;if(!window.loteFora?.(n)){select(n);break}}});
function completa(){
 const l=LOTS[selected-1],dados=document.querySelector('#data');
 if(l.price){
  const entrada=Math.round(l.price*30)/100,d=document.createElement('div');d.className='split';
  d.innerHTML='<div>Entrada (30%)<b>'+brl(entrada)+'</b></div><div>Saldo em até 24 parcelas<b>'+brl(l.price-entrada)+'</b></div>';
  dados.querySelector('dl').after(d);
 }
 zap.href='https://wa.me/?text='+encodeURIComponent('Lote '+l.id+' · Lotes Comerciais Areão (Canelinha/SC): '+area(l.area)+(l.price?', '+brl(l.price):', vendido')+'\n'+lotUrl(l.id));
}
const selectBase=select;select=function(n,go){selectBase(n,go);completa();window.Maquete?.redraw()};

/* girar sozinho e tela cheia */
const orbit=document.querySelector('#orbit'),host=document.querySelector('#scene3d');
function botao(acao,texto){const b=document.createElement('button');b.type='button';b.dataset.action=acao;b.textContent=texto;orbit.append(b);return b}
if(window.Maquete&&!calmo.matches){const g=botao('spin','Girar sozinho');g.setAttribute('aria-pressed','false');document.addEventListener('maquete-giro',e=>g.setAttribute('aria-pressed',String(e.detail)))}
if(host.requestFullscreen){
 const t=botao('full','Tela cheia');
 t.addEventListener('click',()=>{document.fullscreenElement?document.exitFullscreen():host.requestFullscreen().catch(()=>{})});
 document.addEventListener('fullscreenchange',()=>{t.textContent=document.fullscreenElement?'Sair da tela cheia':'Tela cheia';tip.hidden=true});
}

/* seções aparecem ao rolar */
if(!calmo.matches&&'IntersectionObserver' in window){
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
 document.querySelectorAll('.inventory,.location,.sales').forEach(s=>{if(s.getBoundingClientRect().top>innerHeight){s.classList.add('rise');io.observe(s)}});
}
render();select(selected);
})();
