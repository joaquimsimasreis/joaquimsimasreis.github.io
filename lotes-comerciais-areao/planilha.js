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
/* Parses the public CSV export from the single "Lotes" tab. */
function parseGoogleLots(input) {
 const rows=[]; let row=[], field='', inQuote=false;
 const txt=input.replace(/^\uFEFF/,'');
 const cell=()=>{row.push(field);field=''};
 const line=()=>{cell();if(row.some(v=>v.trim()))rows.push(row);row=[]};
 for(let i=0;i<txt.length;i++){
  const c=txt[i];
  if(inQuote){
   if(c==='"'&&txt[i+1]==='"'){field+='"';i++}
   else if(c==='"')inQuote=false;
   else field+=c;
  }else if(c==='"'&&field==='')inQuote=true;
  else if(c===',')cell();
  else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;line()}
  else field+=c;
 }
 if(inQuote)throw Error('CSV inválido');
 line();
 const [header,...data]=rows;
 if(JSON.stringify(header?.map(v=>v.trim()))!==JSON.stringify(['Lote','Metragem (m²)','Valor (R$)','Status']) || data.length!==10)throw Error('Estrutura inválida');
 function pos(v){
  v=v.replace(/[\s\u00a0]/g,'').replace(/^R\$/,'');
  if(/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{1,2}$/.test(v))v=v.replace(/\./g,'').replace(',','.');
  else if(/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(v))v=v.replace(/,/g,'');
  if(!/^\d+(?:\.\d{1,2})?$/.test(v)||!(Number(v)>0))throw Error('Número inválido');
  return Number(v);
 }
 const mapped=new Map();
 for(const r of data){
  if(r.length!==4)throw Error('Linha inválida');
  let [id,area,price,status]=r.map(v=>v.trim());
  if(!/^\d{1,2}$/.test(id)||+id<1||+id>10||!['Disponível','Vendido'].includes(status))throw Error('Lote ou status inválido');
  id=id.padStart(2,'0');if(mapped.has(id))throw Error('ID duplicado');
  mapped.set(id,{id,area:pos(area),price:status==='Disponível'?pos(price):null,status});
 }
 return [...mapped.values()].sort((a,b)=>a.id.localeCompare(b.id));
}

 const googleUrl='https://docs.google.com/spreadsheets/d/e/2PACX-1vSYjtG0fct37Y-ijzz3ksvkXIkcg3cGJrjX8tMlYRpjM0kgCNSlO424QI_M6woVcBCXXVA9ieu4XsLk/pub?gid=582918030&single=true&output=csv';
 let recent=null, source='backup';
 async function read(){
  try{
   const r=await fetch(googleUrl,{cache:'no-store',credentials:'omit',signal:typeof AbortSignal.timeout==="function"?AbortSignal.timeout(4500):undefined});
   if(!r.ok)throw Error('Google indisponível');
   recent=parseGoogleLots(await r.text());source='google';return recent;
  }catch{
   if(recent){source='recent';return recent}
   const r=await fetch('planilha-areao.csv',{cache:'no-store'});
   if(!r.ok)throw Error('Cópia indisponível');
   source='backup';return parse(await r.text());
  }
 }
 return {parse,parseGoogleLots,read,get source(){return source}};
})();
