require('fs').mkdirSync('shots',{recursive:true});
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 const p=await b.newPage({viewport:{width:390,height:844},locale:'en-US'});p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.time=2000000000000;Date.now=()=>window.time});
 await p.goto(process.env.TEST_URL||require('url').pathToFileURL(require('path').resolve('v2/index.html')).href);
 const at=async s=>{await p.evaluate(s=>window.time=2000000000000+s*1000,s);await p.waitForTimeout(210)};
 const card=p.locator('.refill:visible');
 async function holder(n){await p.locator('#runners .runner').filter({hasText:n}).click();await p.click('#capture');await at(0)}
 async function enemy(n,m){
  await p.click('#quickEnemy');await p.fill('#ename',n);await p.fill('#emarch',m);await p.check('#estart');await p.click('#esave');await at(0)
 }
 await p.click('#tryQuick');await enemy('Second','0:30');await holder('John');
 assert.equal(await card.count(),0);
 await enemy('First','0:25');
 assert.equal(await card.locator('strong').innerText(),'4:48');
 assert.match(await card.innerText(),/First.*Second/);
 await holder('John');assert.equal(await card.count(),0);
 await holder('TheKing');assert.equal(await card.locator('strong').innerText(),'4:53');
 await holder('TheKing');await holder('John');
 await p.click('#viewMode');await at(0);
 assert.match(await card.innerText(),/John/);assert.equal(await card.locator('strong').innerText(),'4:48');
 await p.click('#viewMode');await p.click('#simpleAction');await at(0);
 const first=p.locator('.enemyRow').filter({hasText:'First'});
 await first.locator('.enemyName').click();await p.click('[data-op="1"]');await p.click('#popDone');await at(0);
 assert.equal(await card.locator('strong').innerText(),'4:49');
 await at(286);assert.equal(await card.getAttribute('data-state'),'soon');
 await p.locator('#runners').screenshot({path:'shots/refill.png'});
 await at(289);assert.equal(await card.locator('b').innerText(),'SEND REFILL NOW');
 await at(290);assert.equal(await card.getAttribute('data-state'),'late');
 await at(326);assert.equal(await card.count(),0);
 const checks=await p.evaluate(()=>{
  const calc=(times,until=Infinity,t=0)=>refillWindow(times.map(at=>({at})),33000,until,t);
  return [calc([45000,46000]).state,calc([45000,52000],46000).state,calc([45000,46000,52000]).left,calc([45000,50000],Infinity,13000).state,calc([45000,47000],Infinity,14000).state]
 });
 assert.deepEqual(checks,['blocked','blocked',14000,'now','late']);assert.deepEqual(errors,[]);
 console.log('Pre-GO and live refill, switching holders, full view, enemy edits, launch cue, tight gaps and handoff passed')
 }finally{await b.close()}
})()
