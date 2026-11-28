/* Millie & Winston: illustrated holiday frame animation.
   Decorative overlay; never changes the measurement layout or reads credentials. */
window.GD_CHRISTMAS = (() => {
  'use strict';
  const scriptBase = new URL('.', document.currentScript.src);
  const Q = new URLSearchParams(location.search);
  const fast = Q.has('fast') ? .12 : 1;
  const demoScene = Q.has('demo') && Q.has('xscene');
  const sleeping = Q.has('demo') && Q.has('night');
  const WALK = [0,1,2,3,4,5,6,7];
  const WALK_FINE = Array.from({length:16},(_,i)=>i);
  const DANCE = 'babydoll-dance';
  const PERCH = 'pumpkin-perch', HIDE = 'pumpkin-hide-and-seek', TURKEY = 'turkey-dinner';
  const PUMPKIN_X = .82, PUMPKIN_ROLL = 1150, PUMPKIN_HEIGHT = .68;
  const TURKEY_SHEET = 8, CARRY_SHEET = 9;
  // Follow the reaching forepaw through contact, weight transfer and recovery.
  const CARRY = [0,4,9,12,8,5,10,13,11,6,7,15,1,2,3,14];
  const images = (names,folder='christmas') => names.map(name => {
    const image = new Image();
    const revision=folder==='thanksgiving'?'20261127':'20261122';
    image.src = new URL(`assets/${folder}/${name}.png?v=${revision}`, scriptBase).href;
    return image;
  });
  const assets = images(['millie','winston']);
  const danceAssets = images(['millie-dance-v2','winston-dance-v2']);
  const riseAssets = images(['millie-dance','winston-dance']);
  const duetAssets = images(['millie-dance-v4','winston-dance-v4']);
  const actingAssets = images(['millie-acting-v2']);
  const rabbitBehaviors = images(['winston-behaviors']);
  const extras = images(['millie-walk-v3','winston-play']);
  const waitForImages = list => Promise.all(list.map(image => new Promise(resolve => {
    if (image.complete) return resolve(image.naturalWidth > 0);
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
  })));
  const loaded = waitForImages(assets);
  const [giftBox,giftLid,lantern,snowman]=images(['gift-box','gift-lid','lantern','snowman']);
  const winterPropReady = {};
  waitForImages([giftBox,giftLid]).then(results=>{ winterPropReady.gift=results.every(Boolean); });
  waitForImages([lantern]).then(([ready])=>{ winterPropReady.lantern=ready; });
  waitForImages([snowman]).then(([ready])=>{ winterPropReady.snowman=ready; });
  let activeTheme='christmas', thanksgivingArt;
  const harvest = () => activeTheme==='thanksgiving';
  function loadThanksgiving() {
    if (!thanksgivingArt) {
      const [dog,rabbit,pumpkin,leaf,turkey,dinner,carry]=images(
        ['millie','winston','pumpkin','leaf','roast-turkey','millie-turkey','millie-turkey-walk'],'thanksgiving');
      thanksgivingArt={sheets:[dog,rabbit],pumpkin,leaf,turkey,dinner,carry};
      waitForImages([pumpkin]).then(([ready])=>{thanksgivingArt.pumpkinReady=ready;});
      waitForImages([leaf]).then(([ready])=>{thanksgivingArt.leafReady=ready;});
      waitForImages([turkey,dinner,carry]).then(([hasTurkey,hasDinner,hasCarry])=>{
        thanksgivingArt.turkeyReady=hasTurkey && hasDinner;
        thanksgivingArt.carryReady=hasCarry;
      });
      thanksgivingArt.loaded=waitForImages(thanksgivingArt.sheets);
    }
    return thanksgivingArt.loaded;
  }
  let danceReady = false, duetReady = false, dancePending = true, actingReady = false;
  Promise.all([waitForImages(riseAssets),waitForImages(duetAssets),waitForImages(danceAssets)])
    .then(([rise,duet,fallback])=>{
      duetReady=duet.every(Boolean);
      danceReady=rise.every(Boolean) && (duetReady || fallback.every(Boolean));
      dancePending=false;
    });
  waitForImages(actingAssets).then(([acting]) => { actingReady = acting; });
  let behaviorReady=false;
  waitForImages(rabbitBehaviors).then(results=>{behaviorReady=results.every(Boolean);});
  let walkReady=false, playReady=false;
  waitForImages(extras).then(([walk,play])=>{walkReady=walk;playReady=play;});
  let canvas, ctx, enabled = false, ready = false, raf = 0, lastDraw = 0;
  let width = 0, height = 0, floor = 0, sizes = [], protectedRects = [];
  let homePositions = [.105,.90];
  let state = 'none', scene = null, nextScene = 0, pumpkin = null;
  let recent = [], readingUntil = 0, lastMode = '', generation = 0;
  let scenesUntilDance = 2 + Math.floor(Math.random()*3);
  const rnd = (a,b) => a + Math.random() * (b-a);
  const firstSceneDelay = () => demoScene ? 400 : rnd(8000,15000)*fast;
  const resetScene = () => { scene=null; pumpkin=null; };
  const ease = t => t*t*(3-2*t);
  const progress = (age,start,duration) => Math.max(0,Math.min(1,(age-start)/duration));
  const homes = () => homePositions;
  const screenMargin = who => (sizes[who]*(harvest()?.45:.47)+(harvest()?0:3))/width;
  const box = (id,pad = 0) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {x:r.left-pad,y:r.top-pad,w:r.width+pad*2,h:r.height+pad*2};
  };
  function layout() {
    if (!canvas) return;
    width = innerWidth; height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1,2);
    canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    layoutBounds();
  }
  function init() {
    if (canvas) return;
    canvas = document.createElement('canvas'); canvas.id = 'christmas-animals';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none';
    document.body.insertBefore(canvas,document.getElementById('controls'));
    ctx = canvas.getContext('2d');
    window.addEventListener('resize', () => { resetScene(); layout(); });
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(raf); raf = 0;
      if (!document.hidden && enabled && ready) {
        resetScene(); nextScene = performance.now()+firstSceneDelay();
        layout(); loop(performance.now());
      }
    });
    layout();
  }
  // Segments carry their own frame sequences, rather than translating still photos.
  function track(who) {
    let x = homes()[who], t = 0, dir = who?-1:1, elevation = 0;
    const segments = [];
    const api = {
      segments,
      hold(frames,ms,fps = 6,sheet = 0) {
        segments.push({t,d:ms,x0:x,x1:x,dir,frames:Array.isArray(frames)?frames:[frames],fps,sheet,elevation});
        t += ms; return api;
      },
      dance(frames,ms,to,lift=0) {
        const edge=screenMargin(who);
        to=Math.max(edge,Math.min(1-edge,to));
        segments.push({t,d:ms,x0:x,x1:to,dir,frames,fps:frames.length*1000/ms,sheet:duetReady?6:1,lift});
        t+=ms; x=to; return api;
      },
      act(frames,ms,fallback) {
        return api.hold(actingReady?frames:fallback,ms,frames.length*1000/ms,actingReady?7:0);
      },
      face(d) { dir = d; return api; },
      leap(to,height,ms) {
        dir=to>x?1:-1;
        segments.push({t,d:ms,x0:x,x1:to,dir,frames:WALK,fps:WALK.length*1000/ms,
          elevation,landing:height});
        t+=ms; x=to; elevation=height;
        return api;
      },
      go(to,pace=1) {
        const edge=screenMargin(who);
        to=Math.max(edge,Math.min(1-edge,to));
        if (Math.abs(to-x)*width<1) return api;
        const hops=Math.max(1,Math.ceil(Math.abs(to-x)*width/(sizes[who]*.75)));
        const duration = who?hops*520:Math.max(350,Math.abs(to-x)*34000/pace);
        const nextDirection = to>x ? 1 : -1;
        if (!who && dir!==nextDirection) {
          api.hold(harvest()?14:12,180);
        }
        dir = to>x ? 1 : -1;
        const fineWalk = !who && !harvest() && walkReady;
        segments.push({t,d:duration,x0:x,x1:to,dir,frames:fineWalk?WALK_FINE:WALK,
          fps:who?1000/65:(fineWalk?20:10)*pace,hop:!!who,hops,sheet:fineWalk?4:0});
        t += duration; x = to; return api;
      },
      dinnerWalk(to,carrying=false) {
        const distance=Math.abs(to-x)*width/sizes[0];
        const repeats=Math.max(1,Math.round(distance/.49));
        const d=Math.max(650,distance*2650);
        const detailed=carrying && thanksgivingArt.carryReady;
        const frames=detailed?CARRY:carrying?[4,5,6,7]:WALK;
        const sheet=detailed?CARRY_SHEET:carrying?TURKEY_SHEET:0;
        dir=to>x?1:-1;
        segments.push({t,d,x0:x,x1:to,dir,frames,sheet,fps:frames.length*repeats*1000/d});
        t+=d; x=to; return api;
      },
      home() { api.go(homes()[who]); dir = who?-1:1; return api; },
      get duration() { return t; }
    };
    return api;
  }
  // Each scene gives the animals separate cues and a distinct interaction.
  const SCENES = [
    ['snowball-takeover',(m,w) => {
      m.go(.23,1.35).face(1).act([0,1,1,2],850,[8,10,10,8]);
      const push = m.duration;
      m.act([3,2,0],650,[10,8,8]).act([8,12,0],1850,[11,12,8]).home();
      w.hold(8,push+900).go(.93).face(-1).hold([13,10,8],1000,3).home();
      return {kind:'ball',start:push-500,roll:push,duration:3100};
    }],
    ['snowflake-sneeze',(m,w) => {
      m.act([0,8,8,9,9],2150,[8,11,11,11,11])
        .act([10,10,11,12,0],1250,[10,9,8,12,8]);
      w.hold(8,2150).go(.83).face(1).hold([13,12,8],1100,3).home();
      return {kind:'flake',start:0,duration:2600};
    }],
    ['crossing-paths',(m,w) => {
      m.go(.43,1.45).act([0,12,14],1500,[8,12,11]).home();
      w.hold(8,1400).go(.53).face(-1).hold([13,10,8],1600,2).home();
    }],
    ['rabbit-lookout',(m,w)=>{
      w.go(.84).face(-1).hold([0,1,2,3],800,5,2).hold([4,4,5,6,6,7,5],2800,2.5,2)
        .hold([3,2,1,0],700,1000/175,2).home();
      m.hold(14,1250).go(.23).face(1).act([8,9,12,0],1800,[11,11,12,8]).home();
    }],
    ['rabbit-face-wash',(m,w)=>{
      w.hold(8,450).face(-1).hold([15,8,9,10,11,9,10,12,13,14,15],2750,4,2)
        .hold(8,1050).go(.84).home();
      m.hold(14,1900).act([0,12,12,13,14,0],2100,[8,12,12,11,12,8]).home();
    }],
    ['playful-follow',(m,w)=>{
      w.go(.55).face(1).hold([0,1,2,3,4,5,7,3,2,1,0],2200,5,2)
        .go(.76).face(-1).hold(13,650).home();
      m.hold(14,1150).go(.38,1.5).face(1).act([4,5,6,7],1100,[10,10,11,8])
        .go(.45,1.5).home();
    }],
    ['binky-and-bow',(m,w) => {
      w.go(.84).hold(WALK,520,1000/65,5).hold(8,1050,6,5)
        .hold([9,10,11,12,13,14,15],1750,4,5).home();
      m.hold(14,1300).face(1).act([0,4,5,5,6,7,0],2100,[8,10,10,10,11,8,8]).home();
    }],
    ['gift-box-surprise',(m,w)=>{
      const x=.49;
      m.hold(14,550).go(x-sizes[0]*.38/width,2.1).face(1)
        .act([0,1,1],800,[8,10,10]);
      const pop=m.duration;
      m.act([2,3,0,8,9,0],1600,[10,8,11,11,11,8]).hold(13,700).home();
      w.hold(8,900).go(x+sizes[1]*.58/width).face(-1).hold([10,8,11],Math.max(360,pop-w.duration+260),3)
        .hold(WALK,520,1000/65,playReady?5:0).hold([8,11,13,8],1420,3).home();
      return {kind:'gift',x,pop,exit:Math.max(m.duration,w.duration)-1150};
    },'gift'],
    ['lantern-cuddle',(m,w)=>{
      const spot=.235;
      const beside=spot+sizes[0]*.34/width;
      m.go(spot,1.65).face(1).act([4,5,7],780,[8,10,14]).hold(14,650);
      w.hold(8,1300).go(beside).face(-1).hold([10,8,14],1050,3);
      const settle=Math.max(m.duration,w.duration);
      if(m.duration<settle)m.hold(14,settle-m.duration);
      if(w.duration<settle)w.hold(14,settle-w.duration);
      m.hold(14,720).hold(15,2900).hold(14,940).home();
      w.hold(14,1500).hold(15,2550).hold(8,580).go(.46).home();
      return {kind:'lantern',x:spot-sizes[0]*.48/width,exit:Math.max(m.duration,w.duration)-1050};
    },'lantern'],
    ['snowbank-snuggle',(m,w)=>{
      const spot=Math.min(.85,1-screenMargin(0));
      const beside=spot-sizes[0]*.33/width;
      w.hold(8,500).go(beside).face(1).hold([8,11,9,14],1450,2.8);
      m.hold(14,330).go(spot,2.1).face(-1).act([0,4,5,7],1120,[8,10,10,14]);
      const settle=Math.max(m.duration,w.duration);
      if(w.duration<settle)w.hold(14,settle-w.duration);
      if(m.duration<settle)m.hold(14,settle-m.duration);
      m.hold(14,660).hold(15,2600).hold(14,900).home();
      w.hold(14,1140).hold(15,2400).hold(8,620).home();
    }],
    ['snowman-helper',(m,w)=>{
      const x=.59;
      w.go(x+sizes[1]*.63/width).face(-1).hold([8,10,11,10,8],1580,3.2);
      const nudge=w.duration-940;
      w.hold([0,1,2,3],820,5,2).hold([3,2,1,0],740,5.5,2).home();
      m.hold(14,800).go(x-sizes[0]*.38/width,2.05).face(1)
        .act([0,8,8,10,10,11,12,0],2030,[8,11,11,10,9,8,12,8]);
      const exit=m.duration;
      m.home();
      return {kind:'snowman',x,nudge,exit};
    },'snowman'],
    [DANCE,(m,w) => {
      const [left,right]=homes();
      // Millie starts the two-step. Winston watches, then makes his own entrance.
      m.face(1).hold([0,1,2,3],700,1000/175,3)
        .dance([0,1,2,2,3,0],1600,left+.05)
        .dance([3,4,5,5,6,7],1600,left)
        .dance([8,8,9,10,10,11],1700,left+.03,.07)
        .dance([12,13,14,14,15],1450,left+.045,.08)
        .dance([4,5,6,7,10,11],1750,left)
        .dance([0,1,2,3,13,14,15],1900,left,.06)
        .hold([3,2,1,0],800,5,3);
      w.face(-1).hold([8,12,13,8],1700,1000/425).hold([0,1,2,3],950,1000/237.5,3)
        .dance([0,1,2,3,4,5,6],1750,right-.06,.13)
        .dance([6,7,8,9,10,11],1600,right-.025)
        .dance([4,5,6,7,12,13,14],1750,right,.14)
        .dance([12,13,14,5,6,15],1550,right-.035,.12)
        .dance([10,11,12,9,12,15,15],2050,right)
        .hold([3,2,1,0],1150,1000/287.5,3);
    }]
  ];
  const THANKSGIVING_SCENES = [
    [PERCH,(m,w)=>{
      // Start beside the pumpkin and land on its shoulder, clear of the stem.
      const ledge=PUMPKIN_X-sizes[1]*.08/width;
      const beside=Math.min(.955,PUMPKIN_X+sizes[1]*.74/width);
      w.go(beside).face(-1).hold([8,10,10,11],1500,3)
        .leap(ledge,PUMPKIN_HEIGHT*.77,800).hold([8,11,8,9,8,11,8],3650,2)
        .leap(beside,0,800).home();
      m.hold(8,1400).go(.24,1.4).face(1).hold([14,11,11,12,14],2340,2).home();
    },'pumpkin'],
    ['harvest-cuddle',(m,w)=>{
      const besideMillie=homes()[0]+sizes[0]*.29/width;
      w.hold(8,400).go(besideMillie).face(-1).hold([10,10,8],800,4);
      const cuddle=w.duration;
      w.hold([14,14,15,15,15,14,8],3950,1.8).home();
      m.hold(8,700).hold([10,11,8],cuddle-340,1.2)
        .hold(15,2950).hold([9,8],700,2.8);
    }],
    ['leaf-chase',(m,w)=>{
      m.hold(8,450).go(.34,1.4).face(1).hold([10,13,12,11,14],1500,3).home();
      w.hold(8,1800).go(.59).hold([10,11,12,11,8],1150,4).go(.68).face(-1).hold(8,650).home();
      return {kind:'leaf',start:200,duration:4200,x0:.23,x1:.66};
    }],
    ['pilgrim-greeting',(m,w)=>{
      m.go(.28,1.25).face(1).hold([14,12,12,13,14],1700,3).home();
      w.hold(8,1700).go(.63).face(-1).hold([11,12,12,8],1400,3).home();
    }],
    [HIDE,(m,w)=>{
      const beside=PUMPKIN_X-sizes[1]*.55/width;
      w.go(beside).face(1).hold(10,410).go(PUMPKIN_X);
      const hiding=w.duration;
      w.face(-1).hold([14,10,14,11,12,12,8],2600,2.7);
      const revealed=w.duration;
      w.go(beside-sizes[1]*.20/width).face(1).hold([8,11,8],1000,3).home();
      m.hold(8,680).go(.30,1.4).face(1).hold([14,10,11,14],1700,2.5).home();
      return {kind:'hide',from:hiding,until:revealed+520};
    },'pumpkin'],
    ['windblown-hat',(m,w)=>{
      m.hold([8,11,11],1000,3).hold([11,12,10,14],1100,4).hold(8,1100);
      w.hold(8,960).go(.83).face(-1).hold([11,13,13,13,8],1550,3).home();
      return {kind:'leaf',start:0,duration:2000,x0:.125,x1:.35};
    }],
    ['orchard-parade',(m,w)=>{
      w.go(.67).face(-1).hold([8,11,12,8],1050,4).go(.53).face(1).hold(11,500).home();
      m.hold(8,800).go(.38,1.35).face(1).hold([13,13,12,14],1250,3).home();
    }],
    [TURKEY,(m,w)=>{
      const mealX=.50;
      const pickup=mealX+sizes[0]*.29/width;
      m.hold([8,11,14,11],1250,3.2).dinnerWalk(pickup).face(-1).hold([14,10],560,3.6);
      // The roast is part of the drawn poses from the instant she closes her mouth.
      const grab=m.duration;
      m.hold([1,2,3],780,3.85,TURKEY_SHEET)
        .dinnerWalk(homes()[0],true)
        .hold(3,480,1,TURKEY_SHEET)
        .hold(8,520,1,TURKEY_SHEET).hold(9,1350,1,TURKEY_SHEET)
        .hold(10,850,1,TURKEY_SHEET).hold(11,3650,1,TURKEY_SHEET)
        .hold(12,940,1,TURKEY_SHEET).hold(13,3850,1,TURKEY_SHEET)
        .hold(14,900,1,TURKEY_SHEET).hold(15,1300,1,TURKEY_SHEET);
      w.hold([8,11,12,11,8],2500,2).go(.78).face(-1)
        .hold([11,8,9,8],2950,2.4).hold([13,8],1300,1.5).home();
      return {kind:'turkey',x:mealX,grab};
    },'turkey']
  ];
  function startScene(now) {
    const forced = Q.get('xscene');
    const available = harvest()
      ? THANKSGIVING_SCENES.filter(([, ,prop])=>!prop || thanksgivingArt[prop+'Ready'])
      : SCENES.filter(s => (s[0] !== DANCE || danceReady) &&
      (s[0] !== 'binky-and-bow' || playReady) &&
      (!['rabbit-lookout','rabbit-face-wash','playful-follow','snowman-helper'].includes(s[0]) || behaviorReady) &&
      (!s[2] || winterPropReady[s[2]]));
    if (demoScene && !harvest() && forced===DANCE && dancePending) return;
    if (demoScene && !harvest() && SCENES.some(([name,,prop])=>name===forced && prop && winterPropReady[prop]===undefined)) return;
    if (demoScene && harvest() &&
        THANKSGIVING_SCENES.some(([name,,prop])=>name===forced && prop && thanksgivingArt[prop+'Ready']===undefined)) return;
    const followsPerch = harvest() && pumpkin && !pumpkin.exit;
    const regular = available.filter(([name])=>name!==DANCE && name!==HIDE);
    const choices = regular.filter(s=>!recent.includes(s[0]));
    const pool = choices.length ? choices : regular.filter(s=>s[0]!==recent[recent.length-1]);
    const selected = available.find(([name])=>name===(followsPerch?HIDE:forced)) ||
      (!harvest() && danceReady && scenesUntilDance<=0 && !recent.includes(DANCE)
        ? available.find(s=>s[0]===DANCE)
        : pool[Math.floor(Math.random()*pool.length)]);
    if (!harvest()) {
      if (selected[0]===DANCE) scenesUntilDance=6+Math.floor(Math.random()*3);
      else scenesUntilDance--;
    }
    if (selected[0]===PERCH || selected[0]===HIDE) {
      pumpkin ??= {enter:now};
    }
    const m = track(0), w = track(1);
    const prop = selected[1](m,w);
    m.face(1).hold(harvest()?8:14,500); w.face(-1).hold(8,500);
    scene = {name:selected[0],start:now,tracks:[m.segments,w.segments],duration:Math.max(m.duration,w.duration),prop};
    if (selected[0]===HIDE) pumpkin.exit=now+scene.duration;
    canvas.dataset.scene = selected[0];
    recent.push(selected[0]); if (recent.length>6) recent.shift();
    nextScene = now+Math.max(scene.duration+10000,rnd(55000,85000)*fast);
  }
  function sample(who,now) {
    const home = homes()[who];
    const idleFrame = who || harvest() ? 8 : 14;
    // A small, foot-anchored breath keeps the resting pose alive in quiet modes.
    const breath = (1-Math.cos(now/(who?4300:5600)*2*Math.PI))/2;
    const base = {x:home,dir:who?-1:1,frame:idleFrame,hop:0,stretch:1+.018*breath};
    if (sleeping) { base.frame = harvest()&&!who ? 9 : 15; return base; }
    if (state !== 'ok') return base;
    if (scene) {
      const elapsed = now-scene.start;
      const seg = scene.tracks[who].find(s => elapsed>=s.t && elapsed<s.t+s.d);
      if (seg) {
        const age = elapsed-seg.t, index = Math.floor(age*seg.fps/1000)%seg.frames.length;
        const phase=(age%520)/520, air=Math.max(0,Math.min(1,(phase-.13)/.65));
        const stride=air*air*(3-2*air);
        const u=Math.min(1,age/seg.d);
        if (seg.landing!==undefined) {
          const travel=ease(u);
          const lift=seg.elevation+(seg.landing-seg.elevation)*travel+Math.sin(u*Math.PI)*.23;
          return {x:seg.x0+(seg.x1-seg.x0)*travel,dir:seg.dir,frame:seg.frames[index],hop:lift*sizes[who]};
        }
        const progress=seg.hop?(Math.floor(age/520)+stride)/seg.hops:seg.lift!==undefined?u*u*(3-2*u):u;
        const frame=seg.frames[index];
        const chewing=seg.sheet===TURKEY_SHEET && (frame===11 || frame===13);
        return {x:seg.x0+(seg.x1-seg.x0)*progress,dir:seg.dir,
          frame,sheet:seg.sheet||0,stretch:chewing?1-.014*Math.sin(age/260*Math.PI)**2:1,
          hop:seg.hop ? Math.sin(air*Math.PI)*sizes[who]*.23 :
            seg.sheet===5 && seg.frames.length===8 && seg.frames[0]===0
              ? Math.sin(air*Math.PI)*sizes[who]*.28 :
                ((seg.elevation||0)+(seg.lift||0)*Math.sin(u*Math.PI))*sizes[who]};
      }
    }
    if (who && (readingUntil>now || (now+2500)%12000<850)) base.frame = 11;
    else if ((now+who*3100)%9200<220) base.frame = who||harvest()?9:15;
    return base;
  }
  const sheetNames=['original','dance','behavior','rise','walk','play','dance','acting','turkey','turkey-walk'];
  function paint(who,s) {
    const image=harvest()?(s.sheet===CARRY_SHEET?thanksgivingArt.carry:s.sheet===TURKEY_SHEET?thanksgivingArt.dinner:thanksgivingArt.sheets[who]):[assets[who],danceAssets[who],rabbitBehaviors[0],riseAssets[who],extras[0],extras[1],
      duetAssets[who],actingAssets[0]][s.sheet||0];
    const size=sizes[who],tileW=image.naturalWidth/4,tileH=image.naturalHeight/4;
    ctx.save();
    try {
      ctx.translate(s.x*width,floor-s.hop);
      ctx.scale(s.dir,s.stretch||1);
      // The sprite's foot baseline is at 90% of its tile.
      ctx.drawImage(image,(s.frame%4)*tileW,Math.floor(s.frame/4)*tileH,tileW,tileH,-size/2,-size*.9,size,size);
    } finally {
      ctx.restore();
    }
  }
  function paintPumpkin(now,foreground) {
    if(!pumpkin)return;
    const age=now-(scene?.start??now);
    const hidesRabbit=scene?.prop?.kind==='hide' && age>=scene.prop.from && age<scene.prop.until;
    if(Boolean(hidesRabbit)!==foreground)return;
    const image=thanksgivingArt.pumpkin;
    const h=sizes[1]*PUMPKIN_HEIGHT, w=h*image.naturalWidth/image.naturalHeight;
    const edge=width+Math.hypot(w,h)/2;
    const fromEdge=pumpkin.exit && now>=pumpkin.exit
      ? Math.min(1,(now-pumpkin.exit)/PUMPKIN_ROLL)
      : Math.max(0,1-(now-pumpkin.enter)/PUMPKIN_ROLL);
    const distance=(edge-PUMPKIN_X*width)*ease(fromEdge);
    const angle=distance/((w+h)/4);
    const radius=Math.hypot(w/2*Math.sin(angle),h/2*Math.cos(angle));
    ctx.save();
    ctx.translate(PUMPKIN_X*width+distance,floor-radius);
    ctx.rotate(angle);
    ctx.drawImage(image,-w/2,-h/2,w,h);
    ctx.restore();
  }
  function paintHarvestProp(now) {
    const prop=scene?.prop;
    if(!prop)return;
    const age=now-scene.start;
    if(prop.kind==='turkey' && age<prop.grab){
      const image=thanksgivingArt.turkey;
      const w=sizes[0]*.32, h=w*image.naturalHeight/image.naturalWidth;
      const t=Math.min(1,age/1030);
      const air=(1-t*t)*(floor+h);
      const bounce=age>1030 && age<1440 ? Math.sin((age-1030)/410*Math.PI)*h*.28 : 0;
      ctx.save();
      ctx.translate(prop.x*width,floor-h/2-air-bounce);
      ctx.rotate(Math.sin(t*Math.PI)*.7);
      ctx.scale(-1,1);
      ctx.drawImage(image,-w/2,-h/2,w,h);
      ctx.restore();
      return;
    }
    if(prop.kind!=='leaf' || !thanksgivingArt.leafReady)return;
    const u=(age-(prop.start||0))/prop.duration;
    if(u<0 || u>1)return;
    const image=thanksgivingArt.leaf;
    const size=Math.max(9,height*.024);
    const x=(prop.x0+(prop.x1-prop.x0)*u+Math.sin(u*3*Math.PI)*.016)*width;
    ctx.save();
    ctx.globalAlpha=Math.min(1,u*14,(1-u)*12);
    ctx.translate(x,floor-height*(.43-.4*u));
    ctx.rotate(Math.sin(u*4*Math.PI)*.7+u*2.2);
    ctx.drawImage(image,-size/2,-size/2,size,size);
    ctx.restore();
  }
  function paintWinterAsset(image,x,ground,w,angle=0) {
    const h=w*image.naturalHeight/image.naturalWidth;
    ctx.save();
    ctx.translate(x,ground);
    ctx.rotate(angle);
    ctx.drawImage(image,-w/2,-h,w,h);
    ctx.restore();
  }
  function paintWinterProp(now) {
    const prop=scene?.prop;
    if(!prop)return;
    const age=now-scene.start;
    const x=prop.x*width;
    const unit=sizes[1];
    if(prop.kind==='gift'){
      const enter=progress(age,0,870);
      const leave=progress(age,prop.exit,1150);
      const lidPop=progress(age,prop.pop,720);
      const w=unit*.77;
      const ground=floor-(1-enter**2)*(floor+w)-Math.sin(progress(age,870,340)*Math.PI)*w*.10;
      const slide=ease(leave)*(width-x+w);
      paintWinterAsset(giftBox,x+slide,ground,w,Math.sin(enter*Math.PI)*.13);
      const lidX=x+slide+ease(lidPop)*w*.57;
      const lidHeight=w*(.60+Math.sin(Math.PI*lidPop)*.86-.60*ease(lidPop));
      paintWinterAsset(giftLid,lidX,ground-lidHeight,w*1.03,-.36*Math.sin(Math.PI*lidPop)+.18*ease(lidPop));
      if(lidPop>0 && lidPop<1){
        ctx.save();
        ctx.globalAlpha=(1-lidPop)*.85;
        ctx.fillStyle='#ffda8a';
        for(let i=-2;i<=2;i++){
          ctx.beginPath();
          ctx.arc(x+i*w*lidPop*.36,ground-w*(.62+Math.sin(lidPop*Math.PI*.77)*.78)+Math.abs(i)*4,Math.max(1,w*.025),0,2*Math.PI);
          ctx.fill();
        }
        ctx.restore();
      }
    }else if(prop.kind==='lantern'){
      const arrive=ease(progress(age,0,1300));
      const leave=ease(progress(age,prop.exit,1050));
      const w=unit*.43;
      const lampX=x-(1-arrive+leave)*(x+w);
      const radius=unit*.48;
      const glow=ctx.createRadialGradient(lampX,floor-w*.5,0,lampX,floor-w*.5,radius);
      const light=.18+.035*Math.sin(age/160)+.015*Math.sin(age/71);
      glow.addColorStop(0,`rgba(255,190,102,${light})`);
      glow.addColorStop(1,'rgba(255,190,102,0)');
      ctx.fillStyle=glow;
      ctx.fillRect(lampX-radius,floor-w*.5-radius,radius*2,radius*2);
      paintWinterAsset(lantern,lampX,floor,w,-.10*Math.sin(arrive*Math.PI));
    }else if(prop.kind==='snowman'){
      const arrive=ease(progress(age,0,1550));
      const leave=progress(age,prop.exit,1320);
      const wobble=progress(age,prop.nudge,900);
      const w=unit*.84;
      const slide=(1-arrive+ease(leave))*(width-x+w);
      const tilt=Math.sin(wobble*Math.PI*4)*(1-wobble)*.24;
      const lift=Math.sin(leave*Math.PI)*w*.45;
      paintWinterAsset(snowman,x+slide,floor-lift,w,tilt+leave*.67-.11*Math.sin(Math.PI*arrive));
    }
  }
  function paintProp(now) {
    const prop=scene?.prop;
    if(!prop || (prop.kind!=='ball' && prop.kind!=='flake'))return;
    const elapsed=now-scene.start;
    if(elapsed<prop.start || elapsed>prop.start+prop.duration)return;
    const u=(elapsed-prop.start)/prop.duration;
    let x,y,radius;
    if(prop.kind==='ball'){
      const rolled=Math.max(0,Math.min(1,(elapsed-prop.roll)/2100));
      x=(.34+.49*(1-(1-rolled)**2))*width;
      radius=Math.max(4,Math.min(12,height*.017));
      y=floor-radius-Math.abs(Math.sin(rolled*3*Math.PI))*(1-rolled)*radius;
    }else{
      x=(.23+Math.sin(u*2*Math.PI)*.022)*width;
      y=floor-height*(.47-.27*u);
      radius=Math.max(2.5,Math.min(5,height*.008));
    }
    ctx.save();
    ctx.globalAlpha=Math.min(1,u*12,(1-u)*10);
    ctx.beginPath();
    ctx.arc(x,y,radius,0,2*Math.PI);
    ctx.fillStyle='#c9ddf2';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x-radius*.25,y-radius*.26,radius*.52,0,2*Math.PI);
    ctx.fillStyle='#eef6ff';
    ctx.fill();
    ctx.restore();
  }
  function draw(now) {
    ctx.clearRect(0,0,width,height);
    if (!enabled || !ready) return;
    // Use the live DOM boxes, including the existing slow burn-in drift/pulse.
    // Refresh at most once per second, keeping the tablet's drawing cost low.
    if (now-lastBounds>1000) { layoutBounds(); lastBounds = now; }
    // Reading and bedtime states select poses, without fading the animals.
    ctx.globalAlpha = 1;
    if (harvest()) { paintPumpkin(now,false); paintHarvestProp(now); }
    else paintWinterProp(now);
    for (let who=0;who<2;who++) {
      const s=sample(who,now);
      paint(who,s);
      canvas.dataset[who?'winstonFrame':'millieFrame']=String(s.frame);
      canvas.dataset[who?'winstonSheet':'millieSheet']=sheetNames[s.sheet||0];
    }
    if (harvest()) paintPumpkin(now,true);
    else paintProp(now);
    // Keep the chart, header and controls clear while animals cross the digits.
    ctx.save();
    ctx.globalCompositeOperation='destination-out';
    protectedRects.forEach(r => ctx.fillRect(r.x,r.y,r.w,r.h));
    ctx.restore();
  }
  let lastBounds=0;
  function layoutBounds() {
    protectedRects=[
      box('chartwrap',2),box('clock',8),box('status',8),box('controls',8)
    ].filter(Boolean);
    floor=box('chartwrap').y-3;
    // Lock scale to viewport geometry, never to the pulsing number's bounds.
    const headroom=Math.max(12,floor-Math.max(...protectedRects.slice(1,3).map(r=>r.y+r.h))-12);
    const dogClearance=harvest()?.84:.95;
    const rabbitClearance=harvest()?1.60:1.11;
    sizes=[Math.min(height*.56,width*.38,headroom/dogClearance),Math.min(height*.221,width*.195,headroom/rabbitClearance)];
    homePositions=width<height?[.20,.85]:[.16,.90];
    // Keep the full larger silhouette within the screen edges.
    homePositions[0]=screenMargin(0);
    homePositions[1]=Math.min(homePositions[1],1-screenMargin(1));
  }
  function loop(now) {
    raf=0;
    if (!enabled || document.hidden || !ready) return;
    const mode=sleeping?'night':state;
    if (lastMode!==mode) {
      lastMode=mode; resetScene(); nextScene=now+firstSceneDelay();
    }
    if (!sleeping && state==='ok') {
      if (pumpkin?.exit && now>=pumpkin.exit+PUMPKIN_ROLL) pumpkin=null;
      if (scene && now-scene.start>scene.duration) { scene=null; canvas.dataset.scene='rest'; }
      if (!scene && now>=nextScene) startScene(now);
    }
    if (now-lastDraw>=40) { draw(now); lastDraw=now; }
    raf=requestAnimationFrame(loop);
  }
  async function setEnabled(value,themeId='christmas') {
    enabled=!!value; const token=++generation;
    cancelAnimationFrame(raf); raf=0;
    if (!enabled) {
      if (canvas) { canvas.style.display='none'; ctx.clearRect(0,0,width,height); }
      resetScene(); return;
    }
    init();
    if (activeTheme!==themeId) {
      activeTheme=themeId;
      canvas.style.display='none';
      ctx.clearRect(0,0,width,height);
      delete canvas.dataset.scene;
      recent=[];
    }
    const available=(await (harvest()?loadThanksgiving():loaded)).every(Boolean);
    if (!enabled || token!==generation) return;
    ready=available;
    // Failed decorative assets never interrupt glucose display or polling.
    if (!ready) { canvas.style.display='none'; return; }
    canvas.style.display='block'; layout(); resetScene(); lastMode='';
    loop(performance.now());
  }
  function reading(o) {
    const previous=state;
    state=!o?'none':o.stale?'stale':o.v<o.low?'low':'ok';
    if (state!=='ok') { resetScene(); readingUntil=0; }
    else if (o.fresh && previous==='ok' && !scene) readingUntil=performance.now()+1800;
  }
  return {setEnabled,reading,sceneNames:SCENES.map(s=>s[0]),thanksgivingSceneNames:THANKSGIVING_SCENES.map(s=>s[0])};
})();
