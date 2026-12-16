const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  await p.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window)
   window.requestAnimationFrame=fn=>{
    if(fn.name==='frame'){window.step=fn;return 1}
    return raf(fn)
   }
  })
  await p.goto(pathToFileURL(process.argv[2]).href)
  await p.waitForFunction(()=>window.step&&document.querySelector('canvas').dataset.frame,null,{polling:100,timeout:10000})
  const results=await p.evaluate(()=>{
   const frames=[]
   function sample(ms){
    window.step(ms)
    const [face,pose,a,x,y,arm,wind,shut,dy,nod]=JSON.parse(document.querySelector('canvas').dataset.frame)
    frames.push({wind,nod})
   }
   const nodButton=document.querySelector('#poses button:nth-child(2)')
   for(const delay of [16,75,250]){
    const now=performance.now()
    nodButton.click()
    // The compositor's timestamp can predate the pointer event.
    for(const delta of [-delay,20,500,990,1250,3000]) sample(now+delta)
   }
   return frames
  })
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT})
  console.log(results.slice(0,3))
  assert(results.every(({wind,nod})=>Number.isFinite(wind)&&Number.isFinite(nod)&&nod>=0&&nod<=1))
  for(let i=0;i<results.length;i+=6){
   assert.equal(results[i].nod,0)
   assert(results[i+2].nod>.9)
   assert.equal(results[i+4].nod,0)
  }
  console.log('Nod regression PASS',results.length)
 }finally{await b.close()}
})()
