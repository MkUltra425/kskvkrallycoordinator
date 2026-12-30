const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os');
(async()=>{
const home=fs.mkdtempSync(path.join(os.tmpdir(),'ranks-')),launcher=path.join(home,'launch');
fs.writeFileSync(launcher,'#!/bin/sh\necho "$1" > "$HOME/url"\n',{mode:0o700});
let server;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-proxy-server']});
try{
for(const mac of [true,false]){
 const ctx=await browser.newContext({viewport:{width:390,height:844}});
 let offline=false,lookups=0;
 async function start(){
 const p=await ctx.newPage();p.setDefaultTimeout(4500);
 let url=require('url').pathToFileURL(path.resolve('v2/index.html')).href;
 if(mac){
 const file=path.join(home,'url');fs.rmSync(file,{force:true});
 server=cp.spawn('python3',[process.env.APP_PY||'v2/mac/app.py'],{env:{...process.env,HOME:home,BROWSER:launcher}});
 for(let i=0;i<80&&!fs.existsSync(file);i++)await p.waitForTimeout(40);
 url=fs.readFileSync(file,'utf8').trim()
 }
 await p.goto(url);
 await p.route(mac?url:'https://jeabslist.com/api/v1/**',r=>{
 const k=mac?r.request().postDataJSON().kingdom:r.request().url().split('/').at(-3);
 if(!k||k==='v1')lookups++;
 if(offline)return r.fulfill({status:504,json:{}});
 return r.fulfill({json:{kingdom_id:k,board_type:20,entries:[{rank:1,player_id:k+'1',name:'Leader '+k}]}})
 });
 await p.click('#tryQuick');await p.click('#quickAdd');return p
 }
 let p=await start();
 if(!mac){await p.fill('#kskey','test-key-only');await p.click('#rankRefresh')}
 await p.waitForSelector('#rankSaved:has-text("Saved on")');
 await p.fill('#rankKing','1934');await p.waitForSelector('#rankSaved:has-text("Saved on")');
 await p.close();server?.kill();offline=true;
 p=await start();await p.waitForSelector('#rankList:enabled');
 assert.equal(await p.locator('#rankList option').last().textContent(),'#1 · Leader 1884'.replace('1 · ','1  ·  '));
 await p.click('#rankRefresh');await p.waitForSelector('#rankInfo:has-text("Showing saved")');
 await p.fill('#rankKing','1934');await p.waitForSelector('#rankList:enabled');
 await p.selectOption('#rankList','19341');assert.equal(await p.inputValue('#pname'),'Leader 1934');
 await p.fill('#march','0:29');await p.click('#save');await p.waitForSelector('.runner:has-text("Leader 1934")');
 assert.equal(lookups,0);await p.click('#quickAdd');await p.waitForSelector('#rankList:enabled');
 p.once('dialog',d=>d.accept());await p.click('#rankClear');await p.waitForSelector('#rankInfo:has-text("removed")');
 await ctx.close();server?.kill();console.log(mac?'Mac':'HTML','restart, offline selection, kingdom isolation, save and clear passed')
}
}finally{server?.kill();await browser.close();fs.rmSync(home,{recursive:true,force:true})}
})()
