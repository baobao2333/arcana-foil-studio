const flares=[
  ["off","关闭"],["dust","星尘"],["orbit","星轨"],["comet","流星"],
  ["embers","余烬"],["bubbles","辉光气泡"],["petals","落花"],["arc","边缘电弧"]
];
const flareColors={
  card:["随牌组",null],gold:["星金",["#ffdfa0","#e1a458","#fff4d5"]],
  blue:["冰蓝",["#bbfbff","#6ab9f2","#b5c9ff"]],rose:["蔷薇",["#ffb4d1","#ea87b3","#ffd9d4"]],
  rainbow:["虹彩",["#f7a7c1","#f5d991","#86e6cc","#9cbdfa","#d6b1f8"]]
};
const suitColors={m:["#edbf94","#d5acd8","#fff1cc"],w:["#ffbf89","#e98272","#ffe19c"],
  c:["#91ddd7","#a7cdeb","#f6deb4"],s:["#b5c9ed","#beb9ec","#f4e3bb"],p:["#b3d69a","#e3c279","#efe2ad"]};

function flareSprite(kind,color){
  const canvas=makeCanvas(64,64),c=canvas.getContext("2d");c.translate(32,32);
  c.strokeStyle=color;c.fillStyle=color;c.lineWidth=2;c.lineCap="round";
  if(kind==="dust"||kind==="orbit"){
    const glow=c.createRadialGradient(0,0,0,0,0,23);
    glow.addColorStop(0,color+"ac");glow.addColorStop(1,color+"00");c.fillStyle=glow;c.fillRect(-24,-24,48,48);
    c.fillStyle=color;c.beginPath();c.moveTo(0,-25);c.quadraticCurveTo(2,-3,17,0);c.quadraticCurveTo(2,2,0,25);
    c.quadraticCurveTo(-2,2,-17,0);c.quadraticCurveTo(-2,-3,0,-25);c.fill();
    c.fillStyle="#fff7e6";c.fillRect(-1.5,-3,3,6);
  }else if(kind==="bubbles"){
    const g=c.createRadialGradient(-5,-7,1,0,0,18);
    g.addColorStop(0,color+"50");g.addColorStop(.68,color+"07");g.addColorStop(1,color+"88");
    c.fillStyle=g;c.beginPath();c.arc(0,0,18,0,2*Math.PI);c.fill();c.lineWidth=1.8;c.stroke();
    c.strokeStyle="#fff8e8";c.beginPath();c.arc(-1,-1,14,3.7,4.8);c.stroke();
  }else if(kind==="petals"){
    c.beginPath();c.moveTo(-13,15);c.bezierCurveTo(-18,0,-9,-17,8,-19);c.quadraticCurveTo(24,-11,13,3);
    c.quadraticCurveTo(2,17,-13,15);c.fill();c.strokeStyle="#fff4ddaa";c.lineWidth=1.25;
    c.beginPath();c.moveTo(-11,13);c.quadraticCurveTo(0,0,9,-13);c.stroke();
  }else if(kind==="arc"){
    const bolt=new Path2D();bolt.moveTo(-29,3);bolt.lineTo(-19,-2);bolt.lineTo(-13,2);bolt.lineTo(-5,-5);
    bolt.lineTo(-2,1);bolt.lineTo(7,-3);bolt.lineTo(13,1);bolt.lineTo(28,-4);
    bolt.moveTo(-13,2);bolt.lineTo(-9,11);bolt.lineTo(-4,15);bolt.moveTo(7,-3);bolt.lineTo(12,-12);
    c.strokeStyle=color+"4d";c.lineWidth=6;c.stroke(bolt);c.strokeStyle=color;c.lineWidth=2.2;c.stroke(bolt);
    c.strokeStyle="#fff9e9";c.lineWidth=.9;c.stroke(bolt);
  }else if(kind==="comet"){
    const g=c.createLinearGradient(-30,0,16,0);g.addColorStop(0,color+"00");g.addColorStop(.80,color+"b0");g.addColorStop(1,"#fff7ed");
    c.fillStyle=g;c.beginPath();c.moveTo(-31,1);c.quadraticCurveTo(-4,-5,15,-3);c.quadraticCurveTo(24,0,15,3);c.closePath();c.fill();
  }else{
    c.beginPath();c.moveTo(2,-23);c.bezierCurveTo(4,-9,14,-6,10,7);c.quadraticCurveTo(3,22,-7,13);
    c.bezierCurveTo(-14,4,-4,-7,2,-23);c.fill();
    c.fillStyle="#fff2be";c.beginPath();c.ellipse(1,6,3,7,.18,0,Math.PI*2);c.fill();
  }
  return canvas;
}

