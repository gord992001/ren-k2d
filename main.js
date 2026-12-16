import {parseK2DBundle} from './vendor/engine.js'
import {skinMeshVertices} from './vendor/skeleton.js'
const $=s=>document.querySelector(s),c=$('canvas'),gl=c.getContext('webgl',{alpha:true,antialias:true}),sin=Math.sin,cos=Math.cos,clamp=x=>Math.max(0,Math.min(x,1)),mix=(a,b,t)=>a+(b-a)*t
let face=0,pose=0,start=0,x=0,y=0,X=0,Y=0,wire=false,stream,ctx,an,data,demo=0,mouth=0
const press=(b,v)=>b.setAttribute('aria-pressed',String(v))
function buttons(id,items,change){
 const row=$(id)
 items.forEach((label,i)=>{
 let b=document.createElement('button')
 let d=['M7 14Q12 19 17 14','M5 10q2 -4 5 0M14 10q2 -4 5 0M7 14Q12 23 17 14Z','M6 14L17 14M5 6L10 8M14 8L19 6','M10 16a2 2 0 1 0 4 0a2 2 0 1 0 -4 0','M5 10q2 3 5 0M14 10q2 3 5 0M9 16h6','M5 10L10 9M8 15q5 3 8 -1'][i]
 b.innerHTML=(id==='#faces'?'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="'+d+(![1,4,5].includes(i)?'M8 10v1':'')+(![1,4].includes(i)?'M16 10v1':'')+'"/></svg>':'')+label
 b.onclick=()=>{for(const el of row.children)press(el,el===b);change(i)}
 row.append(b);press(b,!i)
 })
}
buttons('#faces',['微笑','大笑','認真','驚訝','閉眼','眨單眼'],i=>face=i)
buttons('#poses',['自然','點頭','揮手','比 YA'],i=>{pose=i;start=performance.now()/1000})
$('#wire').onclick=e=>press(e.target,wire=!wire)
c.onpointermove=c.onpointerdown=e=>{let r=c.getBoundingClientRect();X=2*(e.clientX-r.left)/r.width-1;Y=2*(e.clientY-r.top)/r.height-1}
c.onpointerleave=()=>X=Y=0
function stop(){stream?.getTracks().forEach(t=>t.stop());stream=an=null;ctx?.close();ctx=null;$('#mic').textContent='開啟麥克風';press($('#mic'),false);$('#note').textContent='聲音只在裝置上分析，不會上傳。'}
$('#mic').onclick=async()=>{
 if(stream)return stop()
 $('#mic').disabled=true
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true});ctx=new AudioContext();await ctx.resume();an=ctx.createAnalyser();an.fftSize=1024;ctx.createMediaStreamSource(stream).connect(an);data=new Float32Array(an.fftSize);$('#mic').textContent='關閉麥克風';press($('#mic'),true);$('#note').textContent='正在聆聽，說話即可帶動嘴型。';demo=0}
 catch{stop();$('#note').textContent='無法使用麥克風，請檢查 HTTPS 和權限。'}
 $('#mic').disabled=false
}
window.addEventListener('pagehide',stop)
$('#voice').onclick=()=>{stop();demo=demo?0:performance.now()+4200}
$('#reset').onclick=()=>{stop();demo=X=Y=0;$('#faces button').click();$('#poses button').click();if(wire)$('#wire').click();$('#track').checked=$('#physics').checked=true}
for(let k=0;k<2;k++)for(let i=0;i<12;i++)$('#leaves').insertAdjacentHTML('beforeend','<ellipse opacity=".6" transform="translate('+(k?600-i*8:i*7)+' '+(450+12*i)+') rotate('+(k?45:-45)+')" rx="15" ry="'+(70-3*i)+'"/>')
const decode=(s,T)=>new T(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
function interp(keys,v,f){let i=1;while(i<keys.length-1&&keys[i]<v)i++;return mix(f(i-1),f(i),clamp((v-keys[i-1])/(keys[i]-keys[i-1])))}
async function run(){
 if(!gl)throw Error('請啟用 WebGL')
 let {model:m,bytes,payloadBase}=parseK2DBundle(await (await fetch('Ren.k2d?v=4')).arrayBuffer()),r=m.sahua,palette=Object.keys(r.bones)
 const prog=gl.createProgram()
 for(let [type,src] of [[gl.VERTEX_SHADER,'attribute vec2 pos,uv; varying vec2 v; void main(){v=uv;gl_Position=vec4((pos-vec2(775.,798.))/vec2(724.,-724.),0.,1.);}'],[gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 v; uniform sampler2D tex;uniform float alpha;void main(){vec4 col=texture2D(tex,v);gl_FragColor=alpha<0.?vec4(0.04,0.5,0.4,0.6):col*alpha;}']]){
 let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(prog,s)
 }
 gl.linkProgram(prog);gl.useProgram(prog);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
 const loc=gl.getUniformLocation(prog,'alpha')
 let parts=m.layers.concat(r.parts)
 const resize=()=>{let res=Math.min(2048,Math.max(1152,Math.ceil(c.clientWidth*devicePixelRatio*1.12)));if(res!==c.width)c.width=c.height=res;gl.viewport(0,0,res,res)}
 new ResizeObserver(resize).observe(c);resize()
 await Promise.all(parts.map(async l=>{
 let im=await createImageBitmap(new Blob([bytes.slice(payloadBase+l.off,payloadBase+l.off+l.len)]),{premultiplyAlpha:'premultiply'})
 let tex=l.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);im.close()
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 let a=r.meshes[l.name],b=m.p2lMouth.meshes.find(b=>b.tex===l.name)
 if(b){
 l.v=decode(b.rest,Float32Array);l.uv=decode(b.uv,Float32Array);l.idx=decode(b.idx,Uint16Array);l.weights=new Uint8Array(b.nv*8)
 for(let i=0;i<b.nv;i++){l.weights[i*8]=3;l.weights[i*8+4]=255}
 l.round=decode(b.bindings.find(b=>b.p==="ParamO").d[1],Int16Array);l.grid={axes:b.grid.axes,cells:new Map(b.grid.cells.map(z=>[z.c.join(),decode(z.d,Int16Array)])),opacity:b.opCh}
 }else{
 l.v=new Float32Array(a.v);l.uv=l.v.map((v,i)=>i%2?(v-l.y)/l.h:(v-l.x)/l.w);l.idx=new Uint16Array(a.idx);l.weights=decode(a.weights,Uint8Array)
 }
 l.work=l.v.slice();l.out=l.v.slice();l.cache=new Float64Array(palette.length*8)
 l.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,l.idx,gl.STATIC_DRAW)
 l.ub=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,l.ub);gl.bufferData(gl.ARRAY_BUFFER,l.uv,gl.STATIC_DRAW);l.pb=gl.createBuffer()
 }))
 const pos=gl.getAttribLocation(prog,'pos'),uv=gl.getAttribLocation(prog,'uv')
 function bind(key,buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(key);gl.vertexAttribPointer(key,2,gl.FLOAT,false,0,0)}
 let last=0,tilt=0,velocity=0,arm=0,surprise=0,gesture=2,open=0,brow=0,form=0,blink=0,wink=0
 function frame(ms){
 // A frame timestamp may precede the click. Negative fractional powers poison the spring.
 let t=ms/1000,dt=Math.max(0,Math.min(.04,t-last)),ease=1-Math.exp(-dt*12),age=Math.max(0,t-start);last=t
 if(demo<ms)demo=0
 let audio=demo?clamp(.34+.3*sin(t*15)+.24*sin(t*23)):0
 if(an){an.getFloatTimeDomainData(data);let sum=0;for(let v of data)sum+=v*v;audio=clamp((Math.sqrt(sum/data.length)-.008)*10)}
 if($('#voice').textContent!==(demo?'停止試播':'試播嘴型'))$('#voice').textContent=demo?'停止試播':'試播嘴型'
 x=mix(x,$('#track').checked?X:0,ease);y=mix(y,$('#track').checked?Y:0,ease)
 open=mix(open,[0,.78,0,.55,0,.07][face],ease);mouth=mix(mouth,audio,ease);form=mix(form,[0,1,-1,-.7,-.3,.9][face],ease);brow=mix(brow,[0,-9,8,-22,4,-4][face],ease)
 blink=mix(blink,face===1||face===4?1:0,ease);wink=mix(wink,face===5?1:0,ease)
 let a=(demo||an)?mouth:open,shut=Math.max(blink,clamp(1-Math.abs(t%3.85-2.2)/.12)),nod=pose===1&&age<1.18?sin(Math.PI*Math.pow(age/1.18,.84))**2:0
 surprise=mix(surprise,face===3?1:0,ease)
 if(pose>1&&arm<.03)gesture=pose
 let target=pose===gesture?1:0
 arm+=Math.sign(target-arm)*Math.min(Math.abs(target-arm),dt*2.15)
 let raise=arm*arm*(3-2*arm)
 let breath=sin(t*1.65),dx=7*sin(t*.83)+x*10,dy=-10*breath,roll=m.headRestRoll*Math.PI/180+.023*sin(t*1.1)+.065*x+.055*arm
 // A single rigid nod transform shared by skull, hair roots and facial features.
 // Keep the torso and neck on their independent breathing transform.
 let hx=dx+13*x+11*nod,hy=dy+12*y+36*nod
 roll-=.048*nod
 if(!Number.isFinite(tilt)||!Number.isFinite(velocity)){tilt=roll+.29;velocity=0}
 velocity+=((roll+.29-tilt)*95-velocity*11)*dt;tilt+=velocity*dt
 let wind=$('#physics').checked?((tilt-roll-.29)*.65+.012*sin(t*2.5)):0
 let bones=new Map()
 function bone(n,u=0,v=0,angle=0){let rest=r.bones[n];bones.set(n,{rest,p:[rest[0]+u,rest[1]+v],angle})}
 bone('root');bone('chest',dx,dy);bone('neck',dx,dy);bone('head',hx,hy,roll)
 let [cx,cy]=r.bones.head,[rx,ry]=r.bones.hair
 bone('hair',hx+(rx-cx)*(cos(roll)-1)-(ry-cy)*sin(roll),hy+(rx-cx)*sin(roll)+(ry-cy)*(cos(roll)-1),roll+wind)
 bone('shoulder',dx-14*arm,dy-12*arm,arm*.026);bone('left',dx,dy,wind*.35)
 // A rigid forearm swings around the elbow. The palm follows the cuff and flexes at the wrist.
 let wave=gesture===2?sin(age*5.1)*raise*clamp((age-.42)*3):0
 let theta=1.54*(1-raise)+raise*(gesture===2?.088:.116)+wave*.048
  let [ex,ey]=r.bones.elbow,[wx,wy]=r.bones.wrist
 let lift=dy*.65+205*(1-raise)
 bone('elbow',dx,lift,theta)
 const rotatePoint=(x,y)=>[dx+(x-ex)*(cos(theta)-1)-(y-ey)*sin(theta),lift+(x-ex)*sin(theta)+(y-ey)*(cos(theta)-1)]
 bone('wrist',...rotatePoint(wx,wy),theta)
 bone('palm',...rotatePoint(...r.bones.palm),theta-.135+.145*wave)
  gl.clear(gl.COLOR_BUFFER_BIT)
 for(let l of parts){
 let n=l.name,alpha=1,work=l.work
 if((n==='wave'||n==='peace')&&n!==(gesture===2?'wave':'peace'))continue
 if(arm<.001&&['sleeve','wave','peace'].includes(n))continue
 if(/白目|瞳|まつ毛|まぶた/.test(n))continue
 let closed=Math.max(shut,n.endsWith('R')?wink:0)
 if(l.grid){
 let {axes,cells,opacity:o}=l.grid
 alpha=(1-surprise)*interp(o.k,a,i=>o.v[i]);if(!alpha)continue
 for(let i=0;i<work.length;i++)work[i]=l.v[i]+(surprise*l.round[i]*.05)+m.p2lMouth.qScale*interp(axes[0].k,a,j=>interp(axes[1].k,form,k=>cells.get(j+','+k)[i]))
 // Keep all four P2L surfaces registered while moving the mouth below the nose.
 for(let i=0;i<work.length;i+=2){
 work[i]=830+(work[i]-830)*(1.06+.16*surprise)
 work[i+1]=720+(work[i+1]-720)*(1.04+.19*surprise)+10+surprise*(6+18*Math.min(1,((work[i]-830)/70)**2))
 }
 }else for(let i=0;i<work.length;i+=2){
 let u=l.v[i],v=l.v[i+1],side=n.endsWith('R')?-1:1
 if(n==='gasp'){
 alpha=surprise
 v=733+(v-733)*((an||demo)?.18+1.22*a:1)
 }
 if(n.startsWith('ink')||n.startsWith('wide')){

 let f=Math.exp(-(((u-l.x-90)/34)**2+((v-541)/15)**2))
 u+=x*12*f;v+=y*5*f;v=mix(v,546,closed);alpha=(1-closed*closed)*(n.startsWith("wide")?surprise:1-surprise)
 }
 if(n.startsWith('lid')){alpha=closed;v-=blink*form*32*Math.sin(Math.PI*(u-l.x)/l.w)}

 if(n.startsWith('眉'))v+=brow*.86+side*(u-l.x-l.w/2)*Math.min(0,form)*.13+surprise*side*(u-l.x-l.w/2)*.31
 if(n==='首')u-=nod*26*clamp((u-900)/105)*clamp((1075-u)/35)*clamp((794-v)/80)
 if(n==='腕R')u+=14+raise*clamp((v-1090)/390)*Math.max(0,365-u)*.42
 if(n==='上衣'&&u<480)u-=16*(480-u)/100
 if(n==='前髪')u+=wind*95*sin(u*.035)*clamp((v-310)/140)
 if(n==="腕R"||n==="上衣"||n==="腕2L")v+=Math.max(0,v-1440)*.29
 work[i]=u;work[i+1]=v
 }
 skinMeshVertices(work,l.weights,palette,bones,l.out,l.cache)
 gl.bindTexture(gl.TEXTURE_2D,l.tex);bind(uv,l.ub);bind(pos,l.pb);gl.bufferData(gl.ARRAY_BUFFER,l.out,gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.ib);gl.uniform1f(loc,alpha);gl.drawElements(gl.TRIANGLES,l.idx.length,gl.UNSIGNED_SHORT,0)
 if(wire){gl.uniform1f(loc,-1);gl.drawElements(gl.LINE_STRIP,l.idx.length,gl.UNSIGNED_SHORT,0)}
 }
 c.dataset.frame=JSON.stringify([face,pose,a,x,y,arm,wind,shut,dy,nod]);requestAnimationFrame(frame)
 }
 frame(performance.now());$('#status').textContent='●　Ren　/　K2D'
}
run().catch(e=>{$('#status').textContent=e.message;console.error(e)})
