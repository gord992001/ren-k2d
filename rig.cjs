const fs=require('fs'),b=fs.readFileSync('Ren-forge.k2d'),i=b.readUInt32LE(4)+8,m=JSON.parse(b.toString('utf8',8,i)),f=m.curves.face
const bones={root:[768,1536],chest:[800,1160],neck:[900,986],head:[f.chinX,f.y0+f.R.length],hair:[885,263],shoulder:[365,1130],elbow:[211,1645],wrist:[328,1030],palm:[328,980],left:[1365,1100]}
const extra=[b.subarray(i)],parts=[]
for(let [name,x,y,w,h] of [['wave',202,572,322,470],['peace',227,572,214,470],['sleeve',114,992,385,891],['wideR',671,499,130,84],['wideL',852,499,150,84],['gasp',744,686,166,94],['inkR',646,496,180,90],['inkL',838,496,180,90],['lidR',683,526,107,42],['lidL',867,526,120,42]]){
 if(name==='wave'||name==='peace'){
  const [wx,wy]=bones.wrist, scale=1.22
  x=wx+(x-wx)*scale;y=wy+(y-wy)*scale;w*=scale;h*=scale
 }
 let png=fs.readFileSync('docs/'+(name.startsWith('lid')?'lid':name)+'.png')
 parts.push({name,x,y,w,h,off:extra.reduce((a,v)=>a+v.length,0),len:png.length});extra.push(png)
}
m.sahua={version:1,bones,parts,meshes:{}}
for(let l of m.layers.concat(parts)){
 let {name:n,w,h,x,y}=l
 if(n.includes('P2L'))continue
 let nx=Math.max(6,Math.ceil(w/(/^(wide|ink|gasp)/.test(n)?8:34))),ny=Math.max(5,Math.ceil(h/(/^(wide|ink|gasp)/.test(n)?6:34))),v=[],idx=[],weights=[]
 for(let j=0;j<=ny;j++)for(let k=0;k<=nx;k++){
 let u=k/nx,t=j/ny,X=x+w*u,Y=y+h*t
 v.push(X,Y)
 let a='head',d='head',r=0
 if(n==='首'){a='chest';d='neck';r=(1040-Y)/320}
 if(n==='上衣'){a='root';d='chest';r=(1540-Y)/440}
 if(n.startsWith('腕')){a='chest';d=n.endsWith('R')?'shoulder':'left';r=t}
 if(n==='前髪'){d='hair';r=t*t}
 if(n==='sleeve'){a='elbow'}
 if(n==='wave'||n==='peace'){a='wrist';d='palm';r=Math.min(1,Math.max(0,(1020-Y)/65))}
 let q=Math.max(0,Math.min(255,Math.round(255*r))),p=255-q
 let A=Object.keys(bones).indexOf(a),D=Object.keys(bones).indexOf(d)
 weights.push(...(p>=q?[A,q?D:0,0,0,p,q,0,0]:[D,p?A:0,0,0,q,p,0,0]))
 if(j<ny&&k<nx){let z=j*(nx+1)+k;idx.push(z,z+1,z+nx+1,z+1,z+nx+2,z+nx+1)}
 }
 m.sahua.meshes[n]={v,idx,weights:Buffer.from(weights).toString('base64')}
}
let j=Buffer.from(JSON.stringify(m)),h=Buffer.from(b.subarray(0,8));h.writeUInt32LE(j.length,4);fs.writeFileSync('docs/Ren.k2d',Buffer.concat([h,j,...extra]))
