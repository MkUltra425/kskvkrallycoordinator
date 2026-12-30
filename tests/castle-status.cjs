const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-proxy-server']});
try{
 const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(3500);p.on('pageerror',err=>console.log(err.message));
 await p.addInitScript(()=>{window.timer=2000000000000;Date.now=()=>window.timer});
 await p.goto(process.env.TEST_URL||require('url').pathToFileURL(require('path').resolve('v2/index.html')).href);
 const at=async n=>{await p.evaluate(n=>window.timer=2000000000000+n*1000,n);await p.waitForTimeout(200)};
 const row=n=>p.locator('.runner').filter({hasText:n});
 async function castle(n,leave=false){
  await row(n).click();await p.waitForSelector('#capture');
  assert.equal(await p.innerText('#capture'),leave?'Leave Castle':'♜ In Castle');
  await p.click('#capture');await p.waitForSelector('#modal',{state:'hidden'});
  if(!leave)assert.equal(await row(n).locator('.runStatus').innerText(),'In Castle')
 }
 await p.click('#tryQuick');await castle('John');await castle('John',true);
 await p.click('#quickEnemy');await p.fill('#ename','Opponent');await p.fill('#emarch','0:30');await p.click('#esave');
 await castle('Opponent');await castle('Opponent',true);
 await castle('John');await p.click('#simpleAction');await at(5);
 assert.equal(await row('John').locator('.runStatus').innerText(),'In Castle');
 await at(50);await castle('Brian');assert.equal(await row('John').locator('.runStatus').innerText(),'Returning');
 await at(100);await castle('TheKing');await castle('TheKing',true);await at(200);await castle('TheKing');
 await at(321);await castle('John');await at(399);await castle('Brian');
 await castle('Opponent');await castle('John');
 await p.click('#simpleAction');await at(400);await p.click('#simpleAction');await at(425);await castle('John');await at(753);
 assert.equal(await row('John').locator('.runStatus').innerText(),'Returning');
 assert.equal(await row('TheKing').locator('.runStatus').innerText(),'In Castle');
 console.log('Planning, opponent, prelaunch, fill, march, home, reassignment, release and automatic relief passed')
}finally{await b.close()}
})()
