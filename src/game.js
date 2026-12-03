import { clamp, distance, enemyStats, normalized, waveSize } from './logic.js';

const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const arena = $('arena'), overlay = $('overlay'), intro = $('intro'), modal = $('modal');
const isTouch = matchMedia('(pointer: coarse)').matches;
let width = 0, height = 0, dpr = 1, state = 'intro', player, enemies, bullets, particles, pickups;
let wave, kills, remaining, spawnTimer, fireTimer, lastTime = 0, announceTimer = 0, flash = 0;
let mouse = {x: 0, y: 0, down: false, moved: false}, keys = new Set(), joystick = {x: 0, y: 0};
let audio;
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
  if (player) { player.x = clamp(player.x, 18, width - 18); player.y = clamp(player.y, 18, height - 18); }
}
window.addEventListener('resize', resize); resize();
function setStatus(text) { $('status').textContent = text; }
function updateHud() {
  $('health-text').textContent = `${Math.ceil(player.health)} / 100`;
  $('health-bar').style.width = `${player.health}%`;
  $('health-bar').style.background = player.health < 30 ? '#f06b4d' : '#d3ed5a';
  $('wave').textContent = String(wave).padStart(2, '0'); $('kills').textContent = String(kills).padStart(3, '0'); $('best').textContent = String(best).padStart(3, '0');
}
function announce(text) { $('announcement').textContent = text; $('announcement').classList.remove('hidden'); announceTimer = 2; }
function beginWave() {
  remaining = waveSize(wave); spawnTimer = .5; state = 'playing'; overlay.classList.add('hidden'); $('pause').classList.remove('hidden');
  if (isTouch) $('mobile-controls').classList.remove('hidden'); setStatus('ВОЛНА В ПРОЦЕССЕ'); updateHud(); announce(`ВОЛНА ${String(wave).padStart(2, '0')}`); sound(180, .3, 'sawtooth', .035);
}
function startGame() {
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
  player = {x: width / 2, y: height / 2, health: 100, speed: 185, damage: 1, fireRate: .23, angle: 0, invincible: 0};
  enemies = []; bullets = []; particles = []; pickups = []; wave = 1; kills = 0; fireTimer = 0; flash = 0; mouse.down = false; keys.clear(); joystick = {x:0,y:0};
  $('hud').classList.remove('hidden'); intro.classList.add('hidden'); modal.classList.add('hidden'); beginWave();
}
function showModal(html, status) {
  overlay.classList.remove('hidden'); intro.classList.add('hidden'); modal.classList.remove('hidden'); modal.innerHTML = html;
  $('pause').classList.add('hidden'); $('mobile-controls').classList.add('hidden'); setStatus(status); mouse.down = false;
}
function upgrade() {
  state = 'upgrade'; sound(500, .2, 'triangle');
  showModal(`<div class="eyebrow"><span></span> ТЫ ЕЩЁ ЖИВ <span></span></div><h2>ВОЛНА <em>ПРОЙДЕНА.</em></h2><p>Передышка не будет долгой. Выбери улучшение.</p><div class="upgrade-list"><button class="upgrade" data-upgrade="health"><b>✚</b><strong>АПТЕЧКА</strong><small>+35 здоровья</small></button><button class="upgrade" data-upgrade="damage"><b>✳</b><strong>СИЛА</strong><small>+1 к урону</small></button><button class="upgrade" data-upgrade="speed"><b>↗</b><strong>СКОРОСТЬ</strong><small>Стреляй быстрее</small></button></div>`, 'ВЫБЕРИ УЛУЧШЕНИЕ');
  modal.querySelectorAll('[data-upgrade]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.upgrade === 'health') player.health = Math.min(100, player.health + 35);
    if (button.dataset.upgrade === 'damage') player.damage++;
    if (button.dataset.upgrade === 'speed') player.fireRate = Math.max(.075, player.fireRate * .8);
    wave++; beginWave();
  }));
}
function gameOver() {
  state = 'gameover'; sound(100, .5, 'sawtooth', .05);
  const newBest = kills > best; if (newBest) { best = kills; try { localStorage.setItem('calino-best', String(best)); } catch {} }
  updateHud();
  showModal(`<div class="eyebrow"><span></span> КОНЕЦ ПУТИ <span></span></div><h2>НОЧЬ <em>ПОБЕДИЛА.</em></h2><p>Волна: ${wave} &nbsp; / &nbsp; Уничтожено: ${kills}<br>${newBest ? 'НОВЫЙ РЕКОРД!' : `Твой рекорд: ${best}`}</p><button class="primary" id="restart"><span>ПОПРОБОВАТЬ ЕЩЁ</span><b>↗</b></button>`, 'СИГНАЛ ПОТЕРЯН');
  $('restart').addEventListener('click', startGame);
}
function togglePause() {
  if (state === 'playing') {
    state = 'paused'; keys.clear(); joystick = {x:0,y:0}; $('stick').style.transform = ''; showModal('<div class="eyebrow"><span></span> ПЕРЕДЫШКА <span></span></div><h2>ИГРА <em>НА ПАУЗЕ.</em></h2><p>Они подождут. Наверное.</p><button class="primary" id="resume"><span>ПРОДОЛЖИТЬ</span><b>↗</b></button>', 'ПАУЗА');
    $('resume').addEventListener('click', resume);
  } else if (state === 'paused') resume();
}
function resume() { state = 'playing'; overlay.classList.add('hidden'); $('pause').classList.remove('hidden'); if (isTouch) $('mobile-controls').classList.remove('hidden'); setStatus('ВОЛНА В ПРОЦЕССЕ'); lastTime = performance.now(); }
$('start').addEventListener('click', startGame); $('pause').addEventListener('click', togglePause);
window.addEventListener('keydown', e => { if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); keys.add(e.key.toLowerCase()); if (e.key === 'Escape' && !e.repeat) togglePause(); });
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); mouse.down = false; if (state === 'playing') togglePause(); });
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX-r.left; mouse.y = e.clientY-r.top; mouse.moved = true; } });
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) { mouse.down = true; const r = canvas.getBoundingClientRect(); mouse.x = e.clientX-r.left; mouse.y = e.clientY-r.top; mouse.moved = true; } });
window.addEventListener('pointerup', () => { mouse.down = false; });
const joy = $('joystick');
function moveJoy(e) { const r = joy.getBoundingClientRect(), x = e.clientX-(r.left+r.width/2), y = e.clientY-(r.top+r.height/2), len = Math.hypot(x,y), max = r.width*.32, scale = len > max ? max/len : 1; joystick = {x:x*scale/max,y:y*scale/max}; $('stick').style.transform = `translate(${x*scale}px, ${y*scale}px)`; }
joy.addEventListener('pointerdown', e => { joy.setPointerCapture(e.pointerId); moveJoy(e); }); joy.addEventListener('pointermove', e => { if (joy.hasPointerCapture(e.pointerId)) moveJoy(e); });
function resetJoy() { joystick = {x:0,y:0}; $('stick').style.transform = ''; }
joy.addEventListener('pointerup', resetJoy); joy.addEventListener('pointercancel', resetJoy);