function particleRenderer(canvas){
  const ctx=canvas.getContext("2d");
  const counts={dust:32,orbit:20,comet:15,embers:29,bubbles:20,petals:20,arc:18};
  let kind="off",color="card",card=null,points=[],sprites=[],poseX=0,poseY=0,visible=true;
  let timer=0,frame=0,elapsed=0,previous=0;
  function clear(){ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height)}
  function stop(){clearTimeout(timer);cancelAnimationFrame(frame);timer=frame=previous=0}
  function draw(){
    clear();
    if(kind==="off"||!card||!visible||document.hidden)return;
    const time=elapsed*.001,ax=poseX*.47124,ay=-poseY*.33161;
    const cy=Math.cos(ax),sy=Math.sin(ax),cp=Math.cos(ay),sp=Math.sin(ay);
    ctx.setTransform(canvas.width/660,0,0,canvas.height/930,0,0);
    for(const p of points){
      let u=p.x,v=p.y,angle=p.rot,alpha=.85,size=p.size,phase=p.phase;
      const life=fraction(phase+time*p.speed),wave=Math.sin(phase*6.28+time);
      if(kind==="arc"){
        const along=fraction(phase+time*p.speed*.19)*4,side=Math.floor(along),t=fraction(along)-.5;
        u=side===0?472*t:side===1?239:side===2?-472*t:-239;
        v=side===0?-364:side===1?710*t:side===2?364:-710*t;
        angle=side*Math.PI/2+p.rot*.08;size*=2.15;
        alpha=.14+.83*(.5+.5*Math.sin(phase*23+time*3.2))**2;
      }else if(kind==="orbit"){
        const theta=phase*6.283+time*p.speed*1.4;
        u=Math.cos(theta)*p.radius;v=Math.sin(theta)*p.radius*1.44;
        angle=theta*.45;alpha=.43+.50*(.5+.5*wave);
      }else if(kind==="comet"){
        u+=(life-.5)*135;v+=(life-.5)*84;angle=.55;alpha=Math.sin(life*Math.PI)**1.5;size*=1.65;
      }else if(kind==="petals"||kind==="bubbles"||kind==="embers"){
        v=(life-.5)*686*(kind==="petals"?1:-1);u+=Math.sin(life*6.28+p.rot)*(kind==="petals"?23:8);
        alpha=.94*Math.min(1,life*9,(1-life)*9);
        if(kind==="petals")angle+=life*4;else if(kind==="embers")angle=wave*.29;
      }else{
        v+=wave*5;size*=.63+.55*(.5+.5*Math.sin(phase*12.5+time*1.7));
        alpha=.38+.60*(.5+.5*Math.sin(phase*6.28+time*1.7));
      }
      const z0=-sy*u+cy*p.z,scale=1/(1-(sp*v+cp*z0)/2400);
      const screenX=330+(cy*u+sy*p.z)*scale,screenY=465+(cp*v-sp*z0)*scale;
      ctx.save();ctx.translate(screenX,screenY);ctx.rotate(angle);ctx.globalAlpha=alpha;
      ctx.drawImage(sprites[p.tint],-size/2,-size/2,size,size);ctx.restore();
    }
  }
  function tick(now){
    frame=0;if(!visible||document.hidden||kind==="off"||!card||reduced.matches)return;
    if(previous)elapsed+=Math.min(100,now-previous);
    previous=now;draw();schedule();
  }
  function schedule(){
    if(timer||frame||kind==="off"||!card||!visible||document.hidden||reduced.matches)return;
    timer=setTimeout(()=>{timer=0;frame=requestAnimationFrame(tick)},32);
  }
  function refresh(){stop();draw();schedule()}
  function configure(nextKind,nextColor,nextCard){
    kind=nextKind;color=nextColor;card=nextCard;points=[];sprites=[];elapsed=0;
    canvas.hidden=kind==="off";
    if(card&&kind!=="off"){
      const colors=flareColors[color][1]||suitColors[card.section];
      sprites=colors.map(tint=>flareSprite(kind,tint));
      const seed=[...card.id].reduce((h,ch)=>Math.imul(h,31)+ch.charCodeAt(0)|0,17);
      for(let i=0;i<counts[kind];i++){
        const n=lane=>noise2(seed+i,lane);
        const side=i%2?-1:1,atEdge=n(3)<.78;
        points.push({x:side*(atEdge?152+n(1)*82:n(1)*148),y:(atEdge?n(2)-.5:(i%4<2?1:-1)*(.32+.15*n(2)))*674,
          radius:185+n(8)*49,z:32+n(4)*74,phase:n(5),speed:(.07+n(6)*.10)*(kind==="comet"?1.55:1),
          rot:n(7)*3,size:(kind==="dust"?13:18)+n(8)*17,tint:i%colors.length});
      }
    }
    refresh();
  }
  return {configure,refresh,setVisible(value){visible=value;refresh()},
    resize(w,h){canvas.width=w;canvas.height=h;refresh()},
    pose(x,y){poseX=x;poseY=y;if(kind!=="off"&&(reduced.matches||!previous))draw()}};
}
