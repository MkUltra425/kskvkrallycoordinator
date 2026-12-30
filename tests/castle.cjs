const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('v2/index.html','utf8');
fs.mkdirSync('shots',{recursive:true});
let browser;
(async()=>{
browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
const errors=[],pages=[];
const stub=`
let cached=null;
const snapshot=v=>({val:()=>v});
function mock(path){
 return {child:k=>mock(path+'/'+k),onDisconnect:()=>({remove:async()=>{}}),
 set:value=>window.send({op:'set',path,value}),remove:()=>window.send({op:'remove',path}),
 once:async()=>snapshot(await window.send({op:'get',path})),
 on:(type,cb)=>{
 if(path.startsWith('.info')){cb(snapshot(path.includes('Offset')?window.zone:true));return}
 window.roomWatch=cb;window.send({op:'get',path}).then(v=>{cached=v;cb(snapshot(cached))})
 },
 transaction:async fn=>{
 for(let i=0;i<10;i++){
 const state=await window.send({op:'read',path});
 const value=fn(state.value);let ok=await window.send({op:'update',path,value,rev:state.rev});if(ok)return {committed:true}
 } throw Error('conflict')
 }
 }
}
window.firebase={initializeApp:()=>({database:()=>({ref:mock})}),database:{ServerValue:{TIMESTAMP:123}}};
`;
let data=null,rev=0,shared=2000000000000;
async function publish(){
 await Promise.all(pages.map(p=>p.evaluate(d=>{if(window.roomWatch){cached=d;window.roomWatch(snapshot(d))}},data)))
}
async function create(width,zone){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:980},deviceScaleFactor:1});
 const p=await ctx.newPage();pages.push(p);p.setDefaultTimeout(6500);
 p.on('pageerror',e=>{errors.push(e);console.log(e.message,e.stack?.slice(0,350))});
 await p.addInitScript(({zone,shared})=>{window.zone=zone;window.fake=shared;Date.now=()=>window.fake-window.zone;navigator.vibrate=()=>{window.buzz=true}},{zone,shared});
 await p.exposeFunction('send',async({op,path,value,rev:v})=>{
 if(path.startsWith('v2rooms/')){assert.equal(op,'get');assert.equal(path,'v2rooms/OLD/leaders');return [{name:'Imported',marchMs:0,team:'A'}]}
 assert(path.startsWith('v3rooms/TEST'));
 if(op==='get')return data;
 if(op==='read')return {value:data,rev};
 if(op==='update'){if(v!==rev)return false;data=value}
 else {data??={};data.members??={};let id=path.split('/').pop();if(op==='set')data.members[id]=value;else delete data.members[id]}
 rev++;await publish();return true
 });
 await p.route('**/*',r=>{let url=r.request().url();
 if(url.startsWith('https://preview.test/'))return r.fulfill({body:source,contentType:'text/html'});
 if(url.includes('firebase-app-compat.min'))return r.fulfill({body:stub,contentType:'text/javascript'});
 if(url.includes('firebase-database-compat.min'))return r.fulfill({body:'',contentType:'text/javascript'});
 return r.abort()});
 await p.goto('https://preview.test/?room=TEST');
 return p
}
let c=await create(1440,2300),l=await create(390,-1700);
const click=(p,s)=>p.locator(s).first().click();
async function join(p,name,role){
 await p.fill('#name',name);await p.selectOption('#role',role);await click(p,'#enter');await p.waitForSelector('#field')
}
await l.selectOption('#language','zh');
await click(l,'#joinQuick');await l.waitForSelector('.runner');
await click(c,'#hostQuick');await c.waitForSelector('.runner');
assert.equal(await l.locator('#simpleAction').isVisible(),false);
assert.equal(await l.innerText('#simpleTitle'),'集结倒计时');
await click(l,'.runner:has-text("MkUltra")'); assert.equal(await l.innerText('.runner[aria-pressed=true] .rname'),'MkUltra');
for(const page of [l,c]){
 assert.deepEqual(await page.locator('#timeline .gname').evaluateAll(ns=>ns.map(n=>n.dataset.id)),await page.locator('#runners .runner').evaluateAll(ns=>ns.map(n=>n.dataset.id)));
}
const heights=()=>l.locator('#runners .runner').evaluateAll(rows=>rows.map(row=>row.offsetHeight));
assert.deepEqual(await heights(),[88,62,62,62]);
await click(l,'.runner:has-text("TheKing")');
assert.equal(await l.innerText('#runners .runner[aria-pressed=true] .rname'),'TheKing');
assert.deepEqual(await heights(),[88,62,62,62]);
await click(l,'.runner:has-text("TheKing")');assert.deepEqual(await heights(),[62,62,62,62]);
await click(l,'.runner:has-text("MkUltra")');
await size(l,1440);assert.deepEqual(await heights(),[98,66,66,66]);await size(l,390);
const fakeKey='TEST_KEY_DO_NOT_SHARE';
for(const p of [c,l])await p.route('https://images.test/p.png',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4z8DwHwAFAAH/VscvDQAAAABJRU5ErkJggg==','base64')}));
const requests=[];
await c.route('https://jeabslist.com/api/v1/kingdoms/**',r=>{
 const k=r.request().url().split('/').at(-3);
 assert.equal(r.request().headers().authorization,'Bearer '+fakeKey);
 assert(r.request().url().endsWith('/leaderboards/20'));
 requests.push(k);
 const entries=Array.from({length:22},(_,i)=>({rank:i+1,name:i?'Leader '+(i+1):k==='1884'?'MkUltra':'Red Keep',player_id:i?String(300+i):k==='1884'?'111':'222'})).reverse();
 return r.fulfill({json:{kingdom_id:Number(k),board_type:20,entries}})
});
await c.route('https://jeabslist.com/api/v1/players/**',r=>{
 assert.equal(r.request().headers().authorization,'Bearer '+fakeKey);
 const id=r.request().url().split('/').pop().split('?')[0];
 return r.fulfill({status:id==='999'?404:200,json:{player_id:id,name:id==='111'?'MkUltra':'Red Keep',avatar_url:'https://images.test/p.png'}})
});
await click(c,'#quickOptions summary');await click(c,'#quickRoster button:has-text("MkUltra")');
await c.fill('#ksid','999');await click(c,'#ksfetch');await c.fill('#kskey',fakeKey);await click(c,'#ksfetch');
await c.waitForSelector('#ksmsg:has-text("not found")');assert.equal(await c.inputValue('#pname'),'MkUltra');
await c.fill('#pname','');await click(c,'#rankRefresh');await c.waitForSelector('#rankList:enabled');
assert.equal(await c.locator('#rankList option').count(),21);assert.equal(await c.inputValue('#rankKing'),'1884');
assert.equal(await c.locator('#rankList option').last().getAttribute('value'),'319');
await c.selectOption('#rankList','111');await c.waitForSelector('#ksphoto img');
assert.equal(await c.inputValue('#pname'),'MkUltra');await c.screenshot({path:'shots/lookup.png'});
await click(c,'#save');await l.waitForSelector('.rank img');
assert.equal(Object.values(data.players).find(p=>p.kingshotId==='111').avatar,'https://images.test/p.png');
assert(!JSON.stringify(data).includes(fakeKey));
await click(c,'#quickOptions summary');
assert.equal(await c.locator('.squad').count(),2);
await click(c,'#viewMode');await click(c,'button[data-tab="timeline"]');await click(c,'#viewMode');
await click(c,'#quickAdd');await c.waitForSelector('#rankList:enabled');assert.deepEqual(requests,['1884']);
await c.fill('#rankKing','1934');await c.waitForSelector('#rankList:enabled');assert.equal(requests.at(-1),'1934');await c.keyboard.press('Escape');
await click(c,'#quickOptions summary');await c.waitForSelector('#moreTeam');
async function offset(n){const f=c.locator('#side .offsetSeconds').first();await f.fill(String(n));await f.press('Enter')}
await offset(6);await tick(0);assert.equal(data.teams.B.arriveOffsetSecs,6);
await offset(5);await tick(0);await click(c,'#quickOptions summary');
await click(c,'#quickEnemy');await c.waitForSelector('#rankList:enabled');assert.equal(await c.inputValue('#rankKing'),'1920');await c.selectOption('#rankList','222');await c.waitForSelector('#ksphoto img');assert.equal(await c.inputValue('#ename'),'Red Keep');await c.fill('#emarch','0:36');await click(c,'#estart');await click(c,'#esave');await tick(0);
await l.waitForSelector('.enemyRow img');assert(!JSON.stringify(data).includes(fakeKey));assert.equal(await l.innerText('#quickEnemies .enemyTime'),'5:00');
assert.equal(await l.locator('[data-op],[data-nudge],.enemyActions').count(),0);
assert.equal(await c.locator('#quickEnemies [data-op]:visible').count(),0);
for(const page of [c,l]){
 const enemy=await page.locator('#quickEnemies').boundingBox();
 const teams=await page.locator('#runners').boundingBox();
 assert(enemy.y>=teams.y+teams.height && enemy.x===teams.x && enemy.width===teams.width);
}
async function adjustEnemy(n,selector='.enemyName'){
 await click(c,selector);await click(c,'#enemyNudges [data-op="'+n+'"]');await click(c,'#popDone')
}
await adjustEnemy(-10);await tick(0);
assert.equal(await l.innerText('#quickEnemies .enemyTime'),'4:50');
await click(c,'#simpleAction');await tick(0);
assert.deepEqual(await c.locator('#runners .rclock').allTextContents(),['0:10','0:15','0:18','0:20']);
await tick(10000);assert.equal(await l.innerText('.enemyTime'),'4:40');
assert.deepEqual(await l.locator('[data-arrival]').allTextContents(),['⚑ 5:38','⚑ 5:43']);
await click(l,'#quickEnemies .row button');assert.equal(await l.isVisible('.enemyRow'),false);
await click(l,'#quickEnemies .row button');assert.equal(await l.isVisible('.enemyRow'),true);
assert(await l.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await c.screenshot({path:'shots/countdown.png',fullPage:true});
await tick(12000);assert.equal(await l.locator('.runner').first().getAttribute('data-state'),'warn');assert(await l.evaluate(()=>window.buzz));
await tick(15000);
for(const p of [l,c])assert.equal(await p.innerText('.runner[data-state=now] .rname'),'MkUltra');
assert.equal(await l.innerText('.runner[data-state=done] .rname'),'John');
await l.screenshot({path:'shots/countdown-phone.png',fullPage:true});
await tick(22000);assert.equal(await c.locator('[data-step=fill]').count(),4);
const mkId=Object.keys(data.players).find(k=>data.players[k].name==='MkUltra');
const nudge=async(n,view='#runners')=>{
 await click(c,view+' [data-id="'+mkId+'"]');await click(c,'#modal [data-nudge="'+n+'"]');await click(c,'#popDone')
};
assert.equal(await c.locator('#runners [data-nudge]').count(),0);
await click(c,'#runners [data-id="'+mkId+'"]');
assert(await c.isEnabled('#capture'));
await c.locator('#modal').screenshot({path:'shots/rally-popup.png'});await click(c,'#popDone');
assert.equal(await l.locator('.personalAdjust').count(),0);
await nudge(10);await nudge(-1);await tick(22000);
assert.deepEqual(await c.locator('#runners .rclock').allTextContents(),['4:48','5:02','4:56','4:58']);
assert.deepEqual(await l.locator('[data-arrival]').allTextContents(),['⚑ 5:26 – 5:35','⚑ 5:31']);
assert.equal(await l.innerText('.enemyTime'),'4:28');
for(const p of [c,l]){
 const dims=await p.evaluate(()=>['#runners .runner[aria-pressed=false]','.enemyRow'].map(selector=>{
  const row=document.querySelector(selector),timer=row.querySelector('.rclock').getBoundingClientRect();
  return [row.offsetWidth,row.offsetHeight,timer.right,row.querySelector('.runTrack').offsetHeight]
 }));
 assert.deepEqual(dims[0],dims[1]);
 if(p===l)assert.deepEqual(await heights(),[88,62,62,62]);
}
assert.equal(await l.locator('[data-op],[data-nudge]').count(),0);
await c.screenshot({path:'shots/player-timing.png',fullPage:true});
await nudge(-10);await nudge(1);
await click(c,'#viewMode');await click(c,'button[data-tab="timeline"]');
await nudge(1,'#timeline');await tick(22000);
assert.equal(await l.innerText('.runner:first-of-type .rclock'),'4:54');
await nudge(-1,'#timeline');
await tick(22000);await tick(22000);
await click(c,'#viewMode');
assert.deepEqual(await l.locator('[data-arrival]').allTextContents(),['⚑ 5:26','⚑ 5:31']);
await tick(165000);
assert.equal(await l.locator('.runTrack').first().getAttribute('aria-valuenow'),'50');
assert.equal(await l.innerText('.runStatus'),'集结中');
await tick(317000);
assert.equal(await c.isVisible('#runners [data-adjust="A"]'),false);
assert.equal(await c.locator("[data-adjust]").count(),0);assert.equal(await l.innerText('.enemyTime'),'0:09');
assert.deepEqual(await c.locator('#runners .rclock').allTextContents(),['0:31','0:31','0:01','0:03']);
assert.equal(await c.locator('[data-step=march]').count(),2);
await c.screenshot({path:'shots/progress.png',fullPage:true});
await tick(348000);assert.equal(await l.locator('[data-step=arrived]').count(),3);
await tick(351000);
assert.equal(await c.locator('[data-clear]').count(),3);
assert.equal(await l.locator('[data-clear]').count(),0);
await click(c,'#runners [data-id="'+mkId+'"]');assert(await c.isEnabled('#capture'));await click(c,'#capture');await tick(351000);
const clocks=()=>c.locator('#runners .rclock').allTextContents();
const phases=()=>c.locator('#runners .runStatus').allTextContents();
assert.deepEqual(await clocks(),['0:35','0:02','0:27','0:02']);
assert.deepEqual(await phases(),['Returning','In Castle','Returning','Marching']);
assert.equal(await c.locator('[data-clear]').count(),0);
assert.equal(Object.values(data.sequence.events).filter(v=>v.clearedAt).length,1);
assert.equal(await l.innerText('.runner[aria-pressed=true] .runStatus'),'驻守城堡');
await c.screenshot({path:'shots/team-a-hold.png',fullPage:true});
await tick(353000);
assert.deepEqual(await phases(),['Returning','Returning','Returning','In Castle']);
assert.deepEqual(await clocks(),['0:33','0:33','0:25','♜']);
assert.equal(await l.innerText('[data-squad=B] .runStatus'),'驻守城堡');
await tick(360000);
assert.deepEqual(await clocks(),['0:26','0:26','0:18','♜']);
await c.screenshot({path:'shots/team-b-hold.png',fullPage:true});
await tick(386000);
assert.deepEqual(await phases(),['Home','Home','Home','In Castle']);
await click(c,'#simpleAction');await tick(0);
await click(c,'.enemyName');if(await c.isVisible('#popEdit'))await click(c,'#popEdit');await click(c,'#eremove');await click(c,'#eremove');await l.waitForSelector('.enemyRow',{state:'detached'});
await click(c,'#viewMode');await click(c,'button[data-tab="castle"]');await click(l,'#viewMode');await c.waitForSelector('#field');
await l.evaluate(()=>window.buzz=false);
const lineup=[['John',38,'A','8,3'],['MkUltra',33,'A','7,3'],['Brian',30,'A','6,3'],['TheKing',33,'B','10,6']];
assert.equal(data.teams.B.arriveOffsetSecs,5);
assert.equal(Object.keys(data.players).length,4);
for(const [name,seconds,team,tile] of lineup){
 const player=Object.values(data.players).find(p=>p.name===name);
 assert.deepEqual([player.marchMs,player.team,player.tile],[seconds*1000,team,tile]);
}
async function checkTiles(labels){
 for(const p of [c,l])for(const [i,[,,,tile]] of lineup.entries())
  {
   assert.equal(await p.locator('.glabel').filter({hasText:lineup[i][0]}).locator('.gtime').textContent(),labels[i]);
   assert.equal(await p.locator('[data-tile="'+tile+'"] span').textContent(),labels[i]);
   assert.equal(await p.locator('.pin[data-name="'+lineup[i][0]+'"]').locator('span').innerText(),labels[i])
  }
}
await c.waitForSelector('.pin');
const allyPlan=await c.evaluate(()=>seq.entries);
await click(c,'#addEnemy');await c.fill('#ename','Red Keep');await c.fill('#emarch','0:36');
assert.equal(await c.locator('#etile option[value="8,3"]').count(),0);
await c.selectOption('#etile','4,11');await click(c,'#esave');await l.waitForSelector('.hostile');
assert.deepEqual(await c.evaluate(()=>seq.entries),allyPlan);
assert.equal(await l.locator('#addEnemy,.enemyActions').count(),0);
await click(c,'[data-op=start]');await tick(0);
await click(c,'#addEnemy');await c.fill('#ename','Other enemy');await c.fill('#emarch','0:29');
await c.selectOption('#etile','2,8');await click(c,'#estart');await click(c,'#esave');await tick(0);
assert.equal(await l.locator('.enemyRow').count(),2);
await adjustEnemy(10,'.enemyRow:has-text("Other enemy") .enemyName');await tick(0);
assert.equal(await l.innerText('.enemyRow:has-text("Other enemy") .enemyTime'),'5:10');
await click(c,'.enemyRow:has-text("Other enemy") .enemyName');if(await c.isVisible('#popEdit'))await click(c,'#popEdit');await click(c,'#eremove');await click(c,'#eremove');
await l.waitForSelector('.enemyRow:has-text("Other enemy")',{state:'detached'});
assert.equal(await l.innerText('.enemyTime'),'5:00');
await tick(42000);await adjustEnemy(-10);await tick(42000);
assert.equal(await l.innerText('.enemyTime'),'4:08');
await adjustEnemy(1);await tick(42000);assert.equal(await l.innerText('.enemyTime'),'4:09');
assert.equal(await l.innerText('.enemyStatus small'),'Hit in 4:45');
assert.equal(await l.innerText('.pin.hostile span'),'4:09');
await c.evaluate(()=>scrollTo(0,0));await c.screenshot({path:'shots/enemy.png',fullPage:true});
await size(c,390);await c.waitForTimeout(250);
assert(await c.evaluate(()=>document.documentElement.scrollWidth<=390));
await c.locator('#enemyPanel').screenshot({path:'shots/enemy-phone.png'});
await click(c,'.enemyName');await click(c,'#popEdit');await c.fill('#eremain','0:15');await click(c,'#esave');await tick(42000);
assert.equal(await l.innerText('.enemyTime'),'0:15');
await size(c,1440);await click(c,'#go');await tick(45000);
const key=data.sequence.key;
await adjustEnemy(-1);await tick(45000);assert.equal(await l.innerText('.enemyTime'),'0:11');
assert.equal(data.sequence.key,key);
await tick(56000);assert.equal(await l.innerText('.enemyStatus b'),'Marching');
assert.equal(await l.innerText('.enemyTime'),'0:36');
await click(c,'#abort');await tick(64000);
assert.equal(await l.innerText('.enemyTime'),'0:28');
await tick(92000);assert.equal(await l.innerText('.enemyStatus b'),'Est. arrival');
await click(c,'[data-op=reset]');await tick(93000);
await click(c,'#gridBtn');await click(c,'[data-tile="4,11"]');
await click(c,'#eremove');await click(c,'#eremove');await l.waitForSelector('.enemyRow',{state:'detached'});
await click(c,'[data-tile="3,8"]');await click(c,'#enemyHere');await c.fill('#ename','Second');await c.fill('#emarch','0:22');await click(c,'#estart');await click(c,'#esave');await tick(94000);
assert.equal(await l.innerText('.enemyTime'),'4:59');
await click(c,'.enemyName');if(await c.isVisible('#popEdit'))await click(c,'#popEdit');await click(c,'#eremove');await click(c,'#eremove');await l.waitForSelector('.enemyRow',{state:'detached'});
await click(c,'#sceneBtn');await tick(0);
console.log('Enemy tracking, timing corrections, arrival, grid and friendly isolation passed');

assert.equal(await c.locator('#timeline .person').count(),4);
assert.equal(await c.locator('#side .person').count(),0);
await c.locator('#timeline').screenshot({path:'shots/combined.png'});
await c.evaluate(()=>window.scrollTo(0,0));
await c.screenshot({path:'shots/terrain.png',fullPage:true});
await l.locator('#terrain').screenshot({path:'shots/terrain-phone.png'});
assert.equal(await c.innerText('.pin[data-name="John"] .launchOrder'),'1');
assert.equal(await c.innerText('.pin[data-name="TheKing"] .launchOrder'),'4');
for(const p of [c,l]){
 const marker=p.locator('.pin[data-name="MkUltra"] .launchOrder');
 await marker.locator('img').waitFor({state:'visible'});
 assert.equal(await marker.locator('img').getAttribute('src'),'https://images.test/p.png');
 assert.equal(await marker.evaluate(el=>el.offsetWidth),p===l?30:38);
 assert(await p.isVisible('#cityKey .cityOrder'));
 assert.equal(await p.locator('.pin b').count(),0);
 assert.deepEqual(await p.locator('#cityKey b').allTextContents(),lineup.map(r=>r[0]));
 assert.equal(await p.locator('.pin:visible').count(),4);
}
await c.locator('#cityKey button').first().hover();await c.waitForSelector('.pin[data-name="John"].lit');
await c.mouse.move(8,8);
await click(l,'#closer');await click(l,'#closer');await l.waitForTimeout(250);
assert.equal(await l.locator('.pin:visible').count(),4);await click(l,'#centerMap');
await click(c,'#ghosts');await click(c,'#ghosts');
await click(c,'#newMark');await c.locator('#routes').click({position:{x:440,y:154}});
await c.fill('#markText','Defense · 60/20/20');await click(c,'#markSave');
await l.waitForSelector('.mapNote');await click(l,'.mapNote');assert.equal(await l.locator('#markSave').count(),0);
await l.keyboard.press('Escape');
const previousSequence=structuredClone(data.sequence);await click(c,'#preview');await click(c,'#pauseSim');
await c.locator('#seek').evaluate(el=>{el.value=32000;el.dispatchEvent(new Event('input'))});
await c.waitForTimeout(200);assert.equal(await c.innerText('#simTime'),'T+0:32');assert.deepEqual(data.sequence,previousSequence);
await c.locator('#terrain').screenshot({path:'shots/preview.png'});
await click(c,'#preview');
const field=await c.locator('#field').boundingBox();
async function dragField(start,x,y){
 await c.mouse.move(start.x+start.width/2,start.y+start.height/2);
 await c.mouse.down();await c.mouse.move(field.x+field.width*x,field.y+field.height*y,{steps:6});await c.mouse.up();await c.waitForTimeout(180)
}
const oldX=Object.values(data.markers)[0].x;
await dragField(await c.locator('.mapNote').boundingBox(),.74,.65);
assert.notEqual(oldX,Object.values(data.markers)[0].x);
await click(c,'.mapNote');await c.fill('#markText','New orders');await click(c,'#markSave');
await l.waitForFunction(()=>document.querySelector('.mapNote')?.textContent.includes('New orders'));
await click(c,'.mapNote');await click(c,'#markDelete');await l.waitForSelector('.mapNote',{state:'detached'});
console.log('Marker sync, edits, dragging, deletion, launch order and zoom passed');
const north=()=>c.locator('#north').evaluate(el=>el.style.transform);
const before=await north();await dragField({...field,width:160,height:140},.5,.16);assert.notEqual(await north(),before);
await click(c,'#closer');await click(c,'#centerMap');await c.waitForTimeout(200);assert.equal(await north(),before);
const brian=c.locator('.pin[data-name="Brian"]');
const pinId=await brian.getAttribute('data-id');
await dragField(await brian.boundingBox(),.75,.74);assert.notEqual(data.players[pinId].tile,'6,3');
assert.equal(data.players[pinId].marchMs,30000);
const a=.74,dx=-7,dz=-1;
await dragField(await brian.boundingBox(),.5+(dx*Math.cos(a)-dz*Math.sin(a))/29,.53+(dz*Math.cos(a)+dx*Math.sin(a))*Math.sin(.8)/29);
assert.equal(data.players[pinId].tile,'6,3');
await click(l,'.pin');await l.waitForSelector('#detailStage',{state:'attached'});assert.equal(await l.locator('#save').count(),0);await l.keyboard.press('Escape');
console.log('Terrain, preview, rotation, drag and read-only checks passed');
await click(c,'#go');await tick(0);await checkTiles(['0:10','0:15','0:18','0:20']);
await l.locator('#terrain').screenshot({path:'shots/phone-count.png'});await c.screenshot({path:'shots/launch.png',fullPage:true});
await click(l,'button[data-tab="timeline"]');
const timer=l.locator('.gtime').first(),name=l.locator('.gname').first();
assert.deepEqual(await l.locator('#timeline .gline').evaluateAll(ns=>ns.map(n=>n.offsetHeight)),[62,62,62,62]);
const left=await timer.boundingBox();assert(left.x>=(await name.boundingBox()).x+(await name.boundingBox()).width-1);
await l.locator('.scroller').evaluate(el=>el.scrollLeft=165);
await l.waitForTimeout(100);assert.equal((await timer.boundingBox()).x,left.x);
await l.locator('.scroller').evaluate(el=>el.scrollLeft=0);
await l.locator('#timeline').screenshot({path:'shots/timer-phone.png'});
await click(l,'button[data-tab="castle"]');
await tick(10000);await checkTiles(['GO!','0:05','0:08','0:10']);
await c.locator('#timeline').screenshot({path:'shots/timer-go.png'});
await tick(15000);await checkTiles(['4:55','GO!','0:03','0:05']);
await tick(18000);await checkTiles(['4:52','4:57','GO!','0:02']);
await tick(20000);await checkTiles(['4:50','4:55','4:58','GO!']);
await click(c,'#abort');await tick(0);
await click(c,'#gridBtn');await click(l,'#gridBtn');
for(const [,,,tile] of lineup){
 await click(c,'[data-tile="'+tile+'"]');await click(c,'#remove');await click(c,'#remove');
 await c.locator('#modal').waitFor({state:'hidden'})
}
for(let i=6;i<=12;i++){await offset(i);await l.waitForFunction(n=>room.teams.B.arriveOffsetSecs===n,i)}
console.log('Default roster and four launch countdowns passed');
async function add(name,t,team,tile){
 await click(c,tile?'[data-tile="'+tile+'"]':'#add');await c.fill('#pname',name);await c.fill('#march',t);await c.selectOption('#pteam',team);await click(c,'#save');await c.locator('#modal').waitFor({state:'hidden'})
}
await size(c,390);await click(c,'button[data-tab="timeline"]');
await add('Izzy','0:35','A');
await c.waitForSelector('#timeline .person');
const temp='#timeline .person';
assert.match(await c.innerText(temp),/Unplaced/);
await click(c,temp);await c.selectOption('#prole','backup');await click(c,'#save');
await c.waitForSelector('#modal',{state:'hidden'});
assert.match(await c.innerText(temp),/Backup/);
await click(c,temp);await c.selectOption('#prole','leader');await click(c,'#save');
await c.waitForSelector('#modal',{state:'hidden'});
await size(c,1440);await click(c,'button[data-tab="castle"]');
await c.locator(temp).dragTo(c.locator('[data-tile="11,6"]'));
await l.waitForSelector('[data-tile="11,6"].taken');
await click(c,temp);await click(c,'#remove');await click(c,'#remove');
await c.waitForSelector('#modal',{state:'hidden'});
assert.equal(await c.locator(temp).count(),0);
console.log('Combined timeline mobile add, backup, edit, desktop placement and removal passed');
for(let a of [['MkULTRA','0:28','A','2,5'],['Raven','0:32','A','4,2'],['Atlas','0:30','A','11,3'],['Nova','0:35','A','9,11'],['Orion','0:40','B','6,12']])await add(...a);
let ps=Object.keys(data.players),id=name=>ps.find(i=>data.players[i].name===name);
await l.selectOption('#identity',id('Raven'));
assert.equal(await c.locator('.tile').count(),160);assert.equal(await c.locator('.turret').count(),4);assert.equal(await l.locator('#add').count(),0);
let entries=()=>l.evaluate(()=>seq.entries);
let orig=await entries();
await c.locator('.person[data-id="'+id('Atlas')+'"]').dragTo(c.locator('[data-tile="11,6"]'));
await l.waitForSelector('[data-tile="11,6"].taken');assert.deepEqual(await entries(),orig);
let nova='.person[data-id="'+id('Nova')+'"]';
async function update(t){await click(c,nova);await c.fill('#march',t);await click(c,'#save');await c.locator('#modal').waitFor({state:'hidden'})}
await update('0:21');assert.equal((await entries())[0].id,id('Raven'));await update('0:35');
console.log('sync and placement ok');
async function tick(delta){
 await Promise.all(pages.map(p=>p.evaluate(t=>window.fake=t,shared+delta)));
 await c.waitForTimeout(220)
}
async function size(p,width){await p.setViewportSize({width,height:width===390?844:980})}
async function screens(mode){
 for(const [width,label] of [[1440,'desktop'],[390,'mobile']]){
 await size(c,width);
 for(const tab of ['castle','timeline','list']){
 await c.evaluate(()=>window.scrollTo(0,0));await c.waitForTimeout(80);
 await click(c,'button[data-tab="'+tab+'"]');await c.evaluate(()=>window.scrollTo(0,0));
 await c.waitForTimeout(110);
 const dims=await c.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.getElementById('board').offsetWidth]);
 console.log(mode,label,tab,dims);assert(dims[0]<=width);
 if(tab==='castle'&&width>960){
   const map=await c.locator('#terrain').boundingBox(),timeline=await c.locator('#timeline').boundingBox();
   assert(timeline.x>=map.x+map.width && Math.abs(map.y-timeline.y)<2);
   assert(await c.locator('.scroller').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 }
 if(tab==='castle'&&width===390)assert(dims[2]>310&&dims[2]<=390);
 await c.screenshot({path:'shots/'+label+'-'+mode+'-'+tab+'.png',fullPage:true})
 }}
 await c.evaluate(()=>window.scrollTo(0,0));await c.waitForTimeout(80);
 await size(c,1440);await click(c,'button[data-tab="castle"]')
}
await offset(13);await l.waitForFunction(()=>room.teams.B.arriveOffsetSecs===13);
await offset(12);await l.waitForFunction(()=>room.teams.B.arriveOffsetSecs===12);
await screens('planning');
await click(c,'#go');await tick(40000);assert(await l.locator('#mine').innerText().then(x=>x.includes('RALLYING')));
await screens('live');await click(c,'#abort');await click(c,'#skip');await tick(50000);await click(c,'#go');
await c.waitForFunction(()=>live&&seq.startedAt===window.fake);
const s=data.sequence;assert.equal(s.startedAt,shared+50000);assert.equal(s.baseLaunchAt,s.startedAt+10000);assert.equal(s.fill,0);
for(let [name,sec] of Object.entries({MkULTRA:7,Raven:3,Atlas:5,Nova:0,Orion:7})){
 const e=s.entries.find(x=>x.id===id(name));assert.equal(e.launchAt-s.baseLaunchAt,sec*1000);assert.equal(e.launchAt+e.marchMs-s.baseLaunchAt,(e.team==='A'?35:47)*1000)
}
await tick(60000);assert(await l.evaluate(()=>window.buzz));await tick(66000);console.log('leader',await l.innerText('#mine'));await l.screenshot({path:'shots/leader.png',fullPage:true});
await tick(96000);await click(c,'[data-clear="'+id('Raven')+'"]');await tick(97000);assert((await l.innerText('#mine')).includes('IN CASTLE'));
await tick(108000);assert((await l.innerText('#mine')).includes('RETURNING'));assert((await l.textContent('#holder')).includes('Team B'));
await tick(142000);await click(c,'#counter');await tick(188000);assert(data.sequence.isCounter);await click(c,'[data-clear="'+id('Nova')+'"]');await tick(189000);
assert.equal(data.sequence.events[id('Orion')].stage,'back');assert((await l.innerText('#holder')).includes('Team A'));await click(c,'#abort');await tick(190000);
assert(data.sequence.abortAt);assert.equal(await l.innerText('#phase'),'Planning');
await click(c,'#import');await c.fill('#oldcode','OLD');await click(c,'#read');await c.waitForSelector('#go:disabled');assert((await l.innerText('#notice')).includes('Imported'));
await click(c,'#moreTeam');await click(c,'#moreTeam');assert.equal(Object.keys(data.teams).length,4);
await click(c,'#clear');await click(c,'#clearYes');await l.waitForSelector('.taken',{state:'detached'});
const demo=await browser.newPage({viewport:{width:390,height:844}});
demo.on('pageerror',err=>errors.push(err));
await demo.goto(require('url').pathToFileURL(require('path').resolve('v2/index.html')).href);
await click(demo,'#viewMode');await click(demo,'#practice');await click(demo,'#go');await demo.waitForSelector('#abort');
const oldPage=await browser.newPage();
oldPage.on('pageerror',err=>errors.push(err));
await oldPage.route('**/*',r=>{
 const u=r.request().url();
 if(u.startsWith('https://old.test/'))return r.fulfill({body:fs.readFileSync('index.html','utf8'),contentType:'text/html'});
 if(u.includes('firebase-app-compat'))return r.fulfill({contentType:'text/javascript',body:`window.paths=[];window.firebase={initializeApp:()=>({database:()=>({ref:k=>{paths.push(k);return {on:(t,cb)=>cb({val:()=>({leaders:[{id:'a',name:'Test',marchMs:30000,team:'A'}]})}),set:async()=>{}}}})})}`});
 return r.fulfill({contentType:'text/javascript',body:''})
});
await oldPage.goto('https://old.test/?room=TEST');
await oldPage.evaluate(()=>{selectRole('viewer');joinRoom()});
await oldPage.waitForFunction(()=>window.paths?.includes('v2rooms/TEST'),null,{timeout:4000});
assert(await oldPage.evaluate(()=>paths.every(k=>k.startsWith('v2rooms/TEST'))));
console.log('Sample and original v2rooms path passed');
assert.equal(errors.length,0);console.log('Two contexts passed')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>browser?.close())