function spawnEnemy() {
  const side = Math.floor(Math.random()*4), margin = 30;
  let x = side === 0 ? -margin : side === 1 ? width+margin : Math.random()*width;
  let y = side === 2 ? -margin : side === 3 ? height+margin : Math.random()*height;
  const roll = Math.random(), kind = wave >= 3 && roll < .16 ? 'brute' : wave >= 2 && roll < .4 ? 'fast' : 'normal';
  const stats = enemyStats(wave, kind); enemies.push({x,y,kind,...stats,maxHealth:stats.health,hit:0,phase:Math.random()*10});
}
function burst(x,y,color,count=7) { for (let i=0;i<count;i++) { const a=Math.random()*Math.PI*2, speed=30+Math.random()*100; particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.25+Math.random()*.35,color,size:2+Math.random()*3}); } }
function shoot() {
  let target = null;
  if (isTouch && enemies.length) target = enemies.reduce((a,b) => distance(player,a) < distance(player,b) ? a : b);
  if (target) player.angle = Math.atan2(target.y-player.y,target.x-player.x);
  else if (mouse.moved) player.angle = Math.atan2(mouse.y-player.y,mouse.x-player.x);
  const a = player.angle; bullets.push({x:player.x+Math.cos(a)*19,y:player.y+Math.sin(a)*19,vx:Math.cos(a)*560,vy:Math.sin(a)*560,life:1.3});
  burst(player.x+Math.cos(a)*22,player.y+Math.sin(a)*22,'#e7ef9f',3); sound(220,.045,'square',.014);
}
function update(dt) {
  const dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0)-(keys.has('a') || keys.has('arrowleft') ? 1 : 0) + joystick.x;
  const dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0)-(keys.has('w') || keys.has('arrowup') ? 1 : 0) + joystick.y;
  const dir = normalized(dx,dy), magnitude = Math.min(1,Math.hypot(dx,dy));
  player.x=clamp(player.x+dir.x*player.speed*dt*magnitude,16,width-16); player.y=clamp(player.y+dir.y*player.speed*dt*magnitude,16,height-16);
  if (!isTouch && mouse.moved) player.angle = Math.atan2(mouse.y-player.y,mouse.x-player.x);
  player.invincible=Math.max(0,player.invincible-dt); fireTimer-=dt; spawnTimer-=dt; flash=Math.max(0,flash-dt);
  if ((mouse.down || (isTouch && enemies.length)) && fireTimer<=0) { shoot(); fireTimer=player.fireRate; }
  if (remaining>0 && spawnTimer<=0) { spawnEnemy(); remaining--; spawnTimer=Math.max(.22,.85-wave*.035); }
  for (const b of bullets) { b.x+=b.vx*dt; b.y+=b.vy*dt; b.life-=dt; }
  for (const e of enemies) {
    const dir=normalized(player.x-e.x,player.y-e.y); e.x+=dir.x*e.speed*dt; e.y+=dir.y*e.speed*dt; e.hit=Math.max(0,e.hit-dt); e.phase+=dt*6;
    if (distance(e,player)<e.radius+12 && player.invincible<=0) { player.health=Math.max(0,player.health-(e.kind==='brute'?22:12)); player.invincible=.65; flash=.13; burst(player.x,player.y,'#f06b4d',10); sound(95,.2,'sawtooth',.04); updateHud(); if (player.health<=0) { gameOver(); return; } }
    for (const b of bullets) if (b.life>0 && distance(e,b)<e.radius+3) { b.life=0; e.health-=player.damage; e.hit=.1; burst(b.x,b.y,'#9daf72',5); if (e.health<=0) { e.dead=true; kills++; burst(e.x,e.y,'#a1b070',12); if (Math.random()<.13) pickups.push({x:e.x,y:e.y,life:15}); updateHud(); sound(120,.08,'triangle',.02); break; } }
  }
  for (const p of particles) { p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt; }
  for (const p of pickups) { p.life-=dt; if (distance(p,player)<23) { player.health=Math.min(100,player.health+20);p.life=0;burst(p.x,p.y,'#d3ed5a',12);sound(600,.15,'triangle');updateHud(); } }
  bullets=bullets.filter(b=>b.life>0 && b.x>-20 && b.x<width+20 && b.y>-20 && b.y<height+20); enemies=enemies.filter(e=>!e.dead); particles=particles.filter(p=>p.life>0); pickups=pickups.filter(p=>p.life>0);
  if (announceTimer>0) { announceTimer-=dt; if (announceTimer<=0) $('announcement').classList.add('hidden'); }
  if (remaining===0 && enemies.length===0) upgrade();
}
function drawBackground() {
  ctx.fillStyle='#253229'; ctx.fillRect(0,0,width,height);
  // Asphalt and road markings form a readable arena without obscuring the action.
  ctx.fillStyle='#2b382e';ctx.fillRect(width*.25,0,width*.5,height);
  ctx.fillStyle='#344036';ctx.fillRect(width*.25,0,3,height);ctx.fillRect(width*.75,0,3,height);
  ctx.setLineDash([26,30]);ctx.strokeStyle='#8c93714a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(width*.5,0);ctx.lineTo(width*.5,height);ctx.stroke();ctx.setLineDash([]);
  for(let i=0;i<100;i++){const x=(i*137.3)%width,y=(i*89.7)%height;ctx.fillStyle=i%3?'#13251a55':'#a4ae8550';ctx.fillRect(x,y,i%5+1,i%3+1);}
  ctx.strokeStyle='#16251c88';ctx.lineWidth=2;for(let i=0;i<8;i++){let x=(i*281+40)%width,y=(i*193+20)%height;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+18,y+12);ctx.lineTo(x+12,y+25);ctx.lineTo(x+35,y+42);ctx.stroke();}
  const gradient=ctx.createRadialGradient(width/2,height/2,Math.min(width,height)*.2,width/2,height/2,Math.max(width,height)*.7);gradient.addColorStop(0,'#00000000');gradient.addColorStop(1,'#07100a99');ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
}
function draw() {
  drawBackground(); if (!player) return;
  for(const p of pickups){ctx.fillStyle='#d3ed5a';ctx.shadowColor='#d3ed5a';ctx.shadowBlur=15;ctx.fillRect(p.x-9,p.y-9,18,18);ctx.shadowBlur=0;ctx.fillStyle='#233322';ctx.fillRect(p.x-2,p.y-6,4,12);ctx.fillRect(p.x-6,p.y-2,12,4);}
  for(const e of enemies){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(Math.atan2(player.y-e.y,player.x-e.x));ctx.fillStyle='#0a150dcc';ctx.beginPath();ctx.ellipse(3,5,e.radius+4,e.radius*.8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=e.hit?'#eaf4bd':e.kind==='brute'?'#566849':e.kind==='fast'?'#87966a':'#70825c';ctx.beginPath();ctx.ellipse(0,0,e.radius,e.radius*.82,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#495943';ctx.beginPath();ctx.arc(3,0,e.radius*.55,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d0e68a';ctx.fillRect(e.radius*.5,-e.radius*.42,3,3);ctx.fillRect(e.radius*.5,e.radius*.25,3,3);ctx.fillStyle='#7c8f63';ctx.fillRect(-2,-e.radius-3,11,5);ctx.fillRect(-2,e.radius-2,11,5);ctx.restore();}
  ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.fillStyle='#09150bb0';ctx.beginPath();ctx.ellipse(3,5,19,15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=player.invincible>0?'#eff8d5':'#c6d19f';ctx.fillRect(-6,-16,14,8);ctx.fillRect(-6,8,14,8);ctx.fillStyle='#667654';ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#b5c291';ctx.beginPath();ctx.arc(2,0,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#20281e';ctx.fillRect(8,-4,17,8);ctx.fillStyle='#c7d785';ctx.fillRect(21,-2,6,4);ctx.restore();
  for(const b of bullets){ctx.fillStyle='#f0faac';ctx.shadowColor='#d3ed5a';ctx.shadowBlur=8;ctx.beginPath();ctx.arc(b.x,b.y,3,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
  for(const p of particles){ctx.globalAlpha=Math.min(1,p.life*3);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}ctx.globalAlpha=1;
  if(flash>0){ctx.fillStyle=`rgba(200,55,40,${flash})`;ctx.fillRect(0,0,width,height);}
  if(!isTouch && mouse.moved && state==='playing'){ctx.strokeStyle='#d3ed5a';ctx.lineWidth=1;ctx.beginPath();ctx.arc(mouse.x,mouse.y,9,0,Math.PI*2);ctx.moveTo(mouse.x-14,mouse.y);ctx.lineTo(mouse.x-5,mouse.y);ctx.moveTo(mouse.x+5,mouse.y);ctx.lineTo(mouse.x+14,mouse.y);ctx.moveTo(mouse.x,mouse.y-14);ctx.lineTo(mouse.x,mouse.y-5);ctx.moveTo(mouse.x,mouse.y+5);ctx.lineTo(mouse.x,mouse.y+14);ctx.stroke();}
}
function loop(now) { const dt=Math.min((now-lastTime)/1000 || 0,.05);lastTime=now;if(state==='playing')update(dt);draw();requestAnimationFrame(loop); }
requestAnimationFrame(loop);
