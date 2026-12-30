const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(4000);
 await p.goto(process.env.TEST_URL||require('url').pathToFileURL(require('path').resolve('v2/index.html')).href);
 await p.click('#tryQuick');
 const results=await p.evaluate(()=>['♛ＭＫ_𝕌ltra⚡ １８８４','  José • 李龍  ','🛡️한글!','ไทย★หนึ่ง','🌟🔥','عَلِيّ'].map(v=>cleanUsername(v)));
 assert.deepEqual(results,['MKUltra 1884','José 李龍','한글','ไทยหนึ่ง','','عَلِيّ']);
 await p.evaluate(()=>{
  const old=structuredClone(room);Object.values(old.players).find(v=>v.name==='John').name='♛Jo_hn⚔️';
  receive(old);
  localStorage.setItem('rally.mystic.20.1884',JSON.stringify({time:Date.now(),rows:[{rank:1,name:'★Jø_sé★',id:'123'}]}))
 });
 await p.click('#quickOptions summary');await p.click('#quickRoster button:has-text("John")');
 assert.equal(await p.inputValue('#pname'),'John');
 await p.selectOption('#rankList','123');assert.equal(await p.inputValue('#pname'),'Jøsé');
 await p.route('https://jeabslist.com/api/v1/players/**',r=>r.fulfill({json:{name:'🤴King_李!42',player_id:'123'}}));
 await p.click('#ksaccess summary');await p.fill('#kskey','test-key-only');await p.click('#ksfetch');
 await p.waitForSelector('#ksmsg:has-text("King李42")');assert.equal(await p.inputValue('#pname'),'King李42');
 await p.fill('#notes','Hold! +5');await p.click('#save');await p.waitForSelector('.runner:has-text("King李42")');
 assert.equal(await p.evaluate(()=>Object.values(room.players).find(v=>v.kingshotId==='123').notes),'Hold! +5');
 await p.click('#quickOptions summary');await p.click('#quickEnemy');await p.fill('#ename','♕Red_King♕');await p.fill('#emarch','0:31');await p.click('#esave');
 await p.waitForSelector('.enemyRow:has-text("RedKing")');
 await p.click('#viewMode');await p.waitForSelector('.pin[data-name="King李42"]');await p.waitForSelector('.glabel:has-text("King李42")');
 console.log('Names across room, cache, lookup, enemy, timeline and castle passed')
 }finally{await browser.close()}
})()
