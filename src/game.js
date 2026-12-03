import { distance, enemyStats, normalized, tokensForLevel, progressPercent, swordHits } from './logic.js';

const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const arena = $('arena'), overlay = $('overlay'), intro = $('intro'), modal = $('modal');
const isTouch = matchMedia('(pointer: coarse)').matches;
let width = 0, height = 0, dpr = 1, state = 'intro', player, enemies, particles, pickups;
let wave, kills, tokens, progress, level, spawnTimer, lastTime = 0, announceTimer = 0, flash = 0;
let keys = new Set(), joystick = {x: 0, y: 0}, audio;
let best = 0;
try { best = Number(localStorage.getItem('calino-best')) || 0; } catch {}

function sound(freq, duration = .08, type = 'square', volume = .025) {
  if (!audio) return;
  try {
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.type = type; oscillator.frequency.setValueAtTime(freq, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(freq * .6, 40), audio.currentTime + duration);
    gain.gain.setValueAtTime(volume, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + duration);
  } catch {}
}
function resize() {
  const rect = arena.getBoundingClientRect(); width = rect.width; height = rect.height; dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();
function setStatus(text) { $('status').textContent = text; }
function updateHud() {
  $('health-text').textContent = `${Math.ceil(player.health)} / 100`;
  $('health-bar').style.width = `${player.health}%`;
  $('health-bar').style.background = player.health < 30 ? '#f06b4d' : '#d3ed5a';
  $('wave').textContent = String(wave).padStart(2, '0'); $('level').textContent = level;
  $('kills').textContent = String(kills).padStart(3, '0'); $('best').textContent = String(best).padStart(3, '0');
  $('tokens').textContent = tokens;
  const percent = progressPercent(progress, level);
  $('xp-text').textContent = `${percent}%`; $('xp-bar').style.width = `${percent}%`;
}
function announce(text) { $('announcement').textContent = text; $('announcement').classList.remove('hidden'); announceTimer = 2; }
function play() {
  state = 'playing'; overlay.classList.add('hidden'); $('pause').classList.remove('hidden');
  if (isTouch) $('mobile-controls').classList.remove('hidden'); setStatus('ОРДА ПРИБЛИЖАЕТСЯ'); updateHud(); lastTime = performance.now();
}
function startGame() {
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
  player = {x: 0, y: 0, health: 100, speed: 185, damage: 2, swordCount: 2, swordSpeed: 2.4, swordAngle: 0, facing: 0, invincible: 0};
  enemies = []; particles = []; pickups = []; wave = 1; kills = 0; tokens = 0; progress = 0; level = 1; spawnTimer = .5; flash = 0;
  keys.clear(); resetJoy(); $('hud').classList.remove('hidden'); $('xp-hud').classList.remove('hidden'); intro.classList.add('hidden'); modal.classList.add('hidden');
  play(); announce('ВОЛНА 01');
}
function showModal(html, status) {
  overlay.classList.remove('hidden'); intro.classList.add('hidden'); modal.classList.remove('hidden'); modal.innerHTML = html;
  $('pause').classList.add('hidden'); $('mobile-controls').classList.add('hidden'); keys.clear(); resetJoy(); setStatus(status);
}
function upgrade() {
  state = 'upgrade'; sound(500, .2, 'triangle');
  showModal(`<div class="eyebrow"><span></span> ШКАЛА ЗАПОЛНЕНА <span></span></div><h2>УЛУЧШИ <em>МЕЧИ.</em></h2><p>Токены зомби дали тебе новый уровень.<br>Выбери одно улучшение.</p><div class="upgrade-list"><button class="upgrade" data-upgrade="count"><b>⚔</b><strong>ЕЩЁ МЕЧ</strong><small>+1 меч вокруг тебя</small></button><button class="upgrade" data-upgrade="damage"><b>✳</b><strong>СИЛА</strong><small>+1 к урону мечей</small></button><button class="upgrade" data-upgrade="speed"><b>↗</b><strong>СКОРОСТЬ</strong><small>Мечи вращаются быстрее</small></button></div>`, 'ВЫБЕРИ УЛУЧШЕНИЕ');
  modal.querySelectorAll('[data-upgrade]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.upgrade === 'count') player.swordCount++;
    if (button.dataset.upgrade === 'damage') player.damage++;
    if (button.dataset.upgrade === 'speed') player.swordSpeed *= 1.25;
    progress -= tokensForLevel(level); level++; updateHud();
    if (progress >= tokensForLevel(level)) upgrade(); else play();
  }));
}
function gameOver() {
  state = 'gameover'; sound(100, .5, 'sawtooth', .05);
  const newBest = kills > best; if (newBest) { best = kills; try { localStorage.setItem('calino-best', String(best)); } catch {} }
  updateHud();
  showModal(`<div class="eyebrow"><span></span> КОНЕЦ ПУТИ <span></span></div><h2>НОЧЬ <em>ПОБЕДИЛА.</em></h2><p>Волна: ${wave} &nbsp; / &nbsp; Уничтожено: ${kills}<br>Токены: ${tokens} &nbsp; / &nbsp; Уровень: ${level}<br>${newBest ? 'НОВЫЙ РЕКОРД!' : `Твой рекорд: ${best}`}</p><button class="primary" id="restart"><span>ПОПРОБОВАТЬ ЕЩЁ</span><b>↗</b></button>`, 'СИГНАЛ ПОТЕРЯН');
  $('restart').addEventListener('click', startGame);
}
function togglePause() {
  if (state === 'playing') {
    state = 'paused'; showModal('<div class="eyebrow"><span></span> ПЕРЕДЫШКА <span></span></div><h2>ИГРА <em>НА ПАУЗЕ.</em></h2><p>Они подождут. Наверное.</p><button class="primary" id="resume"><span>ПРОДОЛЖИТЬ</span><b>↗</b></button>', 'ПАУЗА');
    $('resume').addEventListener('click', play);
  } else if (state === 'paused') play();
}
$('start').addEventListener('click', startGame); $('pause').addEventListener('click', togglePause);
window.addEventListener('keydown', e => { if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); keys.add(e.key.toLowerCase()); if (e.key === 'Escape' && !e.repeat) togglePause(); });
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); if (state === 'playing') togglePause(); });
const joy = $('joystick');
function moveJoy(e) { const r = joy.getBoundingClientRect(), x = e.clientX-(r.left+r.width/2), y = e.clientY-(r.top+r.height/2), len = Math.hypot(x,y), max = r.width*.32, scale = len > max ? max/len : 1; joystick = {x:x*scale/max,y:y*scale/max}; $('stick').style.transform = `translate(${x*scale}px, ${y*scale}px)`; }
joy.addEventListener('pointerdown', e => { joy.setPointerCapture(e.pointerId); moveJoy(e); }); joy.addEventListener('pointermove', e => { if (joy.hasPointerCapture(e.pointerId)) moveJoy(e); });
function resetJoy() { joystick = {x:0,y:0}; $('stick').style.transform = ''; }
joy.addEventListener('pointerup', resetJoy); joy.addEventListener('pointercancel', resetJoy);

