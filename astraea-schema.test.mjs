import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerMvuSchema } from './astraea-schema.mjs';

function makeHost() {
  const listeners = new Map();
  const logs = [];
  return {
    z: { tag: 'demo' },
    Mvu: { events: { VARIABLE_INITIALIZED: 'init', VARIABLE_UPDATE_ENDED: 'end' } },
    eventOn(key, fn) {
      listeners.set(key, fn);
      return { stop() { listeners.delete(key); } };
    },
    listeners,
    console: { warn(message) { logs.push(message); } },
    logs,
  };
}

// No dependencies. Simulate the synchronous safeParse contract.
const schema = {
  safeParse(data) {
    const hp = Number(data.hp ?? 10);
    if (hp === -1) throw new Error('demo');
    if (!(hp >= 0 && hp <= 20)) return { success: false };
    return { success: true, data: { ...data, hp } };
  },
};

test('factory gets host.z, init applies defaults, metadata retains identity', () => {
  const host = makeHost();
  const stop = registerMvuSchema(z => {
    assert.equal(z, host.z);
    return schema;
  }, host);
  const empty = {};
  host.listeners.get('init')(empty, 2);
  assert.deepEqual(empty.stat_data, { hp: 10 });
  const refs = { display_data: {} };
  const meta = { example: true };
  const data = { stat_data: { hp: '6', $internal: refs, $meta: meta }, schema: {} };
  const original = data.schema;
  host.listeners.get('init')(data, 1);
  assert.equal(data.stat_data.hp, 6);
  assert.equal(data.stat_data.$internal, refs);
  assert.equal(data.stat_data.$meta, meta);
  assert.equal(data.schema, original);
  stop();
});

test('updates normalize good inputs, roll back bad inputs without aliasing', () => {
  const host = makeHost();
  const stop = registerMvuSchema(schema, host);
  const end = host.listeners.get('end');
  const old = { stat_data: { hp: 13, items: [{ n: 1 }] } };
  const good = { stat_data: { hp: '12' } };
  end(good, old);
  assert.equal(good.stat_data.hp, 12);
  for (const hp of [25, -1, 'bad']) {
    const current = { stat_data: { hp } };
    end(current, old);
    assert.deepEqual(current, old);
    current.stat_data.items[0].n = 0;
    assert.equal(old.stat_data.items[0].n, 1);
  }
  stop();
  stop();
  assert.equal(host.listeners.size, 0);
  const late = { stat_data: { hp: '9' } };
  end(late, old);
  assert.equal(late.stat_data.hp, '9');
});

test('invalid initialization and unrepairable update never use another swipe', () => {
  const host = makeHost();
  const stop = registerMvuSchema(schema, host);
  host.listeners.get('init')({ stat_data: { hp: 9 } }, 0);
  const state = { hp: 100 };
  const data = { stat_data: state };
  host.listeners.get('init')(data, 1);
  host.listeners.get('end')(data, { stat_data: null });
  assert.equal(data.stat_data, state);
  assert.equal(host.logs.length, 2);
  stop();
});

test('reject unsafe fields, invalid outputs, and cycles', () => {
  const host = makeHost();
  const stop = registerMvuSchema(schema, host);
  const cyclic = {};
  cyclic.self = cyclic;
  for (const state of [cyclic, JSON.parse('{"a":{"__proto__":{}}}'), { n: Infinity }]) {
    const data = { stat_data: state };
    host.listeners.get('end')(data, { stat_data: { hp: 7 } });
    assert.deepEqual(data.stat_data, { hp: 7 });
  }
  stop();
  const bad = registerMvuSchema({ safeParse: () => ({ success: true, data: [] }) }, host);
  const data = { stat_data: { hp: 3 } };
  host.listeners.get('init')(data, 0);
  assert.deepEqual(data.stat_data, { hp: 3 });
  bad();
});

test('registration fails cleanly and legacy listeners are removed by identity', () => {
  const host = makeHost();
  assert.throws(() => registerMvuSchema(null, host), /safeParse/);
  assert.throws(() => registerMvuSchema(schema, {}), /eventOn/);
  host.eventOn = (key, fn) => {
    if (key === 'end') throw new Error('second failed');
    host.listeners.set(key, fn);
  };
  host.eventRemoveListener = (key, fn) => {
    assert.equal(host.listeners.get(key), fn);
    host.listeners.delete(key);
  };
  assert.throws(() => registerMvuSchema(schema, host), /second failed/);
  assert.equal(host.listeners.size, 0);
});
