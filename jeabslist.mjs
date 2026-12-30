// This public endpoint is limited to two read-only operations. Origin checks
// restrict browser access but do not identify or authenticate a coordinator.
const site='https://mkultra425.github.io';
const cors={'Access-Control-Allow-Origin':site,'Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(status,body={})=>Response.json(body,{status,headers:cors});
const clean=(s,key)=>typeof s==='string'&&!s.includes(key)?s.trim().slice(0,120):'';
function avatar(v,key){
 const urls=[v.avatar_url,v.avatarUrl,v.avatar?.url,v.avatar,v.avatar_image,v.profile_image_url,v.headimgurl,v.head_img,v.headUrl,v.portrait_url,v.photo_url,v.photo];
 for(const value of urls){
  if(typeof value!=='string'||!value.trim()||value.length>2048||value.includes(key)||!/^https:\/\/|^\//i.test(value))continue;
  try{
   const url=new URL(value,'https://jeabslist.com');
   if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port)return url.href
  }catch{}
 }
 return ''
}
function select(data,kingdom,id,key){
 if(id){
  const v=data?.data?.player??data?.player??data?.data??data;
  const name=clean(v?.name,key);
  if(!name||String(v.governor_id??v.player_id??v.id??id)!==id)return null;
  return {player_id:id,name,avatar_url:avatar(v,key)}
 }
 const board=data?.data??data;
 if(!Array.isArray(board?.entries)||String(board.kingdom_id??kingdom)!==kingdom||String(board.board_type??20)!=='20')return null;
 const entries=[],seen=new Set(),ranks=new Set();
 for(const e of board.entries){
  const rank=Number(e?.rank),player_id=String(e?.player_id??'');
  if(!Number.isInteger(rank)||rank<1||rank>20||!/^[1-9]\d{0,14}$/.test(player_id)||ranks.has(rank)||seen.has(player_id))continue;
  entries.push({rank,player_id,name:clean(e.name,key)||player_id});
  seen.add(player_id);ranks.add(rank)
 }
 return {kingdom_id:kingdom,board_type:20,entries:entries.sort((a,b)=>a.rank-b.rank)}
}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(request.method!=='GET')return reply(405);
  if(url.pathname==='/health')return reply(env.JEABSLIST_API_KEY&&env.LOOKUPS&&env.BUDGET?200:503,{service:'ks1884-rally-lookup'});
  if(request.headers.get('Origin')!==site)return reply(403);
  const match=/^\/(?:kingdoms\/([1-9]\d{0,5})\/leaderboards\/20|players\/([1-9]\d{0,14}))$/.exec(url.pathname);
  if(!match||url.search)return reply(404);
  const key=env.JEABSLIST_API_KEY?.trim();
  if(!key||!env.LOOKUPS||!env.BUDGET)return reply(503);
  let stage='cache';
  try{
   const cache=caches.default,cacheKey=new Request(url.href);
   const hit=await cache.match(cacheKey);
   if(hit)return reply(200,await hit.json());
   stage="limit";
   if(!(await env.LOOKUPS.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})).success||
      !(await env.BUDGET.limit({key:'all'})).success)return reply(429);
   stage='request';
   const response=await fetch('https://jeabslist.com/api/v1'+url.pathname,{
    headers:{Authorization:'Bearer '+key,Accept:'application/json','User-Agent':'RallyCoordinator/1.0 (Kingshot player lookup)'},
    redirect:'manual',signal:AbortSignal.timeout(9500)
   });
   if(!response.ok)return reply([404,429].includes(response.status)?response.status:[401,402,403].includes(response.status)?503:502,{reason:'upstream',status:response.status});
   stage="json";
   const payload=select(await response.json(),match[1],match[2],key);
   if(!payload||JSON.stringify(payload).includes(key))return reply(502,{reason:"format"});
   if(!payload.entries||payload.entries.length)ctx.waitUntil(cache.put(cacheKey,Response.json(payload,{headers:{'Cache-Control':'public, max-age=600'}})).catch(()=>{}));
   return reply(200,payload)
  }catch(err){return reply(err?.name==='TimeoutError'?504:502,{reason:stage})}
 }
}