function spawnEnemy() {
  // Spawn just beyond the current viewport; coordinates remain in the open world.
  const side = Math.floor(Math.random()*4), margin = 40;
  const x = player.x + (side === 0 ? -width/2-margin : side === 1 ? width/2+margin : (Math.random()-.5)*(width+margin*2));
  const y = player.y + (side === 2 ? -height/2-margin : side === 3 ? height/2+margin : (Math.random()-.5)*(height+margin*2));
  const roll = Math.random(), kind = wave >= 3 && roll < .16 ? 'brute' : wave >= 2 && roll < .4 ? 'fast' : 'normal';
  const stats = enemyStats(wave, kind); enemies.push({x,y,kind,...stats,hit:0,hitCooldown:0});
}
function burst(x,y,color,count=7) { for (let i=0;i<count;i++) { const a=Math.random()*Math.PI*2, speed=30+Math.random()*100; particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.25+Math.random()*.35,color,size:2+Math.random()*3}); } }
function update(dt) {
  const dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0)-(keys.has('a') || keys.has('arrowleft') ? 1 : 0) + joystick.x;
  const dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0)-(keys.has('w') || keys.has('arrowup') ? 1 : 0) + joystick.y;
  const dir = normalized(dx,dy), magnitude = Math.min(1,Math.hypot(dx,dy));
  player.x += dir.x*player.speed*dt*magnitude; player.y += dir.y*player.speed*dt*magnitude;
  if (magnitude > .05) player.facing = Math.atan2(dy,dx);
  player.swordAngle = (player.swordAngle + player.swordSpeed*dt) % (Math.PI*2);
  player.invincible=Math.max(0,player.invincible-dt); spawnTimer-=dt; flash=Math.max(0,flash-dt);
  if (spawnTimer<=0 && enemies.length<140) { spawnEnemy(); spawnTimer=Math.max(.28,1.15-wave*.035); }
  for (const e of enemies) {
    const direction=normalized(player.x-e.x,player.y-e.y); e.x+=direction.x*e.speed*dt; e.y+=direction.y*e.speed*dt;
    e.hit=Math.max(0,e.hit-dt); e.hitCooldown=Math.max(0,e.hitCooldown-dt);
    if (e.hitCooldown<=0) {
      for (let i=0;i<player.swordCount;i++) {
        const angle=player.swordAngle + i*Math.PI*2/player.swordCount;
        if (!swordHits(e,player,angle)) continue;
        e.health-=player.damage; e.hit=.12; e.hitCooldown=.4; burst(e.x,e.y,'#b1c787',5); sound(260,.05,'triangle',.018);
        if (e.health<=0) {
          e.dead=true; kills++; tokens++; progress++; burst(e.x,e.y,'#c9e78b',12);
          if (Math.random()<.13) pickups.push({x:e.x,y:e.y,life:25});
          const nextWave = 1 + Math.floor(kills / 12);
          if (nextWave > wave) { wave = nextWave; announce(`ВОЛНА ${String(wave).padStart(2,'0')}`); }
          updateHud();
        }
        break;
      }
    }
    if (!e.dead && distance(e,player)<e.radius+12 && player.invincible<=0) {
      player.health=Math.max(0,player.health-(e.kind==='brute'?22:12)); player.invincible=.65; flash=.13;
      burst(player.x,player.y,'#f06b4d',10); sound(95,.2,'sawtooth',.04); updateHud(); if (player.health<=0) { gameOver(); return; }
    }
  }
  for (const p of particles) { p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt; }
  for (const p of pickups) { p.life-=dt; if (distance(p,player)<23) { player.health=Math.min(100,player.health+20);p.life=0;burst(p.x,p.y,'#d3ed5a',12);sound(600,.15,'triangle');updateHud(); } }
  const maxDistance = Math.max(width,height)*2+1200;
  enemies=enemies.filter(e=>!e.dead && distance(e,player)<maxDistance); particles=particles.filter(p=>p.life>0); pickups=pickups.filter(p=>p.life>0);
  if (announceTimer>0) { announceTimer-=dt; if (announceTimer<=0) $('announcement').classList.add('hidden'); }
  if (progress>=tokensForLevel(level)) upgrade();
}
// Fixed world tiles give the camera a seamless, unbounded landscape in every direction.
function drawBackground() {
  const px=player?.x || 0, py=player?.y || 0, size=160;
  ctx.fillStyle='#253229'; ctx.fillRect(0,0,width,height);
  const startX=Math.floor((px-width/2)/size), endX=Math.ceil((px+width/2)/size);
  const startY=Math.floor((py-height/2)/size), endY=Math.ceil((py+height/2)/size);
  for(let gx=startX;gx<=endX;gx++) for(let gy=startY;gy<=endY;gy++) {
    const x=gx*size-px+width/2, y=gy*size-py+height/2;
    const road=((gx%5)+5)%5===0 || ((gy%5)+5)%5===0;
    ctx.fillStyle=road?'#303d32':((gx+gy)%2?'#29372b':'#27342a'); ctx.fillRect(x,y,size+1,size+1);
    ctx.strokeStyle=road?'#53604a55':'#3b493455';ctx.lineWidth=1;ctx.strokeRect(x,y,size,size);
    const seed=Math.abs((gx*73856093 ^ gy*19349663) | 0);
    ctx.fillStyle=road?'#88957844':'#84966a50';
    for(let i=0;i<5;i++)ctx.fillRect(x+(seed*(i+3)%140)+10,y+((seed>>i)%140+140)%140+10,2+i%3,2);
    if(road && ((gx+gy)%2===0)) { ctx.strokeStyle='#a1a88555';ctx.setLineDash([18,18]);ctx.beginPath();if(((gx%5)+5)%5===0){ctx.moveTo(x+80,y);ctx.lineTo(x+80,y+size);}else{ctx.moveTo(x,y+80);ctx.lineTo(x+size,y+80);}ctx.stroke();ctx.setLineDash([]); }
    if(!road && seed%3===0) {ctx.fillStyle='#1b2a1fb0';ctx.beginPath();ctx.arc(x+50+seed%60,y+45+(seed>>3)%60,12+seed%15,0,Math.PI*2);ctx.fill();}
  }
  const gradient=ctx.createRadialGradient(width/2,height/2,Math.min(width,height)*.2,width/2,height/2,Math.max(width,height)*.7);gradient.addColorStop(0,'#00000000');gradient.addColorStop(1,'#07100a99');ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
}
function drawSword(angle) {
  ctx.save(); ctx.rotate(angle); ctx.shadowColor='#c8f9b6';ctx.shadowBlur=12;
  ctx.fillStyle='#d6f0d0';ctx.beginPath();ctx.moveTo(49,-4);ctx.lineTo(76,-4);ctx.lineTo(87,0);ctx.lineTo(76,4);ctx.lineTo(49,4);ctx.closePath();ctx.fill();
  ctx.shadowBlur=0;ctx.fillStyle='#91b6a1';ctx.fillRect(53,0,27,2);ctx.fillStyle='#d5e861';ctx.fillRect(47,-8,4,16);ctx.fillStyle='#4d6041';ctx.fillRect(40,-2,8,4);ctx.fillStyle='#d5e861';ctx.fillRect(38,-3,3,6);ctx.restore();
}
function draw() {
  drawBackground(); if (!player) return;
  ctx.save();ctx.translate(width/2-player.x,height/2-player.y);
  for(const p of pickups){ctx.fillStyle='#d3ed5a';ctx.shadowColor='#d3ed5a';ctx.shadowBlur=15;ctx.fillRect(p.x-9,p.y-9,18,18);ctx.shadowBlur=0;ctx.fillStyle='#233322';ctx.fillRect(p.x-2,p.y-6,4,12);ctx.fillRect(p.x-6,p.y-2,12,4);}
  for(const e of enemies){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(Math.atan2(player.y-e.y,player.x-e.x));ctx.fillStyle='#0a150dcc';ctx.beginPath();ctx.ellipse(3,5,e.radius+4,e.radius*.8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=e.hit?'#eaf4bd':e.kind==='brute'?'#566849':e.kind==='fast'?'#87966a':'#70825c';ctx.beginPath();ctx.ellipse(0,0,e.radius,e.radius*.82,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#495943';ctx.beginPath();ctx.arc(3,0,e.radius*.55,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d0e68a';ctx.fillRect(e.radius*.5,-e.radius*.42,3,3);ctx.fillRect(e.radius*.5,e.radius*.25,3,3);ctx.fillStyle='#7c8f63';ctx.fillRect(-2,-e.radius-3,11,5);ctx.fillRect(-2,e.radius-2,11,5);ctx.restore();}
  ctx.save();ctx.translate(player.x,player.y);
  ctx.strokeStyle='#b5e5bd33';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,65,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<player.swordCount;i++)drawSword(player.swordAngle+i*Math.PI*2/player.swordCount);
  ctx.rotate(player.facing);ctx.fillStyle='#09150bb0';ctx.beginPath();ctx.ellipse(3,5,19,15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=player.invincible>0?'#eff8d5':'#c6d19f';ctx.fillRect(-6,-16,14,8);ctx.fillRect(-6,8,14,8);ctx.fillStyle='#667654';ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#b5c291';ctx.beginPath();ctx.arc(2,0,8,0,Math.PI*2);ctx.fill();ctx.restore();
  for(const p of particles){ctx.globalAlpha=Math.min(1,p.life*3);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}ctx.globalAlpha=1;
  ctx.restore();
  if(flash>0){ctx.fillStyle=`rgba(200,55,40,${flash})`;ctx.fillRect(0,0,width,height);}
}
function loop(now) { const dt=Math.min((now-lastTime)/1000 || 0,.05);lastTime=now;if(state==='playing')update(dt);draw();requestAnimationFrame(loop); }
requestAnimationFrame(loop);
