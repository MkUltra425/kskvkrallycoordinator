const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(5000);
 await p.addInitScript(()=>{window.timer=2000000000000;Date.now=()=>window.timer});
 await p.goto(require('url').pathToFileURL(require('path').resolve('v2/index.html')).href);
 const click=s=>p.locator(s).first().click();
 await click('#tryQuick');await click('#quickOptions summary');await click('#moreTeam');
 await click('#quickAdd');await p.fill('#pname','Test C');await p.fill('#march','0:38');await p.selectOption('#pteam','C');await click('#save');
 const sizes=()=>p.locator('.runner').evaluateAll(rows=>rows.map(row=>[row.offsetWidth,row.offsetHeight,row.querySelector('.rclock').getBoundingClientRect().right]));
 const base=await sizes();
 assert.equal(await p.locator('.adjustTeam').count(),0);
 await click('#simpleAction');
 const advance=async n=>{await p.evaluate(n=>window.timer+=n,n);await p.waitForTimeout(300)};
 for(const ms of [7000,3000,1000,29000]){await advance(ms);assert.deepEqual(await sizes(),base)}
 const barColor=async team=>{
  const colors=await p.locator('[data-squad="'+team+'"] .runner').first().evaluate(row=>[
   getComputedStyle(row.querySelector('.runTrack i')).backgroundColor,
   getComputedStyle(row.querySelector('.rclock')).color,
   getComputedStyle(row.querySelector('.runStatus')).color]);
  assert.equal(new Set(colors).size,1);
  return colors[0]
 };
 assert.equal(await barColor('A'),'rgb(240, 82, 82)');
 for(const width of [320,390,480,768,1440]){
  await p.setViewportSize({width,height:844});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&Array.from(document.querySelectorAll('#runners .personalAdjust')).every(bar=>{
   const a=bar.getBoundingClientRect(),b=bar.nextElementSibling.getBoundingClientRect();
   return a.right<=b.left&&a.top<b.bottom&&b.top<a.bottom
  })));
 }
 await p.setViewportSize({width:390,height:844});
 await p.screenshot({path:'shots/compact-phone.png',fullPage:true});
 const c='#runners [data-squad=C] .personalAdjust';
 await click(c+' [data-nudge="1"]');
 assert.equal(await p.innerText('[data-squad=C] .rclock'),'4:55');
 assert.equal(await p.innerText('[data-squad=B] .rclock'),'4:40');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await advance(292000);await click(c+' [data-nudge="-10"]');
 await p.waitForSelector(c,{state:'hidden'});assert.deepEqual(await sizes(),base);
 assert.equal(await p.innerText('[data-squad=C] .rclock'),'0:38');
 assert.equal(await barColor('C'),'rgb(88, 218, 207)');
 await click('#simpleAction');await click('#simpleAction');await advance(40000);
 assert.equal(await p.innerText('[data-squad=C] .rclock'),'4:54');
 const nudge=(team,n)=>click('[data-squad="'+team+'"] [data-nudge="'+n+'"]');
 await nudge('C',10);assert.equal(await p.locator('.runner[aria-pressed=true]').count(),0);await nudge('B',-1);
 assert.equal(await p.innerText('[data-squad=C] .rclock'),'5:04');
 assert.equal(await p.innerText('[data-squad=B] .rclock'),'4:39');
 await advance(277000);
 await nudge('B',-10);
 assert.equal(await p.innerText('[data-squad=B] .rclock'),'0:33');
 assert.equal(await p.locator('[data-squad=B] .personalAdjust').isVisible(),false);
 assert.equal(await p.locator('[data-squad=A] .personalAdjust:visible').count(),1);
 await nudge('C',1);
 assert.equal(await p.innerText('[data-squad=C] .rclock'),'0:28');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('C mobile correction, first march clamp, isolation and new sequence passed')
}finally{await browser.close()}
})()
