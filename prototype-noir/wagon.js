/* Orso rolling stock. Each roof owns a complete vehicle. The end sills, roof,
   bridge plates and axle centres are dimensioned from physics, never screen x.
   The paintings already shipped in this game supply the metal and rooms. */
'use strict';
window.noirWagon = (() => {
  const skins = new Map(), TAU = Math.PI * 2;
  const top = 88, side = 4;
  const palettes = [
    ['#414a44','#17282c','#6a6350','#c79662'], // habitation
    ['#434e56','#1d2b37','#687581','#b0c7ca'], // cold dock
    ['#5b4135','#282120','#795341','#cb8352'], // boilers
    ['#47413c','#221f23','#655449','#dfac70'],
    ['#4c443c','#24242a','#775039','#c88b55'], // tail
    ['#3c4a4b','#14242b','#576a69','#84b8ac'],
    ['#44483e','#20292a','#665c44','#dabc87']
  ];
  // Interior panes only: no outside pillars, adjacent windows or cut-off roof.
  const rooms = [
    ['rails',128,640,159,153], // the family table
    ['rails',326,639,94,152],  // greenhouse
    ['rails',1429,595,116,158], // the tea stove
    ['machinery',166,714,92,109] // lathe
  ];

  function compose(art, width, n, z) {
    const canvas = document.createElement('canvas'), scale = 1.25;
    canvas.width = Math.ceil((width + 2 * side) * scale);
    canvas.height = Math.ceil((top + 285) * scale);
    const c = canvas.getContext('2d');
    c.scale(scale,scale); c.translate(side,top);
    c.imageSmoothingQuality='high';
    const [paint,dark,steel,brass] = palettes[z] || palettes[0];
    const box=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
    const line=(x,y,xx,yy,color,size=1)=>{c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.lineWidth=size;c.strokeStyle=color;c.stroke()};
    function pp(points,fill){c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.closePath();c.fillStyle=fill;c.fill()}
    function disc(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill()}
    function round(x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()}
    function grad(x,y,u,v,...stops) {
      const g=c.createLinearGradient(x,y,u,v);
      stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
    }
    function lum(x,y,r,col) {
      const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(x-r,y-r,2*r,2*r,g);
    }
    function bolt(x,y,size=1.6) {
      disc(x+.4,y+.85,size+.75,'#080d12cb');disc(x,y,size,'#766858');disc(x-.2,y-.5,size*.50,'#c7af86aa');
    }
    const sk = (n * 7 + z * 11) % 17;
    const vent = z===2 || (z===1&&n%3!==0);
    // Warm grey lamp spill on the cabin, never a repeated, baked light bar.
    const windows = [];
    function metal(x,y,w,h,opacity=.55) {
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.globalAlpha=opacity;
      // This is a material swatch, not the artwork of a train pasted end to end.
      // Its edges are tucked below the separately dimensioned structural ribs.
      for(let b=0;b<h;b+=65)for(let a=0;a<w;a+=175)
        c.drawImage(art.rails,132,506,157,63,x+a,y+b,176,66);
      c.restore();
    }
    // Complete running gear, dark void visible between the two wheelsets.
    box(22,196,width-44,19,'#10151a');box(33,215,width-66,7,'#322b26');
    const axleDist=Math.min(84,Math.floor(width*.16)), wheelR=Math.min(31,axleDist*.47);
    const axleOffset=Math.min(73,Math.floor(width*.12));
    const bogieCenters=width<370?[width/2]:[axleOffset+axleDist/2,width-axleOffset-axleDist/2];
    for(const mid of bogieCenters){
      const x1=mid-axleDist/2, x2=mid+axleDist/2;
      for(const x of [x1,x2]) {
        disc(x,242,wheelR+4,'#080e13');
        disc(x,242,wheelR+2,grad(x,211,x,276,'#8e7964','#4e4033','#25272b','#8b7b68'));
        disc(x,242,wheelR-1,'#11161e');
        for(let i=0;i<9;i++){
          const a=i/9*TAU;
          line(x,242,x+Math.cos(a)*(wheelR-2),242+Math.sin(a)*(wheelR-2),'#423935',3.3);
        }
        disc(x,242,11,'#211d1e');disc(x,242,8,'#6a5342');bolt(x,242,3.8);
      }
      round(x1-13,215,axleDist+26,15,4,'#10151a');
      round(x1-10,216,axleDist+20,7,3,'#55483c');
      for(let b=0;b<4;b++)line(mid-19,225+b*3,mid+19,225+b*3,b%2?'#75604c':'#2d2927',2);
      line(x1,242,x2,242,'#100e0e',11);line(x1,241,x2,241,'#584134',6);
      for(const x of [x1,x2])bolt(x,241,4);
    }
    if(width>478) {
      const tankW=Math.min(234,width-350);
      round((width-tankW)/2,213,tankW,34,11,grad(0,212,0,248,'#201e20','#615044','#312928','#13181d'));
      for(const dx of [-.35,.35]){box(width*.5+tankW*dx,214,11,33,'#202326');line(width*.5+tankW*dx+2,215,width*.5+tankW*dx+2,244,'#766454',1.3);}
    }
    // Chamfered side shell. Final surface starts and ends at the *actual* roof.
    pp([2,10,width-2,10,width-6,184,width-22,204,22,204,6,184],grad(0,12,0,204,paint,dark,paint,dark));
    metal(9,24,width-18,160,.26);
    const margin=width<410?24:43;
    const clear=width-2*margin;
    const count=Math.max(2,Math.round(clear/132));
    const bay=clear/count;
    const doorAt=count>3 ? ((sk%2)?count-2:1) : 0;
    function pane(x,y,w,h,id,tint,blind){
      // Aspect-preserving interiors; rounded brass trim covers every cut edge.
      round(x-8,y-7,w+16,h+19,16,'#11161b');
      round(x-6,y-6,w+12,h+15,14,grad(x,y,x+w,y+h,'#8a7057','#282a28','#67523f','#3d322c'));
      round(x-4,y-4,w+8,h+9,13,'#0c1318');
      c.save();c.beginPath();c.roundRect(x,y,w,h,10);c.clip();
      const [asset,sx,sy,sw,sh]=rooms[id], fit=Math.max(w/sw,h/sh);
      c.drawImage(art[asset],sx,sy,sw,sh,x+(w-sw*fit)/2,y+(h-sh*fit)/2,sw*fit,sh*fit);
      if(blind){
        const height=blind*h;
        box(x,y,w,height,grad(x,y,x+w,y+height,'#251d1b','#76553e','#42362c','#2b2626'));
        for(let l=0;l<height-3;l+=5)box(x,y+l,w,2,'#14151bb5');
        box(x,y+height-4,w,4,'#1c1c23');
        line(x+w*.78,y+height,x+w*.78,y+height+13,'#ad8c63');
        disc(x+w*.78,y+height+14,2,'#bb9567');
      }
      box(x,y,w,h,tint);
      box(x,y,w,h,grad(0,y,0,y+h,'#15141c74','#1e213012','#13213619','#13192472'));
      pp([x+w*.1,y,x+w*.42,y,x+w*.13,y+h,x,y+h,x,y+h*.45],'#e8dcc20c');
      box(x,y+h*.24,w,4.2,'#241e1c');box(x,y+h*.24,w,.9,'#97816c');
      if(id===1 || id===3)box(x+w*.51,y,3.2,h,'#342b26ca');
      c.restore();
      line(x-6,y+h+9,x+w+6,y+h+9,'#897157',1.5);
      for(const dx of [-4,w+4])bolt(x+dx,y+h*.24,1.3);
      if(tint!=='#0b1724a6')windows.push([x+w*.52,y+h*.37,w*.58]);
    }
    function rib(x){
      box(x-6,33,12,151,'#0d1519');box(x-5,34,9,149,grad(x-5,0,x+4,0,'#745343','#46372e','#221c1b'));
      line(x-5,35,x-5,183,'#877255',1.3);
      for(let y=42;y<=179;y+=26)bolt(x,y,1.3);
    }
    function grille(x,y,w,h){
      round(x-4,y-4,w+8,h+8,5,'#0f1215');
      round(x-2,y-2,w+4,h+4,4,'#735e4c');
      box(x,y,w,h,'#0e161a');
      for(let yy=y+5;yy<y+h-2;yy+=8){box(x+2,yy,w-4,4,'#3f403c');box(x+2,yy,w-4,1,'#806a55');}
    }
    function door(mid){
      const w=Math.min(88,bay-21),x=mid-w/2;
      round(x-4,40,w+8,152,8,'#101517');
      round(x,43,w,146,6,grad(x,0,x+w,0,'#544637','#292e2d','#4b4d40'));
      metal(x+3,47,w-6,136,.5);
      round(mid-20,57,40,70,12,'#191a18');
      round(mid-17,60,34,63,10,grad(0,60,0,124,'#4e4132','#d49b5c','#825738'));
      for(const dy of [80,106])line(mid-17,dy,mid+17,dy,'#413326',3);
      line(mid,60,mid,122,'#292321',2);
      for(const y of [59,160]){box(x-3,y,10,14,'#5c4a39');bolt(x+2,y+5);}
      line(x+w-13,134,x+w-13,150,'#141619',7);line(x+w-14,135,x+w-14,149,'#ae906b',2);
      grille(mid-w*.25,148,w*.50,25);
      for(let y=190;y<212;y+=8){box(x-3,y,w+6,5,'#17191b');box(x-3,y,w+6,1.5,'#937557');}
      windows.push([mid,83,36]);
    }
    for(let i=0;i<count;i++){
      const left=margin+i*bay,mid=left+bay*.5;
      if(i===doorAt){door(mid);continue;}
      if(vent && (i+n)%3!==0){
        c.drawImage(art.tex2,0,0,251,251,left+4,40,bay-8,133);
        grille(left+21,67,bay-42,71);
        line(left+7,157,left+bay-7,157,'#171718',11);
        line(left+7,154,left+bay-7,154,'#917153',3);
      }else {
        const paneW=Math.min(bay-37,110);
        const id=(i+sk)%4;
        // Avoid a sequence of cloned seated passengers in adjacent rooms.
        const blind=i>=4 ? .88 : (sk+i)%5===0 ? .50 : 0;
        pane(mid-paneW/2,58,paneW,101,id,((sk+2*i)%5===0)?'#0b1724a6':z===1?'#19303d39':'#3622130c',blind);
      }
    }
    for(let i=0;i<=count;i++)rib(margin+bay*i);
    // One uninterrupted waist, caption strip and bottom sill.
    box(8,174,width-16,6,'#151719');box(9,174,width-18,1.6,'#776455');
    box(10,184,width-20,10,'#322e29');box(10,183,width-20,1.6,'#ac825b');
    for(let x=28;x<width-12;x+=35)bolt(x,188,1.8);
    const tag=String(1+n+z*13).padStart(2,'0'),serial='ОРСО  /  '+tag;
    round(width/2-48,174,96,23,3,'#141618');round(width/2-46,175,92,20,2,'#785939');
    box(width/2-44,176,88,18,'#24272a');c.font='600 11px "Golos Text", sans-serif';c.textAlign='center';c.fillStyle='#ddbb8a';c.fillText(serial,width/2,189);
    bolt(width/2-40,185);bolt(width/2+40,185);
    for(const right of [false,true]){
      c.save(); if(right){c.translate(width,0);c.scale(-1,1);}
      box(6,23,12,157,'#201b1a');box(7,25,7,154,grad(7,0,16,0,'#826046','#382c25'));
      for(let y=40;y<179;y+=21)bolt(11,y);
      if(margin>28){
        // Narrow maintenance steps on the vestibule instead of a bisected window.
        for(const y of [55,73,91,109,127,145,163]) {
          line(20,y+2,35,y+2,'#121516',5);line(20,y,35,y,'#977854',2);
        }
        for(const xx of [20,35]) line(xx,48,xx,168,'#696151',3);
      }
      round(7,31,9,14,3,'#201c1c');disc(11.5,38,3.4,right?'#e1a15e':'#bf6544');
      lum(12,38,16,right?'#faac5749':'#dc543935');
      c.restore();
    }
    // Planked roof and rolled top lip. Every segment is bounded by an expansion joint.
    const panels=Math.max(2,Math.round(width/155)), unit=width/panels;
    for(let i=0;i<panels;i++){
      const x=i*unit;
      c.drawImage(art.rails,154,457,181,42,x,0,unit+.4,26);
      box(x,0,unit+.4,26,'#222b2e34');
      if(i){line(x-1,2,x-1,26,'#241b17',2);line(x+.5,1,x+.5,25,'#837465',1);}
    }
    box(4,25,width-8,12,grad(0,25,0,38,'#181619','#69513c','#30251f','#101a1f'));
    for(let x=25;x<width-15;x+=30)bolt(x,31,1.7);
    for(const right of [false,true]){
      c.save();
      if(right) {c.translate(width,0);c.scale(-1,1);}
      const length=Math.min(89,width*.18);
      pp([1,1,length+14,1,length,27,6,27],'#1b1716');
      pp([3,3,length+11,3,length-2,24,7,24],'#9c7854');
      for(let x=8;x<length-9;x+=23)pp([x+10,3,x+21,3,x+10,24,x-1,24],'#603b2c');
      bolt(10,18);bolt(length-3,7);
      c.restore();
    }
    box(0,-1,width,2,z===1?'#bdd4dd':'#d7b892');
    if(width>360 && (n+z)%3===0) {
      const x=n%2?width-115:76;
      c.save();c.translate(x,-1); c.scale(.83,.83);
      c.clip(new Path2D('M0 0 L0 -35 7 -39 7 -73 1 -76 1 -80 18 -89 18 -96 30 -96 30 -89 48 -80 48 -76 41 -73 41 -39 48 -35 48 0 Z'));
      c.drawImage(art.rails,50,263,96,182,0,-98,48,98);c.restore();
    }
    // A repeatable layer of hand-sized chips and oxidised drips, painted only once.
    let seed=0x9b5739+sk;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<width*.8;i++){
      const x=8+(width-16)*rand(), y=rand()<.52?rand()*33:175+rand()*19;
      box(x,y,rand()*3.5+.25,rand()*1.7+.3,i%3?'#1a1b2342':'#dab38c51');
    }
    return {canvas,windows};
  }
  // Roof 2 retracts across the running apron of roof 3 during the runaway
  // sequence. Only this gangway folds: neither car body is squashed or hidden.
  function gangway(g,span){
    if(span<=0)return;
    g.save();
    g.translate(-span,0);
    g.fillStyle='#141820';g.fillRect(-3,6,span+6,172);
    const unit=span/12;
    for(let i=0;i<12;i++){
      const x=i*unit;
      g.fillStyle='#333338';g.fillRect(x,18,unit*.62,146);
      g.fillStyle='#675444';g.fillRect(x,19,unit*.16,144);
      g.fillStyle='#18171c';g.fillRect(x,0,unit+.25,19);
      g.fillStyle='#745949';g.fillRect(x,1,unit*.83,12);
      g.fillStyle='#bd9462';g.fillRect(x,2,unit*.08,11);
    }
    g.fillStyle='#d7b892';g.fillRect(0,-1,span,2);
    for(const y of [16,160,174]){
      g.fillStyle='#14161b';g.fillRect(-3,y,span+6,8);
      g.fillStyle='#796248';g.fillRect(-3,y,span+6,2);
    }
    g.restore();
  }
  return (g,art,roof,index,t,track={})=>{
    const apron=track.coupler&&index===3 ? track.brakeStart-track.closedGap+24 : 0;
    const zone=track.zone||0,w=Math.round(roof.width-apron),key=[zone,index,w].join('/');
    let skin=skins.get(key);
    if(!skin){
      skin=compose(art,w,index,zone);
      // Do not retain a chapter's worth of large backing canvases.
      if(skins.size>=7)skins.delete(skins.keys().next().value);
      skins.set(key,skin);
    }
    g.save();g.translate(roof.x+apron,roof.y);
    if(apron){
      const moving=track.roofs[2];
      gangway(g,roof.x+apron-moving.x-moving.width);
    }
    // Draw hoses only between contiguous, aligned cars. The working clamp is
    // rendered by the brake mechanism on top; it has its own moving piston.
    const next=track.roofs?.[index+1],gap=next?next.x-roof.x-roof.width:0;
    if(next?.kind==='wagon'&&gap>=0&&gap<136&&Math.abs(next.y-roof.y)<110&&!(track.coupler&&(index===1||index===2))){
      const drop=next.y-roof.y;
      for(const dy of [0,11]){
        g.beginPath();g.moveTo(w-11,155+dy);
        g.quadraticCurveTo(w+gap*.49,174+drop*.5+dy+gap*.44,w+gap+8,155+drop+dy);
        g.strokeStyle=dy?'#181c22':'#473b33';g.lineWidth=dy?4:6;g.stroke();
      }
    }
    g.drawImage(skin.canvas,-side,-top,skin.canvas.width/1.25,skin.canvas.height/1.25);
    for(const d of [-1,1]){
      const skip=track.coupler&&((index===1&&d===1)||index===2||(index===3&&d===-1));
      if(skip)continue;
      const adj=track.roofs?.[index+d];
      const available=adj?(d===1?gap:roof.x-adj.x-adj.width):52;
      if(available<6)continue;
      const reach=Math.min(19,available/2);
      g.save();g.translate(d===1?w:0,169);g.scale(d,1);
      g.fillStyle='#11161a';g.fillRect(-10,-8,reach+10,16);
      g.fillStyle='#645341';g.fillRect(-9,-5,reach+8,4);
      g.fillStyle='#2e2925';g.fillRect(reach-6,-12,7,24);
      g.fillStyle='#89765c';g.fillRect(reach-3,-11,2,20);g.restore();
    }
    if(t) {
      g.globalCompositeOperation='lighter';
      for(const [x,y,r] of skin.windows){
        const light=g.createRadialGradient(x,y,0,x,y,r);
        light.addColorStop(0,'#f2ab62');light.addColorStop(1,'#e28d3600');g.fillStyle=light;
        g.globalAlpha=.085+.02*Math.sin(t*2.35+x);
        g.fillRect(x-r,y-r,r*2,r*2);
      }
    }
    g.restore();
  };
})();
