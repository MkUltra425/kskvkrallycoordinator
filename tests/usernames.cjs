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
 const tags=await p.evaluate(()=>['MkUltra KOR','John[WFP]','Brian_mkp','TheKing-IRG','小王【KNG】','⭐Anna ᴷᴼᴿ⭐','Name XYZ','José (Abc)','TheKingKNG','Max WHL 1RG','WFP John','Scout','MYSELF','KOR','Player 123','王者 MKP'].map(v=>cleanUsername(v)));
 assert.deepEqual(tags,['MkUltra','John','Brian','TheKing','小王','Anna','Name','José','TheKing','Max','WFP John','Scout','MYSELF','KOR','Player 123','王者']);
 await p.evaluate(()=>{
  const old=structuredClone(room);Object.values(old.players).find(v=>v.name==='John').name='♛Jo_hn⚔️[WFP]';
  receive(old);
  localStorage.setItem('rally.mystic.20.1884',JSON.stringify({time:Date.now(),rows:[{rank:1,name:'★Jø_sé★ KOR',id:'123'}]}))
 });
 await p.click('#quickOptions summary');await p.click('#quickRoster button:has-text("John")');
 assert.equal(await p.inputValue('#pname'),'John');
 await p.selectOption('#rankList','123');assert.equal(await p.inputValue('#pname'),'Jøsé');
 await p.route('https://jeabslist.com/api/v1/players/**',r=>r.fulfill({json:{name:'🤴King_李!42-MKP',player_id:'123'}}));
 await p.click('#ksaccess summary');await p.fill('#kskey','test-key-only');await p.click('#ksfetch');
 await p.waitForSelector('#ksmsg:has-text("King李42")');assert.equal(await p.inputValue('#pname'),'King李42');
 await p.fill('#notes','Hold! +5');await p.click('#save');await p.waitForSelector('.runner:has-text("King李42")');
 assert.equal(await p.evaluate(()=>Object.values(room.players).find(v=>v.kingshotId==='123').notes),'Hold! +5');
 await p.click('#quickOptions summary');await p.click('#quickEnemy');await p.fill('#ename','♕Red_King♕【IRG】');await p.fill('#emarch','0:31');await p.click('#esave');
 await p.waitForSelector('.enemyRow:has-text("RedKing")');assert.equal(await p.innerText('.enemyRow .rname'),'RedKing');
 await p.click('#viewMode');await p.waitForSelector('.pin[data-name="King李42"]');await p.waitForSelector('.glabel:has-text("King李42")');
 console.log('Names across room, cache, lookup, enemy, timeline and castle passed')
 }finally{await browser.close()}
})()
