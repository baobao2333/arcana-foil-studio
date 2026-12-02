const corners=(l,t,r,b,n)=>[[l+n,t],[r-n,t],[r,t+n],[r,b-n],[r-n,b],[l+n,b],[l,b-n],[l,t+n]];
const outer=corners(0,0,512,768,14),inner=corners(31,42,481,684,15),well=corners(26,38,486,689,16);
function geometry(layer){
  if(layer.name==="sky")return outer.map(([x,y])=>[x,y,-32,x/512,y/768]);
  const [x,y,w,h]=layer.rect;
  const z=py=>layer.z+(py-384)*(layer.slope||0);
  return [[x,y,z(y),0,0],[x+w,y,z(y),1,0],[x+w,y+h,z(y+h),1,1],[x,y+h,z(y+h),0,1]];
}
function surfaces(layers){
  const list=[];
  for(const layer of layers){
    list.push({...layer,points:geometry(layer)});
    if(layer.name!=="sky")continue;
    for(const [front,rear,id] of [[outer,outer,"outer-wall"],[inner,well,"inner-wall"]]){
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        list.push({name:id,asset:id,coat:.7,micro:0,points:[
          [...front[i],19,0,0],[...front[j],19,1,0],[...rear[j],-32,1,1],[...rear[i],-32,0,1]]});
      }
    }
  }
  return list;
}
function gpuRenderer(view){
  const gl=view.getContext("webgl",{alpha:true,premultipliedAlpha:true,antialias:true,depth:true});
  if(!gl)return null;
  const vert=`attribute vec3 position; attribute vec2 uv; varying vec2 tex; varying vec2 pt;
  uniform vec4 rotation; uniform vec2 offset;
  void main(){ tex=uv; pt=position.xy; vec3 p=vec3(pt-vec2(256.,384.)+offset,position.z);
    float x=rotation.x*p.x+rotation.y*p.z,z=-rotation.y*p.x+rotation.x*p.z;
    float y=rotation.z*p.y-rotation.w*z;z=rotation.w*p.y+rotation.z*z;
    gl_Position=vec4(x/330.,-y/465.,-z/500.,1.-z/2400.); }`;
  const frag=`precision mediump float; uniform sampler2D art,ink,pattern,ramp; uniform int finish,region;
  uniform float coat,hasInk;uniform vec2 texel;uniform vec4 flash;uniform vec2 optics;
  uniform vec2 angle; varying vec2 tex; varying vec2 pt;
  float hash(vec2 n){return fract(sin(dot(mod(n,97.),vec2(2.31,7.17)))*95.23);}
  void main(){vec4 a=texture2D(art,tex);if(a.a<.018)discard;
    vec3 rgb=a.rgb/max(a.a,.001); float lum=dot(rgb,vec3(.299,.587,.114));
    vec2 uv=pt/vec2(512.,768.);float pos=uv.x*.67+uv.y*.48-.57-angle.x*.38+angle.y*.21;
    float beam=exp(-pos*pos*58.);float tint=clamp((rgb.r-rgb.g)*1.7+.35,0.,1.);
    float metal=coat*(.24+.76*max(tint,smoothstep(.48,.89,lum)));
    if(finish==0){
      vec3 gold=mix(vec3(.40,.22,.065),vec3(1.,.91,.56),smoothstep(.05,.89,lum));
      rgb=mix(rgb,gold,metal*(.31+.47*beam))+vec3(.27,.19,.055)*beam*metal;
    }else if(finish==1){
      rgb=mix(vec3(lum),rgb,.77)*.89+.045;
    }else if(finish==2){
      rgb=mix(vec3(.075,.065,.115),vec3(.94,.89,.80),smoothstep(.06,.9,lum));
    }else if(finish==3){
      vec3 prism=.51+.49*cos(6.283*(pos*2.6+angle.y*.21+vec3(.04,.38,.70)));
      rgb=mix(rgb,prism*(.64+.52*lum),metal*(.31+.51*beam))+.16*beam*metal;
    }else if(finish==4){
      rgb=vec3(1.)-rgb;
    }else if(finish==5){
      vec3 nacre=mix(vec3(.69,.91,.97),vec3(1.,.72,.90),.5+.5*sin(pos*11.+angle.y));
      rgb=mix(rgb,nacre,metal*(.17+.29*beam))+.065*beam;
    }else if(finish==6){
      float line=.5+.5*cos((pt.x*.94+pt.y*.60)*1.04);
      vec3 alloy=mix(vec3(.22,.18,.20),vec3(.88,.79,.65),lum);
      rgb=mix(rgb,alloy,metal*.74)+(line-.5)*.22*metal*(.42+.58*beam);
    }else if(finish==7){
      float gloss=exp(-pos*pos*310.);rgb*=.91;rgb+=gloss*metal*.39;
    }else if(finish==8){
      vec2 grid=pt/7.;float seed=hash(floor(grid));vec2 d=abs(fract(grid)-.5);
      float sparkle=(max(0.,1.-9.*min(d.x,d.y))*max(0.,1.-2.4*max(d.x,d.y)));
      rgb+=vec3(1.,.88,.59)*step(.82,seed)*sparkle*metal*(.30+.9*beam);
      rgb=mix(rgb,vec3(.69,.53,.84),metal*.13);
    }else if(finish==${finishIndex.classic}){
      float p=(dot(pt-vec2(256.,384.),flash.xy)*flash.z-flash.w)/.4+.5;
      if((region==1||region==2) && p>0. && p<1.){
        float mask=hasInk>.5?texture2D(ink,tex).r:(region==1?clamp((rgb.r-rgb.g)*2.3,.03,1.):metal);
        vec4 band=texture2D(ramp,vec2(p,.5));
        float etch=smoothstep(.68,1.,cos(dot(pt,vec2(.824,.566))*2.464))*.22*max(0.,1.-abs(p-.5)/.325);
        band=vec4(vec3(.898,.906,1.)*etch,etch)+band*(1.-etch);
        band*=mask*(.27+.56*min(1.,length(angle)));rgb=band.rgb+rgb*(1.-band.a);
      }
    }else if(finish==${finishIndex.emboss}){
      vec2 delta=texel*1.65;
      const vec3 gray=vec3(.299,.587,.114);
      float dx=dot(texture2D(art,tex+vec2(delta.x,0.)).rgb-texture2D(art,tex-vec2(delta.x,0.)).rgb,gray);
      float dy=dot(texture2D(art,tex+vec2(0.,delta.y)).rgb-texture2D(art,tex-vec2(0.,delta.y)).rgb,gray);
      float raised=dot(vec2(dx,dy),normalize(vec2(.28,.45)+angle*1.65+vec2(.001)));
      rgb=mix(rgb,vec3(.36,.25,.29)+lum*vec3(.60,.59,.51),coat*.48)+raised*coat*.63;
    }else if(optics.y<.5||region==0){
      vec3 plate=texture2D(pattern,uv).rgb;
      float turn=angle.x*.34-angle.y*.22;
      vec3 hue=texture2D(ramp,vec2(fract(plate.r+turn),.5)).rgb;
      if(finish==${finishIndex.silver})rgb=mix(rgb,vec3(lum*.90,lum*.96,lum),.80);
      float weight=plate.g*optics.x*(optics.y>.5?1.:.35+.65*metal);
      float printCoverage=(region==1 && finish!=${finishIndex.silver})?.42+.30*tint:1.;
      rgb=mix(rgb,hue*(.58+.42*lum),weight*printCoverage)+plate.b*(.35+.65*beam)*printCoverage;
    }
    gl_FragColor=vec4(clamp(rgb,0.,1.)*a.a,a.a);}`;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms=Object.fromEntries(["rotation","offset","angle","finish","coat","region","hasInk","texel","flash","optics","ink","pattern","ramp"].map(n=>[n,gl.getUniformLocation(program,n)]));
  gl.uniform1i(uniforms.ink,1);gl.uniform1i(uniforms.pattern,2);gl.uniform1i(uniforms.ramp,3);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  for(const [name,size,offset] of [["position",3,0],["uv",2,12]]){
    const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,20,offset);
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0,0,0,0);
  function upload(texture,unit,bitmap){
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
    for(const [option,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,option,value);
  }
  const empty=makeCanvas(1,1),neutral=gl.createTexture(),pattern=gl.createTexture(),ramp=gl.createTexture(),classic=gl.createTexture();
  upload(neutral,1,empty);upload(pattern,2,empty);upload(ramp,3,empty);upload(classic,3,classicRamp());
  let lastFinish=-1;
  let textures=new Map(),meshes=[];
  function setCard(layers,images){
    const list=surfaces(layers),vertices=[],needed=new Set(list.map(s=>s.asset));
    for(const l of layers)if(l.mask)needed.add(l.mask);
    for(const [id,texture] of textures)if(!needed.has(id)){gl.deleteTexture(texture);textures.delete(id)}
    for(const id of needed){
      if(textures.has(id))continue;
      const texture=gl.createTexture();upload(texture,0,images.get(id));
      textures.set(id,texture);
    }
    meshes=[];
    for(const layer of list){
      const first=vertices.length/5;
      for(let i=1;i<layer.points.length-1;i++)vertices.push(...layer.points[0],...layer.points[i],...layer.points[i+1]);
      const count=vertices.length/5-first,prior=meshes[meshes.length-1];
      if(prior && prior.layer.asset===layer.asset && prior.layer.micro===layer.micro && prior.layer.coat===layer.coat)
        prior.count+=count;
      else meshes.push({layer,first,count,region:layerRegion(layer.name)});
    }
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  }
  function draw(x,y,finish){
    const yaw=x*.47124,pitch=-y*.33161;
    gl.viewport(0,0,view.width,view.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(uniforms.rotation,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));
    gl.uniform2f(uniforms.angle,x,y);gl.uniform1i(uniforms.finish,finish);
    if(finish===finishIndex.classic)gl.uniform4fv(uniforms.flash,flashLight(x,y));
    if(lastFinish!==finish){
      const plate=opticalPlate(finishes[finish].id);
      if(plate){upload(pattern,2,plate.canvas);upload(ramp,3,plate.ramp);gl.uniform2f(uniforms.optics,plate.strength,Number(!!plate.back))}
      else if(finish===finishIndex.classic){gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,classic)}
      lastFinish=finish;
    }
    for(const {layer,first,count,region} of meshes){
      if(finish===finishIndex.classic){
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,layer.mask?textures.get(layer.mask):neutral);
        gl.uniform1f(uniforms.hasInk,layer.mask?1:0);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,textures.get(layer.asset));
      if(finish===finishIndex.emboss)gl.uniform2f(uniforms.texel,1/(layer.rect?.[2]||2),1/(layer.rect?.[3]||96));
      gl.uniform1i(uniforms.region,region);
      gl.uniform2f(uniforms.offset,x*layer.micro,y*layer.micro*.65);
      gl.uniform1f(uniforms.coat,layer.coat);gl.drawArrays(gl.TRIANGLES,first,count);
    }
  }
  return {setCard,draw,mode:"WebGL"};
}

