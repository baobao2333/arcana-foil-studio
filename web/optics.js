// Each optical plate stores reflection phase, coverage, and a fine specular accent in RGB.
// It stays registered to the card. Tilting changes the sampled color ramp, not the plate.
const opticalStyles={
  ice:{colors:["#6fa8be","#b2a5e5","#ffe7bd","#e9fcff","#80ccd6","#a99cc8"],strength:.78},
  prism:{colors:["#482e63","#6576b7","#9ee4de","#f5d594","#d680ac","#744b8a"],strength:.91,back:true},
  reverse:{colors:["#674781","#e6b4e0","#fbda8f","#86e8dc","#898fd6"],strength:.83,back:true},
  silver:{colors:["#46515d","#88969f","#f0f6f7","#aab5bd","#5c6874"],strength:.69},
  radial:{colors:["#b266b8","#607fc4","#79d7ca","#e3eeaa","#f4ba91","#a76dba"],strength:.78},
  aurora:{colors:["#4b3696","#6864bd","#69c8c1","#c4f9d5","#af9bde","#573e99"],strength:.71},
  nebula:{colors:["#29233e","#424171","#785484","#ac798b","#92afcb","#514677"],strength:.95,back:true}
};
const opticalCache=new Map();
const opticalWidth=256,opticalHeight=384;
const fraction=value=>value-Math.floor(value);
function makeCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
function noise2(x,y){
  let h=Math.imul(x+83,374761393)+Math.imul(y+157,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function smoothNoise(x,y){
  let ix=Math.floor(x),iy=Math.floor(y),u=fraction(x),v=fraction(y);
  u=u*u*(3-2*u);v=v*v*(3-2*v);
  return (noise2(ix,iy)*(1-u)+noise2(ix+1,iy)*u)*(1-v)+(noise2(ix,iy+1)*(1-u)+noise2(ix+1,iy+1)*u)*v;
}
function facetPlate(ctx,ice){
  const size=ice?18:25,h=size*.89;
  function point(i,j){
    const noise=ice?.77:0;
    return [(i+j%2*.5+(noise2(i,j)-.5)*noise)*size,(j+(noise2(j,i+31)-.5)*noise)*h];
  }
  function triangle(pts,seed,side){
    const phase=ice?noise2(seed,side):fraction((side%2)*.25+noise2(seed,2)*.22+seed*.034);
    const cover=ice?.44+.55*noise2(seed,side+40):.72+.26*noise2(side,seed);
    ctx.fillStyle="rgb("+Math.round(phase*255)+","+Math.round(cover*255)+",0)";
    ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.8;ctx.stroke();
  }
  for(let j=-1;j<opticalHeight/h+1;j++)for(let i=-2;i<opticalWidth/size+2;i++){
    const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1),seed=i+37*j;
    if(j%2===0){triangle([a,b,c],seed,0);triangle([b,c,d],seed,1)}
    else{triangle([a,b,d],seed,0);triangle([a,c,d],seed,1)}
  }
}
function opticalPlate(id){
  if(!opticalStyles[id])return null;
  if(opticalCache.has(id))return opticalCache.get(id);
  const w=opticalWidth,h=opticalHeight,canvas=makeCanvas(w,h),ctx=canvas.getContext("2d",{willReadFrequently:true});
  let picture;
  if(id==="ice"||id==="prism"){facetPlate(ctx,id==="ice");picture=ctx.getImageData(0,0,w,h)}
  else{
    picture=ctx.createImageData(w,h);const dst=picture.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h,k=(y*w+x)*4;
      let phase=0,cover=0,accent=0;
      if(id==="reverse"){
        const px=Math.abs(fraction((x+(Math.floor(y/14)%2)*8)/16)-.5)*2,py=Math.abs(fraction(y/14)-.5)*2;
        const star=Math.sqrt(px)+Math.sqrt(py)<.93;
        phase=u*.72+v*.65;cover=star?.99:.24;accent=star?.19:0;
      }else if(id==="silver"){
        const line=smoothNoise(x*.031,y*.91);
        phase=.62*u+.20*v+.17*line;cover=.42+.54*line;accent=line*.20;
      }else if(id==="radial"){
        const dx=u-.36,dy=(v-.50)*1.5,r=Math.hypot(dx,dy);
        phase=Math.atan2(dy,dx)/(2*Math.PI)+r*.72;
        const ring=.5+.5*Math.cos(r*440);cover=.30+.65*ring;accent=.15*ring;
      }else if(id==="aurora"){
        const curve=.50+.19*Math.sin(u*6.5+.3)+.10*Math.sin(u*11.4);
        const fold=Math.cos((v-curve)*15);phase=(v-curve)*1.13+u*.16;
        cover=.22+.77*((fold+1)*.5)**2;accent=.11*cover;
      }else{
        const cloud=.64*smoothNoise(u*6,v*7)+.25*smoothNoise(u*15,v*18)+.11*smoothNoise(u*40,v*32);
        phase=.16+cloud*.66;cover=.65+.35*cloud;
        accent=noise2(x,y)>.997?.87:.06*cloud;
      }
      dst[k]=Math.round(fraction(phase)*255);dst[k+1]=Math.round(cover*255);
      dst[k+2]=Math.round(accent*255);dst[k+3]=255;
    }
    ctx.putImageData(picture,0,0);
  }
  const palette=opticalStyles[id].colors,ramp=makeCanvas(256,1),rc=ramp.getContext("2d",{willReadFrequently:true});
  const gradient=rc.createLinearGradient(0,0,256,0);
  [...palette,palette[0]].forEach((color,i)=>gradient.addColorStop(i/palette.length,color));
  rc.fillStyle=gradient;rc.fillRect(0,0,256,1);
  const result={...opticalStyles[id],canvas,ramp,pixels:picture.data,rampPixels:rc.getImageData(0,0,256,1).data};
  opticalCache.set(id,result);return result;
}
function classicRamp(){
  const c=makeCanvas(256,1),ctx=c.getContext("2d"),g=ctx.createLinearGradient(0,0,256,0);
  spectrumStops.forEach(([stop,color])=>g.addColorStop(stop,color));ctx.fillStyle=g;ctx.fillRect(0,0,256,1);return c;
}
