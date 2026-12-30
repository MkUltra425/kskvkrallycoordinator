const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-proxy-server']});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(4000);
await p.addInitScript(()=>{window.timer=2000000000000;Date.now=()=>window.timer;window.starts=[];const orig=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(a,d){starts.push([a-this.context.currentTime,d]);return orig.apply(this,arguments)}});
await p.goto(process.env.TEST_URL||require('url').pathToFileURL(require('path').resolve('v2/index.html')).href);
await p.click('#cueSettings');await p.click('#testCue');await p.waitForFunction(()=>starts.length===1);
assert(await p.evaluate(()=>{
 const a=stockClip.getChannelData(0),r=stockClip.sampleRate;
 const rms=t=>Math.sqrt(a.slice(Math.round(t*r),Math.round((t+.05)*r)).reduce((v,x)=>v+x*x,0)/(.05*r));
 return Math.abs(stockClip.duration-4.133)<.04&&[0,1,2,3].every(i=>rms(stockLead-i)>.09&&rms(stockLead-i-.1)<.09)
}));
let wav=Buffer.alloc(44+16000);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(16000,40);
await p.setInputFiles('#clipInput',{name:'test.wav',mimeType:'audio/wav',buffer:wav});await p.waitForSelector('#goPoint');await p.fill('#goPoint','0.6');await p.click('#testCue');await p.waitForFunction(()=>starts.length===2&&goOffset===.6);
await p.click('#stock');await p.keyboard.press('Escape');await p.click('#tryQuick');await p.click('#simpleAction');
await p.evaluate(()=>window.timer+=6365);await p.waitForFunction(()=>starts.length===3);assert(await p.evaluate(()=>Math.abs(starts[2][0]-.1)<.02));
await p.click('#simpleAction');await p.waitForFunction(()=>!playing);console.log('Audio buffer, custom WAV, launch scheduling and cancellation passed.')
}finally{await b.close()}
})()
