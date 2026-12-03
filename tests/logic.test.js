import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, distance, enemyStats, normalized, waveSize } from '../src/logic.js';
test('clamp bounds values', () => { assert.equal(clamp(-1, 0, 10), 0); assert.equal(clamp(11, 0, 10), 10); assert.equal(clamp(5, 0, 10), 5); });
test('distance and direction are correct', () => { assert.equal(distance({x:0,y:0},{x:3,y:4}), 5); assert.deepEqual(normalized(0, 0), {x:0,y:0}); assert.deepEqual(normalized(3, 4), {x:.6,y:.8}); });
test('waves grow and enemy types differ', () => { assert.ok(waveSize(2) > waveSize(1)); assert.ok(enemyStats(1, 'brute').health > enemyStats(1).health); assert.ok(enemyStats(1, 'fast').speed > enemyStats(1).speed); });
