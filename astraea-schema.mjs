// ASTRAEA — synchronous, event-local validation for MVU character state.
const reserved = ['$meta', '$internal'];

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  // Also accept plain objects from another frame.
  return proto === null || Object.getPrototypeOf(proto) === null;
}

// Keep MVU's live references out of validators. Reject unsafe or non-JSON state.
function copy(value, root = false, visiting = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      Number.isFinite(value)) return value;
  if (visiting.has(value)) throw new TypeError('Cyclic state');
  visiting.add(value);
  let result;
  if (Array.isArray(value)) {
    result = value.map(item => copy(item, false, visiting));
  } else {
    if (!isRecord(value)) throw new TypeError('Expected a plain record');
    result = {};
    for (const key of Object.keys(value)) {
      if (root && reserved.includes(key)) continue;
      if (['__proto__', 'constructor', 'prototype'].includes(key)) {
        throw new TypeError('Unsafe state key');
      }
      result[key] = copy(value[key], false, visiting);
    }
  }
  visiting.delete(value);
  return result;
}

function parse(schema, value) {
  try {
    if (!isRecord(value)) return;
    const result = schema.safeParse(copy(value, true));
    if (result?.success === true && isRecord(result.data)) return copy(result.data, true);
  } catch {
    // The caller retries only the previous state from this same event.
  }
}

/** Register after MVU is ready. Returns an idempotent unsubscribe function. */
export function registerMvuSchema(schema, host = globalThis) {
  const events = host?.Mvu?.events;
  const init = events?.VARIABLE_INITIALIZED;
  const end = events?.VARIABLE_UPDATE_ENDED;
  if (!init || !end || init === end || typeof host?.eventOn !== 'function') {
    throw new TypeError('ASTRAEA: MVU events or eventOn unavailable');
  }
  const validator = typeof schema === 'function' ? schema(host.z) : schema;
  if (typeof validator?.safeParse !== 'function') {
    throw new TypeError('ASTRAEA: expected a synchronous safeParse schema');
  }

  const stops = [];
  let active = true;
  function stop() {
    active = false;
    const errors = [];
    for (const remove of stops.splice(0).reverse()) {
      try { remove(); } catch (error) { errors.push(error); }
    }
    if (errors.length) throw new AggregateError(errors, 'ASTRAEA: unsubscribe failed');
  }
  function listen(event, callback) {
    const handle = host.eventOn(event, callback);
    if (typeof handle?.stop === 'function') stops.push(() => handle.stop());
    else if (typeof host.eventRemoveListener === 'function') {
      stops.push(() => host.eventRemoveListener(event, callback));
    } else throw new TypeError('ASTRAEA: no supported unsubscribe API');
  }

  function apply(current, previous, initializing) {
    if (!active || !isRecord(current)) return;
    const state = current.stat_data;
    let next = parse(validator, initializing && state === undefined ? {} : state);
    if (!next) {
      if (!initializing) next = parse(validator, previous?.stat_data);
      if (!next) {
        host.console?.warn?.('ASTRAEA: invalid state, no validated replacement');
        return;
      }
      host.console?.warn?.('ASTRAEA: rejected update, restored previous state');
    }
    if (isRecord(state)) {
      for (const key of reserved) {
        if (Object.hasOwn(state, key)) next[key] = state[key];
      }
    }
    current.stat_data = next;
  }

  try {
    listen(init, current => apply(current, undefined, true));
    listen(end, (current, previous) => apply(current, previous, false));
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
