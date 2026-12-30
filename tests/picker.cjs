const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-proxy-server']});
try{
 const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(4500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const url=process.env.TEST_URL;
 await p.goto(url);
 await p.click('#tryQuick');
 let mode='slow',release;
 const gate=new Promise(resolve=>release=resolve);
 await p.route(url,async r=>{
  const q=r.request().postDataJSON();
  if(q.id)return r.fulfill({json:{player_id:q.id,name:'Selected'}});
  if(mode==='slow')await gate;
  if(mode==='error')return r.fulfill({status:504,json:{}});
  if(mode==='key')return r.fulfill({status:401,json:{}});
  return r.fulfill({json:{kingdom_id:q.kingdom,board_type:20,entries:Array.from({length:20},(_,i)=>({rank:i+1,player_id:100+i,name:'Leader '+(i+1)}))}})
 });
 await p.click('#quickOptions summary');await p.click('#quickRoster button:has-text("John")');
 await p.click('#rankOpen');await p.waitForSelector('#rankPanel small');release();
 await p.waitForSelector('#rankPanel button');assert.equal(await p.locator('#rankPanel button').count(),20);
 await p.locator('#rankPanel button').nth(4).click();
 assert.equal(await p.inputValue('#ksid'),'104');await p.waitForSelector('#ksmsg:has-text("Selected")');
 mode='error';await p.click('#rankRefresh');await p.waitForSelector('#rankInfo:has-text("Showing saved")');
 assert.equal(await p.locator('#rankList:visible option').count(),21);
 mode='key';await p.fill('#rankKing','1934');await p.waitForSelector('#rankOpen:has-text("Enter API key")');
 await p.click('#rankOpen');assert(await p.locator('#kskey').evaluate(el=>document.activeElement===el));
 mode='error';await p.fill('#kskey','fake-key-for-tests');await p.click('#rankRefresh');await p.waitForSelector('#rankOpen:has-text("Retry")');
 mode='ok';await p.click('#rankOpen');await p.waitForSelector('#rankPanel button');
 assert.match(await p.innerText('#rankInfo'),/K1934/);assert.deepEqual(errors,[]);
 console.log('Edit, pending click, choice, profile, cached refresh, key and retry passed')
}finally{await b.close()}
})()