function flatRenderer(view){
  const ctx=view.getContext("2d"),finished=new Map(),shaders=new Map();
  let layers=[],images=null,lastFinish=-1;
  function setCard(next,decoded){layers=next;images=decoded;finished.clear();lastFinish=-1}
  function draw(x,y,finish){
    if(!images)return;
    if(lastFinish!==finish){
      finished.clear();shaders.clear();lastFinish=finish;
      for(const layer of layers){
        if(finished.has(layer.asset))continue;
        const img=images.get(layer.asset),material=finishes[finish];
        if(finish>=finishIndex.classic){
          const shade=softwarePrint(layer,img,images.get(layer.mask),material.id);
          if(shade)shaders.set(layer.asset,shade);
          finished.set(layer.asset,img);continue;
        }
        const tile=document.createElement("canvas");
        tile.width=img.width;tile.height=img.height;
        const t=tile.getContext("2d");t.filter=material.filter;t.drawImage(img,0,0);t.filter="none";
        if(finish===6 || finish===8){
          t.globalCompositeOperation="source-atop";t.strokeStyle="#f6d6ae3d";t.fillStyle="#fff1ccbb";t.lineWidth=1;
          if(finish===6){for(let i=-tile.height;i<tile.width;i+=5){t.beginPath();t.moveTo(i,0);t.lineTo(i+tile.height,tile.height);t.stroke()}}
          else{for(let j=13;j<tile.height;j+=26)for(let i=(j*17)%33;i<tile.width;i+=39)t.fillRect(i,j,2,2)}
        }
        finished.set(layer.asset,tile);
      }
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,view.width,view.height);
    ctx.setTransform(view.width/660,0,0,view.height/930,0,0);ctx.translate(330,465);
    const a=x*.47124,b=-y*.33161;
    ctx.transform(Math.cos(a),Math.sin(a)*Math.sin(b),0,Math.cos(b),0,0);
    const dx=Math.tan(a),dy=-Math.tan(b);
    for(const layer of layers){
      const [l,t,w,h]=layer.rect,slope=layer.slope||0,depth=layer.z+(t-384)*slope;
      ctx.save();ctx.translate(l-256+dx*depth+x*layer.micro,t-384+dy*depth+y*layer.micro*.65);
      ctx.transform(1,0,dx*slope,1+dy*slope,0,0);
      ctx.drawImage(shaders.get(layer.asset)?.(x,y)||finished.get(layer.asset),0,0,w,h);ctx.restore();
      if(layer.name==="sky"){
        ctx.save();ctx.filter=finishes[finish].filter;
        for(const [front,rear,inside] of [[outer,outer,false],[inner,well,true]]){
          for(let i=0;i<8;i++){
            const j=(i+1)%8;
            const pts=[[front[i],19],[front[j],19],[rear[j],-32],[rear[i],-32]].map(([[u,v],z])=>[u-256+z*dx,v-384+z*dy]);
            ctx.beginPath();pts.forEach(([u,v],i)=>i?ctx.lineTo(u,v):ctx.moveTo(u,v));ctx.closePath();
            ctx.fillStyle=inside?"#644d5e":"#9c7a72";ctx.fill();ctx.strokeStyle="#b28e78";ctx.lineWidth=.65;ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
    if([0,3,5,7,8].includes(finish)){
      const cx=x*165-y*48;
      const g=ctx.createLinearGradient(cx-210,-140,cx+210,140);
      const colors=finish===3?["#65ecdf00","#8ccbf453","#f4b8f285","#f7df8e50","#ffffff00"]:
        finish===5?["#cbd4fa00","#b7e9ed23","#ffe5ee54","#e3c7ed26","#ffffff00"]:
        ["#fff2ce00","#ffedc10a",finish===7?"#fff8f65c":"#ffe4a247","#fff2be0c","#ffffff00"];
      colors.forEach((c,i)=>g.addColorStop(i/4,c));ctx.globalCompositeOperation="source-atop";
      ctx.fillStyle=g;ctx.fillRect(-350,-500,700,1000);ctx.globalCompositeOperation="source-over";
    }
  }
  return {setCard,draw,mode:"Canvas 2D"};
}
