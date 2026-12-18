const AreaoPlanilha=(()=>{
 const ids=Array.from({length:10},(_,i)=>String(i+1).padStart(2,'0'));
 const n=s=>{if(!/^\d+(?:[,.]\d{1,2})?$/.test(s))throw Error('Número inválido');return Number(s.replace(',','.'))};
 function parse(raw){
  const [header,...rows]=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if(header.trim()!=='lote;area_m2;valor_brl;status'||rows.length!==10)throw Error('Estrutura inválida');
  const data=new Map();
  for(const row of rows){
   let [id,area,price,status,...extra]=row.split(';').map(c=>c.trim().replace(/^"|"$/g,''));
   if(!/^\d{1,2}$/.test(id||'')||extra.length||!['Disponível','Vendido'].includes(status))throw Error('Lote inválido');
   id=id.padStart(2,'0');
   if(!ids.includes(id)||data.has(id)||!(n(area)>0))throw Error('Identificação inválida');
   const value=status==='Disponível'?n(price):null;
   if(status==='Disponível'&&!(value>0))throw Error('Informe o valor do lote disponível');
   data.set(id,{id,area:n(area),price:value,status});
  }
  return ids.map(id=>data.get(id));
 }
 async function read(){
  const res=await fetch('planilha-areao.csv',{cache:'no-store'});
  if(!res.ok)throw Error('Planilha indisponível');
  return parse(await res.text());
 }
 return {parse,read};
})();
