const finishes = [
  ["gold","金箔","纸张与金属","暖金沿着受光面铺开，转到侧面时金属更亮。","sepia(.58) saturate(1.5)"],
  ["matte","哑光","纸张与金属","低反光的柔雾纸面，适合看原画的线条。","saturate(.72) contrast(.86)"],
  ["ink","墨色","纸张与金属","深靛墨和暖白纸保留画面的明暗。","grayscale(1) sepia(.20) contrast(1.12)"],
  ["laser","镭射","全息与光膜","倾斜牌面，彩虹会沿一道斜光带换色。","saturate(1.22)"],
  ["negative","负片","特殊卡面","明暗和色相翻转，暖色图案会显出冷色。","invert(1)"],
  ["pearl","珠光","全息与光膜","偏转时，乳白光泽在淡粉和浅青之间过渡。","saturate(.79) brightness(1.08)"],
  ["etch","蚀刻","纸张与金属","细密刻线在光带经过时显现。","sepia(.72) contrast(1.12)"],
  ["varnish","局部光油","纸张与金属","一束窄亮光扫过上光的位置。","contrast(1.08)"],
  ["spark","星闪","全息与光膜","小十字星固定在箔面上，随角度明灭。","saturate(1.10)"],
  ["classic","经典闪箔","全息与光膜","慢慢左右拖动，看青金、粉紫和细刻纹依次掠过金属刻度和指针。","none"],
  ["ice","碎冰箔","全息与光膜","不规则的冰晶切面各朝一边，转动时会分片亮起。","none"],
  ["prism","棱镜底纹","全息与光膜","几何切面铺满星空背板，主体保留原来的印色。","none"],
  ["reverse","反向闪","全息与光膜","只有主体身后的星纹底纸泛彩，主体保持原色。","none"],
  ["emboss","浮雕压纹","纸张与金属","缓慢上下倾斜，墨线两侧的高光和阴影会交换。","none"],
  ["silver","拉丝银","纸张与金属","平行发丝纹压在冷银色金属上，转动可见宽幅反射。","none"],
  ["radial","同心衍射","全息与光膜","偏心的细圆纹把光拆成彩色扇区，像转动一张唱片。","none"],
  ["aurora","极光膜","全息与光膜","宽幅弧形色带在蓝紫和薄荷绿之间流动。","none"],
  ["nebula","星云箔","特殊卡面","深色背板浮出云气与远星。倾斜时云层边缘泛光。","none"]
].map(([id,name,group,description,filter],index)=>({id,name,group,description,filter,index}));
const finishIndex=Object.fromEntries(finishes.map(f=>[f.id,f.index]));
const spectrumStops=[[0,"#b6a2ed00"],[.175,"#b6a2ed60"],[.325,"#70d5d67a"],[.425,"#ffe2a6ab"],
  [.5,"#fff5dbd9"],[.6,"#fbaebe90"],[.75,"#c995df4a"],[.95,"#c995df00"],[1,"#c995df00"]];
function flashLight(x,y){
  const angle=(25+17*y-7*x)*Math.PI/180,nx=Math.cos(angle),ny=Math.sin(angle);
  return [nx,ny,1/(512*Math.abs(nx)+768*Math.abs(ny)),-.04+.32*x-.14*y];
}
function layerRegion(name){
  if(name.endsWith("-wall"))return 3;
  if(["sky","constellation","halo","dial"].includes(name))return 0;
  return name.startsWith("subject-")?1:2;
}
