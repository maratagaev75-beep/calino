import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the real game loop without a browser, using a small canvas/DOM stand-in.
test('game moves beyond the screen, awards tokens and offers sword upgrades', async () => {
  const listeners = {}, elements = new Map(); let frame, now = 0, worldTranslation;
  const context = new Proxy({ createRadialGradient: () => ({addColorStop(){}}), translate(x,y) { if (x < -500) worldTranslation = {x,y}; } }, { get: (target, key) => key in target ? target[key] : () => {}, set: (target, key, value) => (target[key] = value, true) });
  function element(id) {
    if (!elements.has(id)) {
      const el = { id, style: {}, textContent: '', innerHTML: '', classList: { add(){}, remove(){} }, handlers: {},
        addEventListener(type, fn) { this.handlers[type] = fn; }, getBoundingClientRect() { return {width:800,height:600,left:0,top:0}; },
        getContext() { return context; }, querySelectorAll() { return ['count','damage','speed'].map(value => { const button = element(`upgrade-${value}`); button.dataset = {upgrade:value}; return button; }); } };
      elements.set(id, el);
    }
    return elements.get(id);
  }
  globalThis.document = {getElementById: element};
  globalThis.window = { addEventListener(type, fn) { listeners[type] = fn; } };
  globalThis.matchMedia = () => ({matches:false}); globalThis.devicePixelRatio = 1;
  globalThis.localStorage = {getItem(){return null;},setItem(){}};
  globalThis.requestAnimationFrame = fn => { frame = fn; };
  const oldRandom = Math.random; Math.random = () => .5;
  try {
    await import('../src/game.js');
    element('start').handlers.click();
    listeners.keydown({key:'d',preventDefault(){}});
    for (let i=0; i<110; i++) { now+=50; frame(now); }
    listeners.keyup({key:'d'});
    assert.ok(worldTranslation && worldTranslation.x < -500, 'camera follows player past the original screen edge');
    // Wait at the new location while zombies approach the automatic swords.
    for (let i=0; i<3000 && !element('modal').innerHTML.includes('УЛУЧШИ'); i++) { now+=50; frame(now); }
    assert.ok(Number(element('tokens').textContent) >= 5, 'kills award tokens');
    assert.equal(element('xp-text').textContent, '100%');
    assert.match(element('modal').innerHTML, /УЛУЧШИ/);
    element('upgrade-count').handlers.click();
    assert.equal(element('level').textContent, 2);
    assert.equal(element('xp-text').textContent, '0%');
  } finally { Math.random = oldRandom; }
});
