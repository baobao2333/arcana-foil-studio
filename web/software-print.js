// The software renderer keeps unaffected layers at native resolution and caches shaded tiles by tilt.
function softwarePrint(layer,image,mask,id){
  const [left,top,width,height]=layer.rect,region=layerRegion(layer.name);
  const plate=opticalPlate(id),classic=id==="classic",emboss=id==="emboss";
  if((!plate&&!classic&&!emboss)||(plate?.back&&region!==0)||(classic&&region===0))return null;
  const w=Math.max(1,Math.ceil(width/2)),h=Math.max(1,Math.ceil(height/2));
  const canvas=makeCanvas(w,h),ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(image,0,0,w,h);
  const base=ctx.getImageData(0,0,w,h).data,result=ctx.createImageData(w,h);
  let ink;
  if(classic&&mask){ctx.drawImage(mask,0,0,w,h);ink=ctx.getImageData(0,0,w,h).data}
  const colors=classic?classicRamp().getContext("2d").getImageData(0,0,256,1).data:plate?.rampPixels;
  const coverage=new Float32Array(w*h),luma=new Float32Array(w*h),registered=new Int32Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const n=j*w+i,k=n*4;
    const lum=(base[k]*.299+base[k+1]*.587+base[k+2]*.114)/255;
    const tint=Math.min(1,Math.max(0,(base[k]-base[k+1])*1.7/255+.35));
    const bright=Math.max(0,Math.min(1,(lum-.48)/.41));
    const metal=layer.coat*(.24+.76*Math.max(tint,bright*bright*(3-2*bright)));
    coverage[n]=classic?(ink?ink[k]/255:region===1?Math.min(1,Math.max(.03,(base[k]-base[k+1])*2.3/255)):metal):
      plate?.back?1:.35+.65*metal;
    luma[n]=lum;
    if(plate){
      const px=Math.max(0,Math.min(opticalWidth-1,Math.floor((left+(i+.5)*width/w)/2)));
      const py=Math.max(0,Math.min(opticalHeight-1,Math.floor((top+(j+.5)*height/h)/2)));
      registered[n]=(py*opticalWidth+px)*4;
    }
  }
  let previous="";
  return function shade(x,y){
    // Register the texture to the artwork while the card itself moves at full precision.
    const qx=Math.round(x*18),qy=Math.round(y*18),key=qx+","+qy;
    if(key===previous)return canvas;
    previous=key;x=qx/18;y=qy/18;
    const [nx,ny,span,center]=flashLight(x,y),power=.27+.56*Math.min(1,Math.hypot(x,y));
    const lx=.281+1.65*x,ly=.451+1.65*y,length=Math.hypot(lx,ly)||1;
    const dst=result.data;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const n=j*w+i,k=n*4;
      dst[k+3]=base[k+3];if(!base[k+3])continue;
      const px=left+(i+.5)*width/w,py=top+(j+.5)*height/h,lum=luma[n];
      let r=base[k],g=base[k+1],b=base[k+2];
      if(classic){
        const p=(((px-256)*nx+(py-384)*ny)*span-center)/.4+.5;
        if(p>0&&p<1){
          const c=Math.round(p*255)*4,etch=Math.max(0,(Math.cos((px*.824+py*.566)*2.464)-.68)/.32)*.22*Math.max(0,1-Math.abs(p-.5)/.325);
          const band=colors[c+3]/255*(1-etch),amount=coverage[n]*power,keep=1-(etch+band)*amount;
          r=r*keep+(colors[c]*band+229*etch)*amount;g=g*keep+(colors[c+1]*band+231*etch)*amount;
          b=b*keep+(colors[c+2]*band+255*etch)*amount;
        }
      }else if(emboss){
        const dx=luma[n+(i<w-1?1:0)]-luma[n-(i>0?1:0)];
        const dy=luma[n+(j<h-1?w:0)]-luma[n-(j>0?w:0)];
        const raised=(dx*lx+dy*ly)/length*layer.coat*161,amount=layer.coat*.48;
        r+=(92+153*lum-r)*amount+raised;g+=(64+150*lum-g)*amount+raised;b+=(74+130*lum-b)*amount+raised;
      }else{
        const q=registered[n],c=(Math.floor(fraction(plate.pixels[q]/255+x*.34-y*.22)*256))*4;
        const tint=Math.min(1,Math.max(0,(r-g)*1.7/255+.35));
        const printCoverage=region===1&&id!=="silver"?.42+.30*tint:1;
        const amount=plate.pixels[q+1]/255*plate.strength*coverage[n]*printCoverage,light=.58+.42*lum;
        const pos=px/512*.67+py/768*.48-.57-x*.38+y*.21;
        const shine=plate.pixels[q+2]*(.35+.65*Math.exp(-58*pos*pos))*printCoverage;
        if(id==="silver"){r=r*.2+lum*183.6;g=g*.2+lum*195.84;b=b*.2+lum*204}
        r+=(colors[c]*light-r)*amount+shine;g+=(colors[c+1]*light-g)*amount+shine;b+=(colors[c+2]*light-b)*amount+shine;
      }
      dst[k]=r;dst[k+1]=g;dst[k+2]=b;
    }
    ctx.putImageData(result,0,0);return canvas;
  };
}
