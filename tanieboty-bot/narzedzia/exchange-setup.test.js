/** Sprawdzenie offline: bot niczego nie ustawia sam, wszystko idzie z /setup. */
async function setupTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error(`Test nie przeszedł: ${msg}`); };
  const id = (n) => String(10n ** 18n + 700n + BigInt(n));
  const G = id(0), BOT = id(1), ADMIN = id(2);
  const calls = [];
  const note = (what) => async () => { calls.push(what); return null; };
  const coll = (list) => { const m = new Map(list.map((x) => [x.id, x])); return Object.assign(m, { find: (fn) => [...m.values()].find(fn), filter: (fn) => [...m.values()].filter(fn), map: (fn) => [...m.values()].map(fn) }); };
  // Serwer z nazwami, po których bot dawniej sam się ustawiał.
  const names = ['dzienne-lc→12', 'daily', 'daily-extended', 'rozliczenia', 'zmiany', 'urlopy', 'opinie', 'logi-wymian', 'logi-ticket', 'historia-wymian', 'chat', 'chat-klient', 'propozycje', 'legit-checks→77', 'klienci→33'];
  const channels = coll(names.map((name, n) => {
    const ow = new Map();
    return { id: id(10 + n), name, type: ChannelType.GuildText, ow, isTextBased: () => true, isThread: () => false, setName: note(`nazwa ${name}`), send: note(`wiadomość ${name}`),
      permissionOverwrites: { cache: ow, edit: async (r) => { ow.set(r, { deny: { has: () => true } }); }, delete: async (r) => { ow.delete(r); } } };
  }).concat(['Kwoty -50 PLN', 'Kwoty +50 PLN', 'Przejęte!', 'Zrealizowane!'].map((name, n) => ({ id: id(40 + n), name, type: ChannelType.GuildCategory, isTextBased: () => false }))));
  const roles = coll(['Właściciel', 'Zarząd', 'Użytkownik', 'Urlop', 'Zawieszony', 'Wyciszony', 'Bypass normy', 'Bypass ticketów', 'Bypass captchy'].map((name, n) => ({ id: id(60 + n), name, managed: false, position: 1, members: new Map(), setColors: note('kolor roli'), setPosition: note('pozycja roli') })));
  const mine = new Map();
  const me = { id: BOT, nickname: null, user: { id: BOT, bot: true, username: 'bot' }, setNickname: async (n) => { calls.push(`nick ${n}`); me.nickname = n; }, roles: { cache: mine, highest: { id: 'x', position: 50 }, add: async (r) => { calls.push('rola bota'); mine.set(r.id, r); }, remove: async (r) => { calls.push('bez roli bota'); mine.delete(r); } } };
  const admin = { id: ADMIN, user: { id: ADMIN, username: 'admin' }, permissions: { has: () => true }, roles: { cache: new Map() } };
  const dg = { id: G, name: 'Serwer', ownerId: ADMIN, memberCount: 5, features: [], client: { user: { id: BOT } }, invites: { fetch: async () => coll([]) },
    members: { me, cache: coll([me, admin]), fetch: async (x) => (x ? { [BOT]: me, [ADMIN]: admin }[x] : coll([me, admin])) },
    roles: { cache: roles, fetch: async (x) => (x ? roles.get(x) ?? null : roles), create: async (o) => { calls.push(`nowa rola ${o.name}`); const r = { id: id(90), name: o.name, managed: false, position: 1, setPosition: note('pozycja roli') }; roles.set(r.id, r); return r; } },
    channels: { cache: channels, fetch: async (x) => (x ? channels.get(x) ?? null : channels), create: note('nowy kanał') } };
  delete store.guilds[G];
  const settings = () => JSON.stringify(guild(G).settings);
  const before = settings();
  const quiet = [console.log, console.warn]; console.log = console.warn = () => {};
  try { await prepareGuild(dg); } finally { [console.log, console.warn] = quiet; }
  assert(settings() === before && !calls.length && guild(G).counters.lc === 0 && !guild(G).counters.clients, `start niczego nie ustawia: ${calls.join(', ')}`);
  for (const find of [dailyLcChannel, dailyChannel, dailyExtendedChannel, rozliczeniaChannel, zmianyChannel, vacationChannel, opinieChannel, vacationRole, suspendRole, mutedRole]) assert((await find(dg)) == null, `${find.name || 'rola'}: bez /setup nic nie znajduje`);
  for (const [kind] of LOG_TYPES) assert((await logChannelFor(dg, kind)) === null, `log ${kind} bez /setup`);
  for (const field of Object.keys(BYPASS_ROLES)) assert((await bypassRole(dg, field)) === null && (await giveBypassRole({ guild: dg }, null, { id: ADMIN }, field)).includes(`/setup role ${BYPASS_ROLES[field]}`), `${field} bez /setup`);
  const member = { ...admin, permissions: { has: () => false }, roles: { cache: roles } };
  assert(ownerRoleId(dg, guild(G)) === null && verifiedRoleId(dg, guild(G)) === null && !isZarzad(member, dg, guild(G)), 'role bez /setup');
  assert((await amountCategoryId(dg, 70, guild(G))) === null && (await existingCategory(dg, null)) === null && !(await muteChannels(dg, guild(G))).length, 'kategorie i kanały wyciszenia bez /setup');
  assert(settings() === before && !calls.length, 'szukanie niczego nie zapisuje');

  // Każda opcja /setup jest w tabeli i odwrotnie, a cała komenda mieści się w limicie Discorda (8000 znaków).
  const json = commands.get('setup').data.toJSON();
  const subs = Object.fromEntries(json.options.map((o) => [o.name, o.options ?? []]));
  for (const group of ['role', 'kategorie', 'kanaly', 'statystyki']) assert(JSON.stringify(subs[group].map((o) => o.name).sort()) === JSON.stringify(SETUP_FIELDS[group].map(([o]) => o).filter((o) => o !== 'ping').sort()), `/setup ${group}: opcje i tabela`);
  const size = (o) => o.name.length + (o.description?.length ?? 0) + (o.options ?? []).reduce((n, x) => n + size(x), 0) + (o.choices ?? []).reduce((n, c) => n + c.name.length + String(c.value).length, 0);
  assert(size(json) <= 8000 && json.options.length <= 25 && json.options.every((o) => (o.options ?? []).length <= 25), `/setup: ${size(json)} znaków`);

  // Ustawianie komendą, potem wszystko działa tylko na wybranych kanałach.
  const text = (p) => JSON.stringify([].concat(p.components ?? []).map((c) => c.toJSON?.() ?? c));
  const run = async (sub, opts = {}, press = null) => {
    const i = { guildId: G, guild: dg, client: dg.client, user: admin.user, member: admin, commandName: 'setup', out: '', reply: async (p) => { i.out += text(p); }, update: async (p) => { i.out += text(p); }, deferReply: async () => {}, editReply: async (p) => { i.out += text(p); },
      options: { getSubcommand: () => sub, get: (o) => (opts[o] === undefined ? null : { value: opts[o] }), getString: (o) => opts[o] ?? null, getBoolean: (o) => opts[o] ?? null, getUser: () => null, getChannel: (o) => channels.get(opts[o]) ?? null, getRole: (o) => roles.get(opts[o]) ?? null, getNumber: () => null, getInteger: () => null } };
    if (press) await moreAction(i, guild(G), 'setup', [press]); else await commands.get('setup').run(i);
    return i.out;
  };
  const chan = (name) => channels.find((c) => c.name === name).id;
  const role = (name) => roles.find((r) => r.name === name).id;
  assert((await run('role', { wlasciciel: role('Właściciel'), wyciszony: role('Wyciszony'), bypassnormy: role('Bypass normy') })).includes(role('Wyciszony')), 'podgląd ról');
  await run('kategorie', { od50: id(41), przejete: id(42) });
  await run('kanaly', { opinie: chan('opinie'), chat: chan('chat') });
  await run('statystyki', { klienci: chan('klienci→33') });
  await run('logi', { typ: 'wymian', kanal: chan('logi-wymian') });
  let g = guild(G);
  assert(g.settings.ownerRoleId === role('Właściciel') && g.settings.amountCat50 === id(41) && g.settings.chatChannelId === chan('chat') && g.settings.statChannels.clients === chan('klienci→33') && g.settings.logChannels.wymian === chan('logi-wymian'), 'zapis z /setup');
  assert((await opinieChannel(dg)).name === 'opinie' && (await logChannelFor(dg, 'wymian')).name === 'logi-wymian' && (await mutedRole(dg)).name === 'Wyciszony' && (await bypassRole(dg, 'normaBypassRoleId')) === role('Bypass normy'), 'odczyt z /setup');
  assert((await amountCategoryId(dg, 70, g)) === id(41) && (await amountCategoryId(dg, 20, g)) === null && (await existingCategory(dg, g.settings.claimedCategoryId)) === id(42), 'kategorie z /setup');
  const muted = await applyMuteOverwrites(dg, g, await mutedRole(dg));
  assert(muted.join() === chan('chat') && channels.get(chan('chat')).ow.size === 1 && channels.get(chan('chat-klient')).ow.size === 0, 'wyciszenie tylko na ustawionym kanale');
  await adoptCounters(dg);
  assert(guild(G).counters.clients === 33 && guild(G).counters.lc === 0, 'licznik tylko z kanału z /setup');

  // Nick i kolor: włączane i wyłączane komendą.
  calls.length = 0;
  assert((await run('bot')).includes('Wybierz') && !calls.length, '/setup bot bez opcji');
  assert((await run('bot', { nick: true })).includes(BOT_NICK) && calls.join() === `nick ${BOT_NICK}`, 'sam nick');
  await run('bot', { kolor: true });
  assert(calls.includes(`nowa rola ${BOT_COLOR_ROLE}`) && mine.size === 1, 'kolor bota');
  await run('bot', { nick: false, kolor: false });
  assert(me.nickname === null && !mine.size && guild(G).settings.botNick === false, 'nick i kolor wyłączone');

  // /setup wyczysc: podpowiedzi, jedno pole, grupa po potwierdzeniu, wszystko.
  g = guild(G);
  const hints = clearChoices(dg, g, '');
  assert(hints[0].value === 'all' && hints.some((h) => h.value === 'role') && hints.some((h) => h.name === 'Kanał: chat (#chat)') && hints.length <= 25, `podpowiedzi: ${hints.map((h) => h.name).join(' | ')}`);
  assert(clearChoices(dg, g, 'wlasciciel').map((h) => h.value).join() === 'role:ownerRoleId', 'szukanie w podpowiedziach');
  await run('wyczysc', { co: 'kanaly:chatChannelId' });
  assert(guild(G).settings.chatChannelId === null && guild(G).settings.opinieChannelId === chan('opinie'), 'jedno ustawienie');
  assert((await run('wyczysc', { co: 'kanaly:chatChannelId' })).includes('nic nie jest') && (await run('wyczysc', { co: 'cokolwiek' })).includes('z listy') && (await run('wyczysc', { co: 'role:cokolwiek' })).includes('z listy'), 'puste i nieznane');
  assert((await run('wyczysc', { co: 'role' })).includes('dod:setup:role') && guild(G).settings.ownerRoleId, 'grupa pyta o potwierdzenie');
  await run('wyczysc', {}, 'role');
  assert(!guild(G).settings.ownerRoleId && !guild(G).settings.mutedRoleId && guild(G).settings.amountCat50 === id(41), 'grupa usunięta');
  await run('wyczysc', {}, 'all');
  assert(!setupEntries(guild(G)).length && !clearChoices(dg, guild(G), '').length && guild(G).settings.rates, 'wszystko usunięte, prowizje zostają');
  assert(!Object.values(guild(G).settings.logChannels).length && !Object.values(guild(G).settings.statChannels).length, 'logi i statystyki puste');

  delete store.guilds[G];
  clearTimeout(saveTimer);
  rmSync(join(guildsDir, G), { recursive: true, force: true });
  console.log('✅ Ustawienia: bot niczego nie ustawia sam, /setup i /setup wyczysc działają.');
}
