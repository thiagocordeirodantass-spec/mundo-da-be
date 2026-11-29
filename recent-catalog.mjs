const TTL=6*60*60*1000;
export function createRecentCatalog({fetcher=fetch, clock=Date.now}={}) {
 const cache=new Map(), pending=new Map();
 async function request(path,token,params={}) {
  if(!token) throw new Error('Configure o token TMDB em Administração > Integrações.');
  const url=new URL('https://api.themoviedb.org/3/'+path);url.search=new URLSearchParams({language:'pt-BR',...params});
  const res=await fetcher(url,{headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!res.ok) throw new Error('TMDB indisponível ou token inválido.');return res.json();
 }
 const image=(path,size)=>typeof path==='string'&&/^\/[\w.-]+$/.test(path)?`https://image.tmdb.org/t/p/${size}${path}`:'';
 function normalize(i,type){return {id:i.id,type,title:String(i.title||i.name||''),date:i.release_date||i.first_air_date||'',description:String(i.overview||''),cover:image(i.poster_path,'w500'), rating:Number(i.vote_average)||0, genres:i.genre_ids||[],url:`https://www.themoviedb.org/${type}/${i.id}`};}
 async function feed(section,token,page=1,query=''){
 const today=new Date(clock()).toISOString().slice(0,10), since=(Number(today.slice(0,4))-1)+'-01-01';
 const conf={freeMovies:['discover/movie','movie',{watch_region:'BR',with_watch_monetization_types:'free|ads',sort_by:'popularity.desc'}],freeSeries:['discover/tv','tv',{watch_region:'BR',with_watch_monetization_types:'free|ads',sort_by:'popularity.desc'}],movies:['discover/movie','movie',{'primary_release_date.gte':since,'primary_release_date.lte':today,sort_by:'popularity.desc'}],series:['discover/tv','tv',{'first_air_date.gte':since,'first_air_date.lte':today,sort_by:'popularity.desc'}],anime:['discover/tv','tv',{with_genres:'16',with_origin_country:'JP',sort_by:'popularity.desc','first_air_date.gte':since,'first_air_date.lte':today}],docs:['discover/movie','movie',{with_genres:'99','primary_release_date.gte':since,'primary_release_date.lte':today}],upcoming:['discover/movie','movie',{'primary_release_date.gte':today,sort_by:'popularity.desc'}],trending:['trending/all/week','',{}],search:['search/multi','',{query}]}[section];
 if(!conf||!Number.isInteger(page)||page<1||page>100||query.length>160)throw new Error('Consulta inválida.');
 if(!token)throw new Error('Configure o token TMDB em Administração > Integrações.');
 const key=JSON.stringify([token,section,page,query]);const old=cache.get(key);if(old&&clock()-old.at<TTL)return old.data;if(pending.has(key))return pending.get(key);
 const job=(async()=>{try{const data=await request(conf[0],token,{...conf[2],page:String(page),include_adult:'false',...(conf[1]==='movie'?{region:'BR'}:{})});if(!Array.isArray(data.results))throw new Error('Resposta inválida do TMDB.');const result={items:data.results.filter(i=>!i.adult&&Number.isInteger(i.id)&&['movie','tv'].includes(conf[1]||i.media_type)).map(i=>normalize(i,conf[1]||i.media_type)),hasMore:page<Math.min(100,Number(data.total_pages)||1),updatedAt:clock(),stale:false};if(cache.size>=150)cache.delete(cache.keys().next().value);cache.set(key,{at:clock(),data:result});return result;}catch(e){if(old)return {...old.data,stale:true};throw e;}finally{pending.delete(key);}})();pending.set(key,job);return job;
 }
 async function details(type,id,token){if(!['movie','tv'].includes(type)||!/^\d{1,10}$/.test(String(id)))throw new Error('Título inválido.'); const d=await request(`${type}/${id}`,token,{append_to_response:'videos,watch/providers'});const br=d['watch/providers']?.results?.BR;return {...normalize(d,type),seasons:(d.seasons||[]).filter(s=>s.season_number>0).map(s=>({name:s.name,number:s.season_number,episodes:s.episode_count})),providers:(br?.flatrate||[]).map(p=>p.provider_name),freeProviders:[...new Set([...(br?.free||[]),...(br?.ads||[])].map(p=>p.provider_name).filter(Boolean))],watchUrl:br?.link||'',trailer:(d.videos?.results||[]).find(v=>v.site==='YouTube'&&v.type==='Trailer'&&/^[\w-]{11}$/.test(v.key))?.key||''};}
 return {feed,details};
}
