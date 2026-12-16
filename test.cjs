const {chromium}=require('playwright'),assert=require('assert')
;(async()=>{
let b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
let p=await b.newPage({viewport:{width:1200,height:860}}),errors=[]
p.on('pageerror',e=>{errors.push(e);console.log(e.message)});p.on('console',e=>{if(e.type()==='error')console.log(e.text())})
await p.goto(process.env.URL||"http://localhost:8071")
await p.waitForSelector('canvas[data-frame]',{timeout:8000})
let shot=async n=>{await p.waitForTimeout(810);await p.screenshot({path:'/tmp/'+n+'.png'})}
await shot('desktop')
await p.click('#poses button:nth-child(3)');await p.click('#faces button:nth-child(2)');await shot('laugh')
await p.setViewportSize({width:390,height:844});await p.click('#poses button:nth-child(4)');await p.click('#faces button:nth-child(4)');await shot('mobile')
assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
for(let id of ['faces','poses'])for(let [i,el] of (await p.locator('#'+id+' button').all()).entries()){await el.click();await p.waitForFunction(([i,j])=>JSON.parse(document.querySelector('canvas').dataset.frame)[j]===i,[i,+(id==='poses')])}
await p.click('#reset');await p.mouse.move(310,200);await p.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.frame)[3]>.2)
await p.click('#voice');await p.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.frame)[2]>.22)
await p.click('#reset');await p.click('#mic');await p.waitForSelector('#mic[aria-pressed=true]',{timeout:4500});await p.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.frame)[2]>.2);await p.click('#mic')
await p.click('#wire');await shot('wire');assert(!errors.length);console.log('PASS')
}finally{await b.close()}
})()
