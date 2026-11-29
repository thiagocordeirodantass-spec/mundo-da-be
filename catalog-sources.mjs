import {readFile} from 'node:fs/promises';

const cache = new Map();
const archiveProviders = {
  recent: {collection:"opensource_movies",label:"Cinema independente recente · Internet Archive",type:"Filme",genre:"Cinema independente",recent:true},
  classics: {collection:'feature_films',label:'Cinema clássico · Internet Archive',type:'Filme',genre:'Clássicos'},
  series: {collection:'classic_tv',label:'Séries clássicas · Internet Archive',type:'Série',genre:'Séries clássicas'},
  documentaries: {collection:'prelinger',label:'Prelinger Archives',type:'Filme',genre:'Documentário'}
};
function sourceError(message,status=502){const error=new Error(message);error.status=status;return error;}
function plain(value,max=6000){return String(Array.isArray(value)?value.join(', '):value??'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim().slice(0,max);}
function licenseURL(value){
  for(const text of (Array.isArray(value)?value:[value])){
    try{const url=new URL(text);if(['creativecommons.org','www.creativecommons.org'].includes(url.hostname)&&['http:','https:'].includes(url.protocol)&&(/^\/publicdomain\/(mark|zero)\/1\.0\/?$/.test(url.pathname)||/^\/licenses\/(?:publicdomain\/?|by(?:-sa)?\/[1-4]\.\d\/?)$/.test(url.pathname))){url.protocol='https:';return url.href;}}catch{}
  }return '';
}
function licenseLabel(url){return url.includes('/publicdomain/')||url.includes('/licenses/publicdomain')?'Domínio público (informado pelo acervo)':url.includes('/by-sa/')?'CC BY-SA (informado pelo acervo)':'CC BY (informado pelo acervo)';}
async function remoteJSON(url){
  const key=url.toString(),cached=cache.get(key);if(cached&&cached.expires>Date.now())return structuredClone(cached.data);
  let response,data;try{response=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{Accept:'application/json'},redirect:'error'});if(!response.ok)throw new Error();data=await response.json();}catch{throw sourceError('O acervo está temporariamente indisponível. Tente novamente em instantes.');}
  if(data.error)throw sourceError('O acervo não conseguiu concluir a busca. Tente novamente.');
  if(cache.size>160)cache.delete(cache.keys().next().value);
  cache.set(key,{data,expires:Date.now()+5*60*1000});return structuredClone(data);
}
export async function curatedCatalog(){
  try{const data=JSON.parse(await readFile(new URL('./open-catalog.json',import.meta.url),'utf8'));if(!Array.isArray(data))throw new Error();return data;}catch(error){if(error.code==='ENOENT')return [];throw error;}
}
export async function discoverCatalog(provider='blender',query='',page=1){
  if(typeof query!=='string'||query.length>160)throw sourceError('Use uma busca com até 160 caracteres.',400);
  if(!Number.isInteger(page)||page<1||page>100)throw sourceError('Página inválida.',400);
  if(provider==='blender'){
    const all=await curatedCatalog();const needle=query.trim().toLocaleLowerCase('pt-BR');
    const items=all.filter(item=>!needle||[item.title,item.genre,item.description].join(' ').toLocaleLowerCase('pt-BR').includes(needle));
    return {provider,label:'Blender Open Movies',items,total:items.length,page:1,hasMore:false};
  }
  const config=archiveProviders[provider];if(!config)throw sourceError('Acervo desconhecido.',400);
  // A busca não usa operadores fornecidos pelo visitante e exige uma licença no item.
  const words=query.normalize('NFKC').replace(/[^\p{L}\p{N}\s-]/gu,' ').trim().split(/\s+/).filter(Boolean).slice(0,10);
  const terms=words.map(word=>'"'+word+'"').join(' AND ');
  const search='mediatype:movies AND collection:'+config.collection+' AND licenseurl:*'+(config.recent?' AND year:['+(new Date().getFullYear()-3)+' TO '+new Date().getFullYear()+']':'')+(terms?' AND ('+terms+')':'');
  const target=new URL('https://archive.org/advancedsearch.php');
  target.search=new URLSearchParams({q:search,rows:'24',page:String(page),output:'json','sort[]':config.recent?'year desc':'downloads desc'}).toString();
  for(const field of ['identifier','title','year','licenseurl','description','creator','language'])target.searchParams.append('fl[]',field);
  const data=await remoteJSON(target);if(!Array.isArray(data.response?.docs))throw sourceError('O acervo retornou uma resposta inválida.');
  const items=data.response.docs.flatMap(item=>{
    const license=licenseURL(item.licenseurl);if(!license||!/^[a-zA-Z0-9_.-]{1,200}$/.test(item.identifier||''))return [];
    return [{sourceId:'archive:'+item.identifier,archiveId:item.identifier,title:plain(item.title,200),type:config.type,genre:config.genre,year:Number(String(item.year||'').slice(0,4))||'',description:plain(item.description),cover:'https://archive.org/services/img/'+encodeURIComponent(item.identifier),backdrop:'',sourceUrl:'https://archive.org/details/'+encodeURIComponent(item.identifier),licenseUrl:license,license:licenseLabel(license),attribution:plain(item.creator,300)||config.label,provider,needsResolve:true}];
  });
  return {provider,label:config.label,items,total:Number(data.response.numFound)||0,page,hasMore:page*24<Number(data.response.numFound),note:'Somente licenças de reutilização declaradas pelo acervo são exibidas. Confira a fonte antes de importar.'};
}
export async function resolveArchive(identifier,provider='classics'){
  if(!/^[a-zA-Z0-9_.-]{1,200}$/.test(identifier||'')||!archiveProviders[provider])throw sourceError('Identificador de acervo inválido.',400);
  const data=await remoteJSON('https://archive.org/metadata/'+encodeURIComponent(identifier));
  const meta=data.metadata||{},license=licenseURL(meta.licenseurl);
  if(!license)throw sourceError('Este item não informa uma licença de reutilização compatível.',400);
  const collections=Array.isArray(meta.collection)?meta.collection:[meta.collection];
  if(!collections.includes(archiveProviders[provider].collection))throw sourceError('Este item não pertence ao acervo selecionado.',400);
  if(meta.mediatype!=='movies'||meta.is_dark||meta.access_restricted===true||meta.access_restricted==='true'||data.is_dark)throw sourceError('Este item não está disponível para importação.',400);
  const files=(data.files||[]).filter(file=>typeof file.name==='string'&&file.name.length<1000&&/\.mp4$/i.test(file.name)&&!file.private&&Number(file.size)>0&&!/sample|trailer|preview/i.test(file.name));
  files.sort((a,b)=>{const preferred=file=>/h\.?264|mpeg4|512kb/i.test(file.format||'')?0:1;return preferred(a)-preferred(b)||Number(a.size)-Number(b.size);});
  if(!files.length)throw sourceError('Este item não oferece um MP4 completo e público. Escolha outro título.',400);
  const file=files[0],url='https://archive.org/download/'+encodeURIComponent(identifier)+'/'+file.name.split('/').map(encodeURIComponent).join('/');
  const config=archiveProviders[provider];
  return {sourceId:'archive:'+identifier,title:plain(meta.title,200),type:config.type,genre:config.genre,year:Number(String(meta.year||meta.date||'').slice(0,4))||'',description:plain(meta.description),cover:'https://archive.org/services/img/'+encodeURIComponent(identifier),backdrop:'',url,sourceUrl:'https://archive.org/details/'+encodeURIComponent(identifier),licenseUrl:license,license:licenseLabel(license),attribution:plain(meta.creator,300)||config.label,demo:false};
}
