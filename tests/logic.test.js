import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, distance, enemyStats, normalized, tokensForLevel, progressPercent, swordHits } from '../src/logic.js';
test('clamp bounds values', () => { assert.equal(clamp(-1, 0, 10), 0); assert.equal(clamp(11, 0, 10), 10); assert.equal(clamp(5, 0, 10), 5); });
test('distance and direction are correct', () => { assert.equal(distance({x:0,y:0},{x:3,y:4}), 5); assert.deepEqual(normalized(0, 0), {x:0,y:0}); assert.deepEqual(normalized(3, 4), {x:.6,y:.8}); });
test('enemy types differ', () => { assert.ok(enemyStats(1, 'brute').health > enemyStats(1).health); assert.ok(enemyStats(1, 'fast').speed > enemyStats(1).speed); });
test('each token fills the upgrade bar and requirements grow', () => { assert.equal(tokensForLevel(1), 5); assert.equal(progressPercent(1, 1), 20); assert.equal(progressPercent(5, 1), 100); assert.equal(progressPercent(10, 1), 100); assert.equal(tokensForLevel(2), 7); });
test('sword hits enemies along its rotating blade in world coordinates', () => { const player={x:1000,y:-200}; assert.equal(swordHits({x:1060,y:-200,radius:10},player,0),true); assert.equal(swordHits({x:1000,y:-140,radius:10},player,Math.PI/2),true); assert.equal(swordHits({x:1000,y:-200,radius:10},player,0),false); assert.equal(swordHits({x:1000,y:-140,radius:10},player,0),false); });
