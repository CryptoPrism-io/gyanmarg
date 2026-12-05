// League routes and XP against an in-memory DynamoDB stand-in.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';

process.env.FIREBASE_PROJECT_ID = 'proj-x';
process.env.USERS_TABLE = 'users';
process.env.BETA_USERS_TABLE = 'beta';
process.env.LEAGUES_TABLE = 'leagues';

const lessonXp = createRequire(import.meta.url)('../src/lesson-xp.json');
const hundreds = Object.keys(lessonXp).filter((id) => lessonXp[id] === 100);

// ── DynamoDB stand-in: the key schema, the index on lg, and the expressions the handler uses ──

const KEYS = { users: ['uid'], beta: ['uid'], leagues: ['pk', 'sk'] };
const tables = { users: new Map(), beta: new Map(), leagues: new Map() };
const keyOf = (name, item) => KEYS[name].map((k) => item[k].S).join('|');
const condFailed = () => Object.assign(new Error('cond'), { name: 'ConditionalCheckFailedException' });

function check(item, expr, names = {}, values = {}) {
  if (!expr) return true;
  const n = (x) => names[x] ?? x;
  let m;
  if (/^attribute_not_exists\(\w+\)$/.test(expr)) return !item;
  if (/^attribute_exists\(\w+\)$/.test(expr)) return !!item;
  if ((m = /^(#?\w+) = (:\w+)$/.exec(expr))) return !!item?.[n(m[1])] && JSON.stringify(item[n(m[1])]) === JSON.stringify(values[m[2]]);
  if ((m = /^(#?\w+) < (:\w+)$/.exec(expr))) return !!item?.[n(m[1])] && Number(item[n(m[1])].N) < Number(values[m[2]].N);
  throw new Error(`stand-in: unknown condition ${expr}`);
}

function applyUpdate(item, expr, names = {}, values = {}) {
  const n = (x) => names[x] ?? x;
  let m;
  if ((m = /^SET (.+)$/.exec(expr))) {
    for (const part of m[1].split(', ')) {
      const [a, v] = part.split(' = ');
      item[n(a)] = values[v];
    }
  } else if ((m = /^ADD (#?\w+) (:\w+)$/.exec(expr))) {
    item[n(m[1])] = { N: String(Number(item[n(m[1])]?.N ?? 0) + Number(values[m[2]].N)) };
  } else throw new Error(`stand-in: unknown update ${expr}`);
}

// Each write: [table, key, conditionOk, apply]
function prepare(kind, input) {
  const t = tables[input.TableName];
  const key = keyOf(input.TableName, input.Item ?? input.Key);
  const cur = t.get(key);
  const ok = check(cur, input.ConditionExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues);
  const apply = () => {
    if (kind === 'Put') t.set(key, structuredClone(input.Item));
    else if (kind === 'Delete') t.delete(key);
    else {
      const item = structuredClone(cur ?? input.Key);
      applyUpdate(item, input.UpdateExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues);
      t.set(key, item);
    }
  };
  return { ok, apply, old: cur };
}

const realSend = async function (cmd) {
  await new Promise((r) => setImmediate(r)); // let concurrent requests interleave between calls
  const kind = cmd.constructor.name.replace(/(Item|Items)?Command$/, '');
  const input = cmd.input;
  if (kind === 'Get') return { Item: structuredClone(tables[input.TableName].get(keyOf(input.TableName, input.Key))) };
  if (kind === 'Query') {
    const [, attr, ph] = /^(#?\w+) = (:\w+)$/.exec(input.KeyConditionExpression);
    const name = input.ExpressionAttributeNames?.[attr] ?? attr;
    const want = input.ExpressionAttributeValues[ph].S;
    let rows = [...tables[input.TableName].values()].filter((i) => i[name]?.S === want);
    rows.sort((a, b) => (a.sk?.S ?? '').localeCompare(b.sk?.S ?? ''));
    if (input.ScanIndexForward === false) rows.reverse();
    if (input.Limit) rows = rows.slice(0, input.Limit);
    return { Items: structuredClone(rows) };
  }
  if (kind === 'TransactWrite') {
    const ops = input.TransactItems.map((op) => {
      const [k] = Object.keys(op);
      return prepare(k, op[k]);
    });
    if (ops.some((o) => !o.ok)) {
      throw Object.assign(new Error('cancelled'), {
        name: 'TransactionCanceledException',
        CancellationReasons: ops.map((o) => ({ Code: o.ok ? 'None' : 'ConditionalCheckFailed' })),
      });
    }
    ops.forEach((o) => o.apply());
    return {};
  }
  const op = prepare(kind, input);
  if (!op.ok) throw condFailed();
  op.apply();
  return input.ReturnValues === 'ALL_OLD' && op.old ? { Attributes: structuredClone(op.old) } : {};
};
DynamoDBClient.prototype.send = realSend;

// ── Clock, tokens, calls ──

mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-02T12:00:00Z') }); // Wednesday of 2026-W49
const setNow = (iso) => mock.timers.setTime(Date.parse(iso));

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => new Response(JSON.stringify({ k1: publicKey.export({ type: 'spki', format: 'pem' }) }),
  { headers: { 'cache-control': 'max-age=60' } });
const token = (sub) => {
  const n = Math.floor(Date.now() / 1000);
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const d = `${enc({ alg: 'RS256', kid: 'k1' })}.${enc({ aud: 'proj-x', iss: 'https://securetoken.google.com/proj-x', sub, iat: n, exp: n + 600 })}`;
  return `${d}.${crypto.sign('RSA-SHA256', Buffer.from(d), privateKey).toString('base64url')}`;
};

const { handler } = await import('../src/index.mjs');
const { weekId, weekXp, outcomeFor } = await import('../src/league.mjs');

const call = async (method, path, sub, body) => {
  const r = await handler({
    requestContext: { http: { method } }, rawPath: path,
    headers: { authorization: `Bearer ${token(sub)}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.statusCode, body: r.body ? JSON.parse(r.body) : null };
};
const join = (sub, displayName = `Reader ${sub}`) => call('PUT', '/leagues/me', sub, { displayName });
const league = (sub) => call('GET', '/leagues/me', sub);

const session = (lessonId, endedAt, completed = true) => ({
  lessonId, moduleId: 'm', startedAt: new Date(Date.parse(endedAt) - 600_000).toISOString(), endedAt,
  activeSeconds: 300, cardsSeen: 5, totalCards: 5, mode: 'reels', completed, wordsRead: 500,
});
const docWith = (sessions, extra = {}) => ({ progress: { readingLog: { sessions, rollups: [], rolledBefore: null }, ...extra } });
const seedUser = (uid, sessions) => call('POST', '/users/me', uid, docWith(sessions));
const entry = (uid, week) => tables.leagues.get(`U#${uid}|W#${week}`);
const counters = (week, tier) => [...tables.leagues.values()].filter((i) => i.pk.S === `T#${week}#${tier}`).map((i) => Number(i.members.N));

// ── XP ──

const W49 = '2026-W49';
const now = Date.parse('2026-12-06T12:00:00Z');

test('ISO weeks run Monday 00:00 UTC to Monday', () => {
  assert.equal(weekId(Date.parse('2026-11-30T00:00:00Z')), W49);
  assert.equal(weekId(Date.parse('2026-11-29T23:59:59.999Z')), '2026-W48');
  assert.equal(weekId(Date.parse('2026-12-06T23:59:59.999Z')), W49);
  assert.equal(weekId(Date.parse('2027-01-01T00:00:00Z')), '2026-W53');
  assert.equal(weekId(Date.parse('2027-01-04T00:00:00Z')), '2027-W01');
});

test('XP counts completed sessions at the lesson reward', () => {
  const doc = docWith([session('pd-intro', '2026-12-01T10:00:00Z'), session(hundreds[0], '2026-12-01T11:00:00Z'),
    session(hundreds[1], '2026-12-01T12:00:00Z', false)]);
  assert.equal(weekXp(doc, W49, now), lessonXp['pd-intro'] + 100);
});

test('XP counts a lesson only in the week of its first completion', () => {
  const doc = docWith([session(hundreds[0], '2026-11-25T10:00:00Z'), session(hundreds[0], '2026-12-01T10:00:00Z'),
    session(hundreds[1], '2026-12-02T10:00:00Z'), session(hundreds[1], '2026-12-03T10:00:00Z')]);
  assert.equal(weekXp(doc, '2026-W48', now), 100);
  assert.equal(weekXp(doc, W49, now), 100);
});

test('XP is capped at 1,500 per UTC day', () => {
  const day1 = hundreds.slice(0, 16).map((id, i) => session(id, `2026-12-01T${String(i + 1).padStart(2, '0')}:00:00Z`));
  const day2 = hundreds.slice(16, 18).map((id) => session(id, '2026-12-02T00:30:00Z'));
  assert.equal(weekXp(docWith(day1), W49, now), 1500);
  assert.equal(weekXp(docWith([...day1, ...day2]), W49, now), 1700);
});

test('XP uses UTC week edges, ignores unknown lessons, future sessions and client XP', () => {
  const doc = docWith([
    session(hundreds[0], '2026-11-29T23:59:59Z'), session(hundreds[1], '2026-11-30T00:00:00Z'),
    session(hundreds[2], '2026-12-06T23:59:59Z'), session(hundreds[3], '2026-12-07T00:00:00Z'),
    session('no-such-lesson', '2026-12-01T10:00:00Z'), session(hundreds[4], '2026-12-08T00:00:00Z'),
  ], { userProgress: { xp: 99999 }, pathwayProgress: { totalXP: 99999 } });
  const at = Date.parse('2026-12-07T01:00:00Z');
  assert.equal(weekXp(doc, W49, at), 200);
  assert.equal(weekXp(doc, '2026-W48', at), 100);
  assert.equal(weekXp(doc, '2026-W50', at), 100); // the session dated after now is ignored
  assert.equal(weekXp(null, W49, at), 0);
});

// ── Join, names, board ──

test('GET before joining is 404', async () => assert.equal((await league('nobody')).status, 404));

test('displayName is validated', async () => {
  for (const displayName of ['a', ' a ', 'x'.repeat(25), 'see https://x', 'www.spam', 'buy at shop.com', 'bob@mail',
    'a\u0000b', 'a​b', 42, undefined]) {
    const r = await call('PUT', '/leagues/me', 'val', { displayName });
    assert.equal(r.status, 400, String(displayName));
    assert.match(r.body.error, /displayName/);
  }
  assert.equal((await league('val')).status, 404);
  const ok = await join('val', '  Ana R.  ');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.displayName, 'Ana R.');
  await call('DELETE', '/leagues/me', 'val');
});

test('joining places the reader at paper with XP from their doc', async () => {
  await seedUser('ann', [session(hundreds[0], '2026-12-01T10:00:00Z'), session(hundreds[1], '2026-11-20T10:00:00Z')]);
  const r = await join('ann', 'Ann B');
  assert.equal(r.status, 200);
  assert.deepEqual({ ...r.body, endsAt: undefined }, {
    week: W49, endsAt: undefined, tier: 'paper', displayName: 'Ann B', rank: 1,
    members: [{ rank: 1, displayName: 'Ann B', xp: 100, you: true }], promote: 1, demote: 0, lastWeek: null,
  });
  assert.equal(r.body.endsAt, '2026-12-07T00:00:00.000Z');
  assert.equal((await league('ann')).body.rank, 1);
});

test('renaming keeps the league and the seat', async () => {
  const r = await join('ann', 'Ann Bee');
  assert.equal(r.body.displayName, 'Ann Bee');
  assert.equal(r.body.members[0].displayName, 'Ann Bee');
  assert.deepEqual(counters(W49, 'paper'), [1]);
});

test('POST and PATCH /users/me refresh the stored league XP', async () => {
  await join('pat', 'Pat');
  assert.equal(entry('pat', W49).xp.N, '0');
  await seedUser('pat', [session(hundreds[0], '2026-12-01T10:00:00Z')]);
  assert.equal(entry('pat', W49).xp.N, '100');
  await call('PATCH', '/users/me', 'pat', docWith([session(hundreds[0], '2026-12-01T10:00:00Z'), session(hundreds[1], '2026-12-02T10:00:00Z')]));
  assert.equal(entry('pat', W49).xp.N, '200');
  const board = (await league('ann')).body.members;
  assert.deepEqual(board.map((m) => [m.displayName, m.xp, m.you]), [['Pat', 200, false], ['Ann Bee', 100, true]]);
  // A reader who never joined gets no league items from a sync.
  await seedUser('solo', [session(hundreds[0], '2026-12-01T10:00:00Z')]);
  assert.equal([...tables.leagues.keys()].some((k) => k.startsWith('U#solo')), false);
});

test('leagues hold 30; the 31st reader opens the next one', async () => {
  for (let i = 0; i < 28; i++) assert.equal((await join(`fill${i}`)).status, 200);
  assert.deepEqual(counters(W49, 'paper'), [30]);
  const r = await join('fill28');
  assert.equal(r.body.members.length, 1);
  assert.deepEqual(counters(W49, 'paper'), [30, 1]);
  assert.equal((await league('fill0')).body.members.length, 30);
});

test('a join that loses the race for the last seat retries in the next league', async () => {
  // league 2 has 1 member; another reader fills it to 30 between our read and our write.
  let raced = false;
  DynamoDBClient.prototype.send = async function (cmd) {
    if (!raced && cmd.constructor.name === 'TransactWriteItemsCommand') {
      raced = true;
      tables.leagues.get(`T#${W49}#paper|L#0002`).members.N = '30';
    }
    return realSend.call(this, cmd);
  };
  const r = await join('late');
  DynamoDBClient.prototype.send = realSend;
  assert.equal(raced, true);
  assert.equal(r.status, 200);
  assert.equal(entry('late', W49).lg.S, `${W49}#paper#3`);
  assert.deepEqual(counters(W49, 'paper'), [30, 30, 1]);
});

test('two joins at once place the reader once', async () => {
  const [a, b] = await Promise.all([join('twin', 'Twin'), join('twin', 'Twin')]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.deepEqual(counters(W49, 'paper'), [30, 30, 2]);
  assert.equal([...tables.leagues.keys()].filter((k) => k.startsWith('U#twin|')).length, 2); // profile + one week
});

test('leaving removes the reader everywhere and is idempotent', async () => {
  assert.equal((await call('DELETE', '/leagues/me', 'pat')).status, 204);
  assert.equal((await league('pat')).status, 404);
  assert.equal((await league('ann')).body.members.some((m) => m.displayName === 'Pat'), false);
  assert.deepEqual(counters(W49, 'paper'), [29, 30, 2]); // the seat is free again
  assert.equal([...tables.leagues.keys()].some((k) => k.startsWith('U#pat|')), false);
  assert.equal((await call('DELETE', '/leagues/me', 'pat')).status, 204);
});

// ── Week rollover ──

test('outcome rules', () => {
  assert.equal(outcomeFor(1, 30, 'paper', 10), 'up');
  assert.equal(outcomeFor(5, 30, 'paper', 10), 'up');
  assert.equal(outcomeFor(6, 30, 'paper', 10), 'stay');
  assert.equal(outcomeFor(1, 30, 'gilt', 10), 'stay');
  assert.equal(outcomeFor(1, 30, 'cloth', 0), 'stay');
  assert.equal(outcomeFor(26, 30, 'cloth', 0), 'down');
  assert.equal(outcomeFor(25, 30, 'cloth', 0), 'stay');
  assert.equal(outcomeFor(30, 30, 'paper', 0), 'stay');
  assert.equal(outcomeFor(10, 10, 'cloth', 0), 'down');
  assert.equal(outcomeFor(9, 9, 'cloth', 0), 'stay');
});

// Readers r0..r(n-1) at `tier` in one fresh league; reader i finished i lessons this week.
async function brassLeague(prefix, n) {
  const weekNow = '2026-W49';
  for (let i = 0; i < n; i++) {
    const uid = `${prefix}${i}`;
    await seedUser(uid, hundreds.slice(100, 100 + i).map((id, k) => session(id, `2026-12-01T${String(k).padStart(2, '0')}:10:00Z`)));
  }
  // Put them at brass, in a league of their own.
  for (let i = 0; i < n; i++) {
    const uid = `${prefix}${i}`;
    tables.leagues.set(`U#${uid}|PROFILE`, {
      pk: { S: `U#${uid}` }, sk: { S: 'PROFILE' }, displayName: { S: uid }, tier: { S: 'brass' },
      week: { S: weekNow }, placedIn: { S: `${weekNow}#brass#${prefix}` }, joinedAt: { S: '2026-12-01T00:00:00Z' },
    });
    tables.leagues.set(`U#${uid}|W#${weekNow}`, {
      pk: { S: `U#${uid}` }, sk: { S: `W#${weekNow}` }, lg: { S: `${weekNow}#brass#${prefix}` }, uid: { S: uid },
      tier: { S: 'brass' }, displayName: { S: uid }, xp: { N: '0' }, joinedAt: { S: `2026-12-01T00:00:${String(i).padStart(2, '0')}Z` },
    });
    await call('PATCH', '/users/me', uid, {}); // stores this week's XP
  }
}

test('rollover moves the top 5 up and the bottom 5 down, once', async () => {
  await brassLeague('big', 12);
  assert.equal((await league('big11')).body.members.length, 12);
  setNow('2026-12-09T12:00:00Z'); // 2026-W50
  const top = await league('big11');
  assert.equal(top.body.week, '2026-W50');
  assert.equal(top.body.tier, 'gilt');
  assert.deepEqual(top.body.lastWeek, { week: W49, tier: 'brass', rank: 1, outcome: 'up' });
  assert.equal(top.body.promote, 0); // gilt is the top tier
  assert.deepEqual((await league('big7')).body.lastWeek, { week: W49, tier: 'brass', rank: 5, outcome: 'up' });
  assert.deepEqual((await league('big6')).body.lastWeek, { week: W49, tier: 'brass', rank: 6, outcome: 'stay' });
  assert.deepEqual((await league('big5')).body.lastWeek, { week: W49, tier: 'brass', rank: 7, outcome: 'stay' });
  const low = await league('big4');
  assert.equal(low.body.tier, 'leather');
  assert.deepEqual(low.body.lastWeek, { week: W49, tier: 'brass', rank: 8, outcome: 'down' });
  assert.equal((await league('big0')).body.lastWeek.outcome, 'down');
  // Asking again changes nothing.
  const again = await league('big11');
  assert.deepEqual(again.body.lastWeek, top.body.lastWeek);
  assert.equal(again.body.tier, 'gilt');
  assert.deepEqual(counters('2026-W50', 'gilt'), [2]);
  assert.deepEqual(counters('2026-W50', 'leather'), [2]);
  assert.deepEqual(counters('2026-W50', 'brass'), [2]);
  // New week, new XP: last week's lessons do not count again.
  assert.equal(again.body.members.find((m) => m.you).xp, 0);
});

test('in a league under 10 nobody moves down; readers who skip a week keep their tier', async () => {
  setNow('2026-12-02T12:00:00Z');
  await brassLeague('small', 7);
  setNow('2026-12-09T12:00:00Z');
  assert.deepEqual((await league('small0')).body.lastWeek, { week: W49, tier: 'brass', rank: 7, outcome: 'stay' });
  assert.deepEqual((await league('small1')).body.lastWeek, { week: W49, tier: 'brass', rank: 6, outcome: 'stay' });
  assert.equal((await league('small2')).body.lastWeek.outcome, 'up');
  // small3 skips 2026-W50 and comes back in W51: last week's result is its W49 league.
  setNow('2026-12-16T12:00:00Z');
  const back = await league('small3');
  assert.equal(back.body.week, '2026-W51');
  assert.equal(back.body.tier, 'gilt');
  assert.deepEqual(back.body.lastWeek, { week: W49, tier: 'brass', rank: 4, outcome: 'up' });
  // small0 played W50 alone with no XP: stays at brass.
  const stay = await league('small0');
  assert.equal(stay.body.tier, 'brass');
  // Its W50 league: big6, big5, small0, small1, all on 0 XP, ranked by when they were placed.
  assert.deepEqual(stay.body.lastWeek, { week: '2026-W50', tier: 'brass', rank: 3, outcome: 'stay' });
});

test('two first requests of a new week settle once', async () => {
  setNow('2026-12-23T12:00:00Z'); // 2026-W52
  const [a, b] = await Promise.all([league('big10'), league('big10')]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.deepEqual(a.body.lastWeek, b.body.lastWeek);
  assert.deepEqual(a.body.lastWeek, { week: W49, tier: 'brass', rank: 2, outcome: 'up' }); // it skipped W50
  assert.equal([...tables.leagues.keys()].filter((k) => k.startsWith('U#big10|W#2026-W52')).length, 1);
  assert.equal(counters('2026-W52', a.body.tier).reduce((x, y) => x + y, 0), 1);
});
