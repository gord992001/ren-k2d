const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas'),{writePsdBuffer}=require('ag-psd'),fs=require('fs')
require('ag-psd').initializeCanvas(createCanvas)
;(async()=>{
let [pic,mouth,hand,shock]=await Promise.all(['art/baseHD.png',(process.argv[2]||'../upload')+'/4197.png','art/poses.png','art/exprHD.png'].map(i=>loadImage(i)))
let S=3,N=1536,canvas=()=>createCanvas(N,N),flat=canvas(),children=[]
function layer(name,path,draw,hidden=false){
 let c=canvas(),g=c.getContext('2d');g.scale(S,S);g.translate(14,34)
 if(path)g.clip(new Path2D(path))
 if(draw)draw(g);else g.drawImage(pic,0,0,490,483)
 if(name.endsWith('眉')){let d=g.getImageData(0,0,N,N),a=d.data;for(let i=0;i<a.length;i+=4)if(a[i+3])a[i+3]*=Math.min(1,Math.max(0,(181-a[i])/75));g.putImageData(d,0,0)}
 if(['首','前髪','右上まつ毛','左上まつ毛'].includes(name)){
 let d=g.getImageData(0,0,N,N),a=d.data
 for(let i=0;i<a.length;i+=4)if(a[i+3]){
 if(name==='前髪'&&a[i+3]<250&&a[i]>110){a[i]=78;a[i+1]=58;a[i+2]=49}
 if(name==='首'&&a[i]<120&&i/4/N<1020){a[i]=182;a[i+1]=118;a[i+2]=90}
 if(name.endsWith('毛')&&a[i]>98)a[i+3]=0
 }
 g.putImageData(d,0,0)
 }
 if(!hidden)flat.getContext('2d').drawImage(c,0,0)
 children.push({name,hidden,imageData:g.getImageData(0,0,N,N)})
}
const neck='M252 211L322 153L342 167Q351 225 371 251Q362 301 336 333Q261 368 245 325L250 254Z'
layer('首',neck,g=>{g.fillStyle='#f3bd99';g.fillRect(180,110,200,250);g.save();g.clip(new Path2D('M242 248L329 173L342 166L380 257L330 350L249 348L255 265Z'));g.drawImage(pic,0,0,490,483);g.restore()})
layer('上衣','M112 324 Q119 317 195 295 L255 264 L263 285 L255 309 Q252 354 309 340 Q352 326 370 251 L360 227 Q374 227 379 238 L404 262 L440 279 L440 478 H118 Z')
layer('腕','M10 478 L18 456 Q19 450 37 439 Q42 435 46 405 L61 402 Q62 387 82 362 Q103 314 119 322 Q108 335 113 373 L129 478Z')
layer('腕2','M423 272L483 295L488 400L478 454L460 457L451 478H422Z')
layer('左耳','M315 120 Q342 93 352 129 Q356 147 339 169 L321 172Z')
const face='M174 135L178 153Q184 161 193 190Q204 218 225 234L247 254Q256 259 279 249Q292 242 324 207Q332 198 332 159L326 130L312 71L218 47L172 91Z'
let eyes=[['右',204,160,16,5.8],['左',265,142,18,6.2]]
layer('顔',face,g=>{
 g.drawImage(pic,0,0,490,483)
 function smooth(x,y,w,h){
 let d=g.getImageData(0,0,N,N),a=d.data
 for(let i=-w*S;i<=w*S;i++){
 let Y=Math.round((y+34)*S-i*.26),X=(x+14)*S+i,H=Math.round(h*S*Math.sqrt(1-(i/(w*S))**2))
 for(let j=-H+1;j<H;j++)for(let k=0;k<3;k++){
 let p=((Y+j)*N+X)*4+k
 a[p]=(a[p-4*N*(H+j)]*(H-j)+a[p+4*N*(H-j)]*(H+j))/(2*H)
 }}
 g.putImageData(d,0,0)}
 
 for(let [x,y,w,h,col] of [[203,159,18,10,'#e3a881'],[265,142,23,12,'#f5bd98']]){
 g.save();g.translate(x,y);g.rotate(-.27);g.scale(w,h)
 let a=g.createRadialGradient(0,0,.4,0,0,1.38);a.addColorStop(0,col);a.addColorStop(.62,col);a.addColorStop(1,col+'00')
 g.fillStyle=a;g.fillRect(-1.4,-1.4,2.8,2.8);g.restore()
 }
 // Clear both painted eyebrows under the independently bound brow masks.
 for(let [x,y,w,h,col,angle] of [[199,149,22,9,'#e6b28e',-.08],[257,130,31,11,'#ffd0a9',-.29]]){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h)
 let a=g.createRadialGradient(0,0,.62,0,0,1.45);a.addColorStop(0,col);a.addColorStop(.48,col);a.addColorStop(1,col+'00')
 g.fillStyle=a;g.fillRect(-1.5,-1.5,3,3);g.restore()
 }
 smooth(256,209,32,10)
})
layer('口腔',null,g=>{g.translate(255,208);g.rotate(-.26);g.clip(new Path2D('M-26 -9 Q0 -5 26 -9 Q20 12 0 13 Q-19 12 -26 -9'));g.drawImage(mouth,1367,539,44,24,-27,-10,54,24)},true)
layer('閉口','M225 211Q240 211 281 195L284 202Q255 218 229 220Z')
layer('鼻','M220 168L238 158L258 189L238 202L223 198Z')
for(let [side,x,y,w,h] of eyes){
 const eye=(n,f)=>layer(side+n,null,g=>{g.translate(x,y);g.rotate(-.26);f(g)})
 eye('白目',g=>{g.beginPath();g.ellipse(0,0,w,h,0,0,7);g.fillStyle='#f8ebe2';g.fill()})
 eye('瞳',g=>{g.beginPath();g.ellipse(0,0,6,h,0,0,7);g.clip();g.rotate(.26);g.drawImage(pic,-x,-y,490,483)})
 eye('上まつ毛',g=>{g.clip(new Path2D('M-18 2Q-8 -14 18 -3L15 -1Q0 -7 -18 4Z'));g.rotate(.26);g.drawImage(pic,-x,-y,490,483)})
 layer(side+'眉',side==='右'?'M177 151Q193 137 211 145L220 152L203 150L180 158Z':'M226 136Q261 108 289 125L265 127L233 143Z')
}
layer('前髪','M178 157L166 135L164 147L157 119L156 130L149 99L146 111L154 78L162 67L151 73L167 54L166 44L181 42L189 26L204 20L222 6L216 14L257 3L246 8L268 4L310 17L301 17L338 43L326 40L349 69L343 67L353 90L348 84L351 119Q338 100 326 126L324 145L309 110L288 90L268 81L277 97L254 86L264 100L228 82Q241 103 253 101L234 103L240 111L216 107L225 115L199 99L211 115L191 96L176 104Q170 119 178 157Z')
fs.writeFileSync('portrait.png',flat.toBuffer('image/png'))
fs.writeFileSync('Ren.psd',writePsdBuffer({width:N,height:N,children,imageData:flat.getContext('2d').getImageData(0,0,N,N)},{trimImageData:true}))
// Hand variants share one wrist in local space

for(let [name,x,y] of [['inkR',204,160],['inkL',265,142]]){
 let c=createCanvas(180,90),g=c.getContext('2d')
 g.translate(90,45);g.scale(3,3);g.rotate(.287)
 g.drawImage(pic,-x,-y,490,483);g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-in'
 g.translate(90,45);g.scale(name==='inkR'?57:66,25);let a=g.createRadialGradient(0,0,.62,0,0,1.12);a.addColorStop(0,'black');a.addColorStop(1,'transparent');g.fillStyle=a;g.fillRect(-3,-3,6,6)
 fs.writeFileSync('docs/'+name+'.png',c.toBuffer('image/png'))
}
{let c=createCanvas(120,42),g=c.getContext('2d');g.fillStyle='#48251e';g.fill(new Path2D('M3 13Q56 42 117 10 Q68 53 3 13'));fs.writeFileSync('docs/lid.png',c.toBuffer('image/png'))}

for(const [name,x,y,w,h] of [['wave',16,124,390,570],['peace',450,124,260,570],['sleeve',773,109,350,810]]){
 let c=createCanvas(w,h),g=c.getContext('2d');g.drawImage(hand,-x,-y)
 if(name==='sleeve'){
 // Cut away the back edge to allow the wrist to go inside the cuff
 g.globalCompositeOperation='destination-out'
 g.fill(new Path2D('M94 0H294V36L278 32Q250 63 124 28L100 29Z'))
 }
 fs.writeFileSync('docs/'+name+'.png',c.toBuffer('image/png'))
}
for(const [name,x,y,w,h] of [['wideR',141,304,96,65],['wideL',264,269,102,64],['gasp',230,408,94,53]]){
 let c=createCanvas(w,h),g=c.getContext('2d');g.translate(w/2,h/2);g.rotate(.28);g.drawImage(shock,-x,-y)
 g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-in';g.translate(w/2,h/2);g.scale(w/2,h/2)
 let a=g.createRadialGradient(0,0,.73,0,0,1);a.addColorStop(0,'black');a.addColorStop(1,'transparent');g.fillStyle=a;g.fillRect(-1,-1,2,2)
 // Preserve ink and sclera while matching surrounding skin to the base face.
 let patch=g.getImageData(0,0,w,h),pix=patch.data
 for(let i=0;i<pix.length;i+=4){
 let skin=Math.min(1,Math.max(0,(pix[i]-202)/40))*Math.min(1,Math.max(0,(pix[i+1]-161)/34))*Math.min(1,Math.max(0,(pix[i]-pix[i+2]-14)/22))
 pix[i+3]*=1-.95*skin
 }
 g.putImageData(patch,0,0)
 fs.writeFileSync('docs/'+name+'.png',c.toBuffer('image/png'))
}
})()
