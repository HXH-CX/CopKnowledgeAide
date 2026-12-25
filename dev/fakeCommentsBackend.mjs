function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function makeError(code) {
  return { code };
}

const TABLE_PKS = {
  comment_posts: ['id'],
  comment_replies: ['id'],
  comment_likes: ['post_id', 'device_hash'],
  comment_reports: ['target_type', 'target_id', 'device_hash'],
  comment_images: ['id'],
  leaderboard_entries: ['week_start', 'device_hash'],
};

function matchesFilters(row, filters) {
  for (const filter of filters) {
    const value = row[filter.column];
    if (filter.op === 'eq' && value !== filter.value) return false;
    if (filter.op === 'in' && !filter.value.includes(value)) return false;
    if (filter.op === 'lt' && !(value < filter.value)) return false;
  }
  return true;
}

function compareValues(left, right) {
  const a = left ?? '';
  const b = right ?? '';
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function sortRows(rows, orders) {
  if (!orders.length) return rows;
  return [...rows].sort((left, right) => {
    for (const order of orders) {
      const diff = compareValues(left[order.column], right[order.column]);
      if (diff !== 0) return order.ascending ? diff : -diff;
    }
    return 0;
  });
}

export function createFakeBackend() {
  const state = {
    comment_posts: [],
    comment_replies: [],
    comment_likes: [],
    comment_reports: [],
    comment_images: [],
    leaderboard_entries: [],
    comment_rate_limits: [],
  };
  const objects = new Map();

  function conflictOnInsert(table, row) {
    const pk = TABLE_PKS[table];
    if (state[table].some((existing) => pk.every((column) => existing[column] === row[column]))) return true;
    if (table === 'comment_posts' && state.comment_posts.some((existing) => existing.device_hash === row.device_hash && existing.created_day === row.created_day)) return true;
    if (table === 'comment_images' && state.comment_images.some((existing) => existing.object_path === row.object_path)) return true;
    return false;
  }

  function foreignKeyOk(table, row) {
    if (table === 'comment_posts') return true;
    if (row.post_id) return state.comment_posts.some((post) => post.id === row.post_id);
    return true;
  }

  function runQuery(query) {
    const source = state[query.table];
    if (query.action === 'insert') {
      const rows = Array.isArray(query.payload) ? query.payload : [query.payload];
      for (const row of rows) {
        if (conflictOnInsert(query.table, row)) return { data: null, error: makeError('23505') };
        if (!foreignKeyOk(query.table, row)) return { data: null, error: makeError('23503') };
        state[query.table].push(clone(row));
      }
      return { data: null, error: null };
    }
    const filtered = source.filter((row) => matchesFilters(row, query.filters));
    if (query.action === 'select') {
      const ordered = sortRows(filtered, query.orders);
      const limited = query.limit === null ? ordered : ordered.slice(0, query.limit);
      const result = { data: limited.map(clone), error: null };
      if (query.countExact) result.count = filtered.length;
      return result;
    }
    if (query.action === 'update') {
      for (const row of filtered) Object.assign(row, clone(query.payload));
      return { data: null, error: null };
    }
    if (query.action === 'delete') {
      const removeSet = new Set(filtered);
      const before = source.length;
      for (let index = source.length - 1; index >= 0; index -= 1) {
        if (removeSet.has(source[index])) source.splice(index, 1);
      }
      return { data: null, error: null, removed: before - source.length };
    }
    return { data: null, error: makeError('unsupported') };
  }

  function from(table) {
    if (!state[table]) throw new Error(`unknown table ${table}`);
    const query = {
      table,
      action: 'select',
      filters: [],
      orders: [],
      limit: null,
      payload: null,
      countExact: false,
    };
    const builder = {
      select(_columns, options = {}) {
        query.action = 'select';
        query.countExact = options?.count === 'exact';
        return builder;
      },
      insert(payload) {
        query.action = 'insert';
        query.payload = payload;
        return builder;
      },
      update(payload) {
        query.action = 'update';
        query.payload = payload;
        return builder;
      },
      delete() {
        query.action = 'delete';
        return builder;
      },
      eq(column, value) {
        query.filters.push({ op: 'eq', column, value });
        return builder;
      },
      in(column, values) {
        query.filters.push({ op: 'in', column, value: Array.isArray(values) ? values : [] });
        return builder;
      },
      lt(column, value) {
        query.filters.push({ op: 'lt', column, value });
        return builder;
      },
      order(column, options = {}) {
        query.orders.push({ column, ascending: options.ascending !== false });
        return builder;
      },
      limit(count) {
        query.limit = count;
        return builder;
      },
      then(resolve, reject) {
        try {
          const result = runQuery(query);
          return Promise.resolve(resolve(result));
        } catch (error) {
          return Promise.reject(reject ? reject(error) : error);
        }
      },
    };
    return builder;
  }

  async function rpc(name, params = {}) {
    if (name !== 'consume_comment_rate_limit') return { data: null, error: makeError('unsupported') };
    const key = String(params.p_key);
    const limit = Number(params.p_limit);
    const nowMs = Date.parse(String(params.p_now));
    if (!key || !Number.isFinite(limit) || !Number.isFinite(nowMs)) return { data: null, error: makeError('invalid_rpc') };
    const windowEnd = new Date(nowMs + Number(params.p_window_seconds) * 1000).toISOString();
    let row = state.comment_rate_limits.find((item) => item.key === key);
    if (!row) {
      row = { key, hit_count: 1, expires_at: windowEnd };
      state.comment_rate_limits.push(row);
    } else if (Date.parse(String(row.expires_at)) <= nowMs) {
      row.hit_count = 1;
      row.expires_at = windowEnd;
    } else {
      row.hit_count = Number(row.hit_count) + 1;
    }
    return { data: Number(row.hit_count) <= limit, error: null };
  }

  const db = { from, rpc };

  const storage = {
    async upload(objectPath, bytes, contentType) {
      if (objects.has(objectPath)) {
        const error = new Error('already exists');
        error.code = 'storage_object_exists';
        throw error;
      }
      objects.set(objectPath, { bytes: new Uint8Array(bytes), contentType });
    },
    async download(objectPath) {
      const found = objects.get(objectPath);
      if (!found) {
        const error = new Error('storage_object_not_found');
        error.code = 'storage_object_not_found';
        throw error;
      }
      return new Uint8Array(found.bytes);
    },
    async remove(objectPaths) {
      for (const objectPath of objectPaths) objects.delete(objectPath);
    },
  };

  return { db, storage, state, objects, runQuery };
}
