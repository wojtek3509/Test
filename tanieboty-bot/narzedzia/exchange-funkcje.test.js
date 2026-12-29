
/** Sprawdzenie offline: tickety, kadra, rozliczenia, prowizje, klucz rangi, statystyki i panele dodatkowe. */
async function moreTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error(`Test nie przeszedł: ${msg}`); };
  const nodes = (v) => { const out = []; const walk = (l) => (l ?? []).forEach((x) => { out.push(x); walk(x.components); if (x.component) walk([x.component]); if (x.accessory) walk([x.accessory]); }); walk([].concat(v?.components ?? v ?? []).map((x) => x?.toJSON?.() ?? x)); return out; };
  const text = (v) => nodes(v).flatMap((x) => [x.content, x.label, x.custom_id, x.url, x.placeholder].filter(Boolean)).join('\n') || String(v?.content ?? '');
  const id = (n) => String(10n ** 18n + 500n + BigInt(n));
  const G = id(0), OWNER = id(1), STAFF = id(2), LOW = id(3), HIGH = id(4), CLIENT = id(5), NEW = id(6), BOT = id(7), R_EX = id(20), R_OWNER = id(21), R_STAFF = id(22), R_CLIENT = id(23), R_VER = id(24), CAT = id(30), SCAMCAT = id(31), LOG = id(32), PAN = id(33);
  const sent = [];
  const to = (x) => sent.filter((s) => s.to === x).map((s) => s.body);
  const roleObj = (rid, name) => ({ id: rid, name, managed: false, editable: true, position: 1, get members() { return new Map([...members].filter(([, m]) => m.roles.cache.has(rid))); } });
  const roles = new Map([[R_EX, 'Exchanger'], [R_OWNER, 'Właściciel'], [R_STAFF, 'Administracja'], [R_CLIENT, 'Klient'], [R_VER, 'Zweryfikowany']].map(([r, n]) => [r, roleObj(r, n)]));
  const members = new Map();
  const mkMember = (mid, list = [], nick = null, admin = false) => {
    const cache = new Map(list.map((r) => [r, roles.get(r)]));
    const m = { id: mid, nickname: nick, get displayName() { return m.nickname ?? m.user.username; }, permissions: { has: () => admin }, guild: null, toString: () => `<@${mid}>`,
      user: { id: mid, username: `osoba${mid.slice(-2)}`, bot: mid === BOT, tag: `osoba${mid.slice(-2)}`, toString: () => `<@${mid}>`, displayAvatarURL: () => 'https://example.com/a.png', send: async (p) => { sent.push({ to: `dm:${mid}`, body: text(p) }); return { id: '1' }; } },
      send: async (p) => m.user.send(p), setNickname: async (n) => { m.nickname = n; }, roles: { cache, highest: { position: 5 }, add: async (r) => { cache.set(r, roles.get(r)); }, remove: async (r) => { cache.delete(r); } } };
    return m;
  };
  for (const m of [mkMember(OWNER, [R_OWNER], null, true), mkMember(STAFF, [R_STAFF]), mkMember(LOW, [R_EX], 'niski [LIMIT 100]'), mkMember(HIGH, [R_EX], 'wysoki [LIMIT 1000]'), mkMember(CLIENT), mkMember(NEW), mkMember(BOT)]) members.set(m.id, m);
  const channels = new Map();
  const mkChannel = (cid, name, opt = {}) => {
    const ow = new Map((opt.permissionOverwrites ?? []).map((o) => [o.id, { view: (o.deny ?? []).includes(PermissionFlagsBits.ViewChannel) ? false : (o.allow ?? []).includes(PermissionFlagsBits.ViewChannel) ? true : null }]));
    const msgs = new Map();
    const c = { id: cid, name, type: opt.type ?? ChannelType.GuildText, parentId: opt.parent ?? null, guild: dg, isTextBased: () => true, ow, msgs, toString: () => `<#${cid}>`,
      permissionOverwrites: { cache: ow, edit: async (x, p) => { ow.set(x, { view: p.ViewChannel }); }, delete: async (x) => { ow.delete(x); } }, permissionsFor: (m) => ({ has: () => ow.get(m.id)?.view !== false }),
      setParent: async () => {}, setName: async () => {}, delete: async () => { channels.delete(cid); }, bulkDelete: async () => {},
      messages: { fetch: async (m) => { if (!msgs.has(m)) throw new Error('brak'); return msgs.get(m); } },
      send: async (p) => { const m = { id: id(1000 + msgs.size), channel: c, body: text(p), files: p.files?.length ?? 0, edit: async (e) => { m.body = text(e); m.edits = (m.edits ?? 0) + 1; }, delete: async () => { msgs.delete(m.id); }, react: async () => {} }; msgs.set(m.id, m); sent.push({ to: cid, body: m.body, ping: p.content ?? p.components?.map((x) => x.toJSON?.() ?? x).find((x) => x.type === 10)?.content ?? '' }); return m; } };
    return c;
  };
  let made = 40;
  const client2 = { user: { ...members.get(BOT).user }, users: { fetch: async (x) => members.get(x)?.user ?? { id: x, username: 'obcy', send: async () => {} } }, guilds: { cache: new Map() } };
  const coll = (map) => Object.assign(map, { find: (fn) => [...map.values()].find(fn), filter: (fn) => coll(new Map([...map].filter(([, x]) => fn(x)))), some: (fn) => [...map.values()].some(fn), map: (fn) => [...map.values()].map(fn) });
  const dg = { id: G, name: 'Test', ownerId: OWNER, memberCount: 77, client: client2, bans: { remove: async (x) => { if (x === CLIENT) throw Object.assign(new Error('Unknown Ban'), { code: 10026 }); sent.push({ to: 'unban', body: x }); } },
    members: { cache: coll(members), me: members.get(BOT), fetch: async (x) => { if (x === undefined) return coll(members); if (!members.has(x)) throw new Error('brak'); return members.get(x); } },
    roles: { cache: coll(roles), everyone: { id: G }, fetch: async () => coll(roles), create: async (o) => { const r = roleObj(id(made++), o.name); roles.set(r.id, r); return r; } },
    channels: { cache: coll(channels), fetch: async (x) => (x === undefined ? coll(channels) : channels.get(x) ?? null), create: async (o) => { const c = mkChannel(id(made++), o.name, o); channels.set(c.id, c); return c; } } };
  client2.guilds.cache.set(G, dg);
  for (const m of members.values()) m.guild = dg;
  for (const [c, n] of [[CAT, 'Tickety'], [SCAMCAT, 'Oszuści']]) channels.set(c, mkChannel(c, n, { type: ChannelType.GuildCategory }));
  for (const [c, n] of [[LOG, 'logi'], [PAN, 'panele']]) channels.set(c, mkChannel(c, n));
  const kept = [chainFetch, ltcPriceCache];
  delete store.guilds[G];
  updateGuild(G, (x) => { Object.assign(x.settings, { exchangerRoleId: R_EX, ownerRoleId: R_OWNER, staffRoleId: R_STAFF, clientRoleId: R_CLIENT, verifiedRoleId: R_VER, helpCategoryId: CAT, ticketCategoryId: CAT, lcChannelId: LOG, zmianyChannelId: LOG, logChannels: { ochrona: LOG, rozliczenia: LOG, prowizje: LOG } }); });
  // Interakcja: opcje komendy, pola okienka, wybór z menu. out = wszystko, co zobaczyła osoba.
  const mk = (who, { ch = PAN, opts = {}, sub = null, fields = {}, values = [], name = null, modal = false } = {}) => {
    const m = members.get(who);
    const opt = (o) => (opts[o] === undefined ? null : opts[o]);
    const asUser = (o) => (opt(o) ? members.get(opt(o))?.user ?? { id: opt(o), username: 'obcy', bot: false } : null);
    const i = { guildId: G, guild: dg, client: client2, user: m.user, member: m, channel: channels.get(ch), commandName: name, values, out: [], modals: [], deferred: false, message: { id: 'x', edit: async () => {}, flags: { has: () => true } },
      isModalSubmit: () => modal, isFromMessage: () => modal, isStringSelectMenu: () => true, isUserSelectMenu: () => true, inCachedGuild: () => true,
      options: { getSubcommand: () => sub, getString: opt, getNumber: opt, getInteger: opt, getBoolean: opt, getUser: asUser, getMember: (o) => members.get(opt(o)) ?? null, getRole: (o) => roles.get(opt(o)) ?? null, getChannel: (o) => channels.get(opt(o)) ?? null, getAttachment: () => null },
      fields: { getTextInputValue: (f) => fields[f] ?? '', getStringSelectValues: (f) => [].concat(fields[f] ?? []) },
      reply: async (p) => { assert(!i.deferred && !i.done, 'odpowiedź dwa razy'); i.done = true; i.out.push(text(p)); }, update: async (p) => { assert(!i.deferred && !i.done, 'odpowiedź dwa razy'); i.done = true; i.out.push(text(p)); },
      deferReply: async () => { assert(!i.deferred && !i.done, 'odpowiedź dwa razy'); i.deferred = true; }, deferUpdate: async () => { assert(!i.deferred && !i.done, 'odpowiedź dwa razy'); i.deferred = true; }, editReply: async (p) => { assert(i.deferred || i.done, 'edycja bez odpowiedzi'); i.out.push(text(p)); },
      showModal: async (x) => { assert(!i.deferred && !i.done, 'okienko po odpowiedzi'); i.done = true; i.modals.push(x.toJSON()); } };
    return i;
  };
  const run = async (name, who, o = {}) => { const [n, sub = null] = name.split(' '); const i = mk(who, { ...o, name: n, sub }); await commands.get(n).run(i); return Object.assign(i, { all: i.out.join('\n') }); };
  const click = async (cid, who, o = {}) => { const i = mk(who, o); i.customId = cid; const [ns, action, ...rest] = cid.split(':'); assert(ns === 'dod', cid); await moreAction(i, guild(G), action, rest); return Object.assign(i, { all: i.out.join('\n') }); };
  const press = async (cid, who, o = {}) => { const i = mk(who, o); i.customId = cid; await (o.modal ? handleModal(i) : handleComponent(i)); return Object.assign(i, { all: i.out.join('\n') }); };
  const open = async (who, form, type = 'wymiana') => { const i = mk(who); const before = new Set(Object.keys(guild(G).tickets)); await createTicket(i, guild(G), type, form); const cid = Object.keys(guild(G).tickets).find((x) => !before.has(x)); assert(cid, `ticket utworzony (${i.out})`); return cid; };
  const tk = (c) => guild(G).tickets[c];
  const wym = (amount, from = 'blik', dest = 'ltc') => ({ from, to: dest, amount, currency: 'PLN', fee: 5, payout: amount });
  const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`);

  // Limity: ticketu ponad limit nie widać; podniesienie limitu, dodanie osoby i wyłączenie działają od razu.
  const a = await open(CLIENT, wym(500));
  assert(channels.get(a).ow.get(LOW)?.view === false && channels.get(a).ow.get(R_EX)?.view === true && !channels.get(a).ow.has(HIGH), 'ticket 500 zł: osoba z limitem 100 go nie widzi');
  same(tk(a).hidden, [LOW], 'ukryte osoby');
  let i = await run('przejmij', LOW, { ch: a });
  assert(i.all.includes('Twój limit to'), 'limit przy przejęciu');
  i = await run('dodaj-osobe', LOW, { ch: a, opts: { user: NEW } });
  const wolny = i.all;
  assert(channels.get(a).ow.get(NEW)?.view === true || /exchanger z tego ticketu/.test(wolny), 'dodanie osoby');
  await run('dodaj-osobe', STAFF, { ch: a, opts: { user: LOW } });
  assert(channels.get(a).ow.get(LOW).view === true && !tk(a).hidden.includes(LOW) && !(await syncLimitView(dg, tk(a))), 'dodana osoba widzi ticket mimo limitu');
  await run('usun-osobe', STAFF, { ch: a, opts: { user: LOW } });
  await syncLimitView(dg, tk(a));
  assert(channels.get(a).ow.get(LOW)?.view === false, 'usunięta osoba znowu go nie widzi');
  i = await run('usun-osobe', STAFF, { ch: a, opts: { user: CLIENT } });
  assert(i.all.includes('Nie możesz usunąć'), 'klienta nie da się usunąć');
  i = await run('ustaw-limit', STAFF, { opts: { user: LOW, amount: 600, tickets: 5 } });
  assert(i.all.includes('600 PLN') && members.get(LOW).nickname === 'niski [LIMIT 600]' && maxClaimedOf(guild(G), LOW) === 5 && !channels.get(a).ow.has(LOW), `/ustaw-limit: nick, liczba ticketów i widoczność (${members.get(LOW).nickname})`);
  assert((await run('ustaw-limit', CLIENT, { opts: { user: LOW, amount: 1 } })).all.includes('Tylko administracja') && (await run('ustaw-limit', STAFF, { opts: { user: LOW } })).all.includes('Podaj'), '/ustaw-limit: dostęp i puste pola');
  await run('ustaw-limit', STAFF, { opts: { user: LOW, amount: 100, tickets: 3 } });
  assert(channels.get(a).ow.get(LOW)?.view === false && guild(G).settings.claimLimits[LOW] === undefined, 'niższy limit znowu ukrywa');
  i = await click('dod:u', OWNER, { values: ['t:limitView'] });
  assert(guild(G).settings.limitView === false && !channels.get(a).ow.has(LOW), 'wyłączenie odsłania tickety');
  await click('dod:u', OWNER, { values: ['t:limitView'] });
  assert(channels.get(a).ow.get(LOW)?.view === false, 'włączenie znowu ukrywa');
  i = await click('dod:u', STAFF, { values: ['t:limitView'] });
  assert(i.all.includes('administrator') && guild(G).settings.limitView === true, 'ustawienia zmienia tylko administrator');
  for (const key of ['nuke', 'raid', 'link']) { const was = protectionOn(guild(G), key); await click('dod:u', OWNER, { values: [`o:${key}`] }); assert(protectionOn(guild(G), key) === !was, `przełącznik ${key}`); await click('dod:u', OWNER, { values: [`o:${key}`] }); }

  // Przejęcie: /przejmij = przycisk, wezwanie klienta, kod BLIK tylko dla exchangera.
  i = await run('przejmij', HIGH, { ch: a });
  assert(tk(a).claimedBy === HIGH && i.all.includes('Ticket przejęty') && channels.get(a).ow.get(R_EX).view === false, `/przejmij (${i.all})`);
  updateGuild(G, (x) => { x.exchangers[LOW].limit = 9000; });
  assert(!(await syncLimitView(dg, tk(a))) && channels.get(a).ow.get(LOW)?.view === false, 'przejętego ticketu zmiana limitu nie odsłania');
  updateGuild(G, (x) => { x.exchangers[LOW].limit = 100; });
  assert((await run('przejmij', HIGH, { ch: a })).all.includes('przejął już') && (await run('przejmij', HIGH, { ch: PAN })).all.includes('na kanale otwartego ticketu'), '/przejmij drugi raz i poza ticketem');
  sent.length = 0;
  i = await run('wezwij', HIGH, { ch: a });
  assert(to(`dm:${CLIENT}`).length === 1 && i.all.includes('Wysłano wezwanie') && (await run('wezwij', HIGH, { ch: a })).all.includes('już wzywana') && (await run('wezwij', LOW, { ch: a })).all.includes('exchanger z tego ticketu'), '/wezwij: DM, przerwa i dostęp');
  const b = await open(NEW, wym(50, 'kodblik'));
  assert(to(b).some((x) => x.includes('Nie wysyłaj kodu')) && !to(a).some((x) => x.includes('Nie wysyłaj kodu')), 'przypomnienie: kod dopiero po przejęciu');
  const kod = async (content, author = NEW) => { let gone = false; const msg = { guild: dg, channel: channels.get(b), content, author: members.get(author).user, delete: async () => { gone = true; } }; await guardCode(msg, guild(G), tk(b)); return gone; };
  assert(await kod('mój kod 123 456') && !(await kod('mam 50 zł')) && !(await kod('123456', HIGH)) && !(await kod('nr 1234567')), 'kod przed przejęciem znika');
  assert((await click('dod:kod:wpisz', NEW, { ch: b })).all.includes('Poczekaj'), 'kod dopiero po przejęciu');
  sent.length = 0;
  await run('przejmij', LOW, { ch: b });
  assert(tk(b).claimedBy === LOW && to(b).some((x) => x.includes('dod:kod:wpisz')) && !(await kod('123456')), 'po przejęciu: przycisk na kod, czat już bez kasowania');
  assert((await click('dod:kod:wpisz', NEW, { ch: b })).modals.length === 1 && (await click('dod:kod:wpisz', HIGH, { ch: b })).all.includes('tylko klient'), 'okienko na kod');
  assert((await click('dod:kod:form', NEW, { ch: b, fields: { code: '12345' } })).all.includes('6 cyfr'), 'zły kod');
  await click('dod:kod:form', NEW, { ch: b, fields: { code: '123 456' } });
  const show = /dod:kod:pokaz:\w+/.exec(to(b).at(-1))[0];
  assert(!to(b).join().includes('123456') && !to(b).join().includes('123 456') && !JSON.stringify(guild(G)).includes('123456'), 'kodu nie ma na czacie ani w bazie');
  assert((await click(show, LOW, { ch: b })).all === '123456' && (await click(show, HIGH, { ch: b })).all.includes('tylko exchanger') && (await click(show, NEW, { ch: b })).all.includes('tylko exchanger'), 'kod widzi tylko exchanger z ticketu');
  updateGuild(G, (x) => { x.tickets[b].claimedBy = null; });
  assert((await click(show, LOW, { ch: b })).all.includes('tylko exchanger'), 'po odprzejęciu exchanger nie zobaczy już kodu');
  updateGuild(G, (x) => { x.tickets[b].claimedBy = LOW; });
  [...safeCodes.values()][0].until = 1;
  assert((await click(show, LOW, { ch: b })).all.includes('wygasł'), 'kod wygasa');
  assert(CODE_ON_CHAT.psc.test('1234 5678 9012 3456') && !CODE_ON_CHAT.psc.test('12345678901234567890'), 'kod PSC');

  // QR z adresu na czacie: prawdziwe adresy tak, zwykłe słowa i błędna suma nie, każdy adres raz.
  const adr = { LTC: 'LaMT348PWRnrqeeWArpwQPbuanpXDZGEUz', BTC: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', TRON: 'TJRyWwFs9wTFGZg3JbrVriFbNfCug5tDeC', ETH: '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe', SOL: '4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T' };
  for (const [net, x] of Object.entries(adr)) assert(cryptoAddress(x) === net, `adres ${net}: ${cryptoAddress(x)}`);
  for (const x of ['LaMT348PWRnrqeeWArpwQPbuanpXDZGEUx', 'zwyklewiadomosci', '1234567890123456', 'https://example.com/a', 'bc1short', '0x123', 'Konstantynopolitanczykowianeczka']) assert(!cryptoAddress(x), `to nie adres: ${x}`);
  assert(cryptoAddress('ltc1qg82ytmnm7gq2wpmyh6sdr0c2c5qvbe8ufq8e5x') === null && cryptoAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq') === 'BTC', 'adresy bech32');
  const napisz = (content) => autoQr({ guild: dg, channel: channels.get(a), content, author: members.get(HIGH).user }, guild(G), tk(a));
  sent.length = 0;
  assert(await napisz(`wyślij na litecoin:${adr.LTC}?amount=1, dzięki`) === 1 && to(a)[0].includes('LTC') && await napisz(adr.LTC) === 0 && await napisz('hej') === 0 && await napisz(`${adr.BTC} ${adr.ETH} ${adr.SOL}`) === 2, 'QR do adresu: raz na adres, najwyżej dwa z wiadomości');

  // Pierwszeństwo właścicieli: przez chwilę widzą i przejmują tylko oni, potem bot pinguje exchangerów i wysyła powiadomienia.
  assert((await run('owner pierwszenstwo', STAFF, { opts: { seconds: 15 } })).all.includes('Tylko właściciele'), 'pierwszeństwo ustawia właściciel');
  await run('owner pierwszenstwo', OWNER, { opts: { seconds: 15 } });
  await click('dod:n:zmien', HIGH); await click('dod:n:zmien', LOW); await click('dod:n:form', LOW, { fields: { amount: '20' }, modal: true });
  assert(guild(G).exchangers[LOW].notify && guild(G).exchangers[LOW].notifyMin === 20 && (await click('dod:n:zmien', CLIENT)).all.includes('dla exchangerów'), 'ustawienia powiadomień');
  const timers = []; const realTimeout = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...x) => (ms === 15_000 ? timers.push(fn) : realTimeout(fn, ms, ...x));
  sent.length = 0;
  let c = await open(CLIENT, wym(500));
  globalThis.setTimeout = realTimeout;
  assert(timers.length === 1 && channels.get(c).ow.get(R_OWNER)?.view === true && !channels.get(c).ow.has(R_EX) && tk(c).releaseAt > Date.now() && !to(`dm:${HIGH}`).length, 'przed czasem widzą tylko właściciele');
  updateGuild(G, (x) => { x.settings.claimLimits = { [HIGH]: 0 }; });
  assert((await run('przejmij', HIGH, { ch: c })).all.includes('Pierwszeństwo') && !tk(c).claimedBy, 'exchanger nie przejmie przed czasem');
  await timers[0](); await new Promise((r) => realTimeout(r, 20));
  assert(!tk(c).releaseAt && channels.get(c).ow.get(R_EX)?.view === true && channels.get(c).ow.get(LOW)?.view === false && sent.some((x) => x.to === c && x.ping.includes(`<@&${R_EX}>`)), 'po czasie: rola, limity i ping');
  assert(to(`dm:${HIGH}`).length === 1 && !to(`dm:${LOW}`).length, 'powiadomienie tylko dla osoby z limitem');
  assert(!(await releaseTicket(dg, c)), 'drugi raz nic nie robi');
  updateGuild(G, (x) => { x.tickets[c].releaseAt = Date.now() - 1; }); sent.length = 0; await tickTickets(client2);
  assert(!tk(c).releaseAt && sent.some((x) => x.to === c && x.ping.includes(R_EX)), 'po restarcie bota ticket też się odsłoni');
  await run('owner pierwszenstwo', OWNER, { opts: { seconds: 0 } });
  assert(ownerFirstFor(dg, guild(G), 'wymiana', CLIENT) === 0, 'pierwszeństwo wyłączone');

  // Przypomnienia: raz po 6 h, osobno o legit checku, stare tickety pomijane.
  const old = (h) => Date.now() - h * 3_600_000;
  updateGuild(G, (x) => { x.tickets[c].openedAt = old(7); x.tickets[a].openedAt = old(60); x.tickets[a].vouchTemplate = '+rep wzór'; x.tickets[a].realized = { at: old(7) }; x.tickets[b].openedAt = old(5); });
  sent.length = 0; await tickTickets(client2); await tickTickets(client2);
  const dms = to(`dm:${CLIENT}`);
  assert(dms.length === 3 && dms.some((x) => x.includes('Twój ticket jest otwarty')) && dms.some((x) => x.includes('legit check')) && dms.includes('+rep wzór') && !to(`dm:${NEW}`).length, `przypomnienia (${dms.length})`);
  assert(reminderDue({ type: 'wymiana', openedAt: old(50) }) === null && reminderDue({ type: 'pomoc', openedAt: old(7) }) === null, 'bez przypomnień dla starych i pomocy');

  // /autolc w zrealizowanym tickecie: tylko ten jeden. /ticket-clear: zamknięte kanały i puste wpisy.
  assert(ticketHere({ channel: { id: a } }, guild(G)) && commands.has('autolc-all'), '/autolc');
  updateGuild(G, (x) => { x.tickets[c].closedAt = old(1); x.tickets.brak = { channelId: 'brak', type: 'pomoc', userId: NEW, openedAt: old(1), form: {} }; });
  assert((await run('ticket-clear', LOW)).all.includes('Tylko administracja') && channels.has(c), '/ticket-clear: dostęp');
  i = await run('ticket-clear', STAFF);
  assert(!channels.has(c) && channels.has(a) && channels.has(b) && guild(G).tickets.brak.closedAt && i.all.includes('`1`'), '/ticket-clear');

  // Captcha i bypass.
  await run('captcha', STAFF, { opts: { enabled: true } });
  assert((await run('captcha-bypass', STAFF, { opts: { user: HIGH } })).all.includes('/setup role bypasscaptchy'), 'bypass bez rangi z /setup');
  const passRole = roleObj(id(made++), 'Bez captchy'); roles.set(passRole.id, passRole); updateGuild(G, (x) => { x.settings.captchaBypassRoleId = passRole.id; });
  await run('captcha-bypass', STAFF, { opts: { user: HIGH } });
  assert(guild(G).settings.claimCaptcha && !(await claimCaptcha(mk(HIGH, { ch: a }), guild(G))) && (await claimCaptcha(mk(LOW, { ch: a }), guild(G))), 'bypass captchy');
  await run('captcha', STAFF, { opts: { enabled: false } });

  // Zgłoszenie oszusta: opcja w panelu po ustawieniu kategorii, ticket, dodanie do listy, dowody i odwołanie.
  assert(!text(panelTicketyView(guild(G))).includes('oszusta') && !nodes(panelTicketyView(guild(G))[0]).some((x) => x.options?.some((o) => o.value === 'oszust')), 'bez kategorii nie ma opcji');
  updateGuild(G, (x) => { x.settings.scamCategoryId = SCAMCAT; x.settings.middlemanCategoryId = CAT; x.settings.recruitCategoryId = CAT; });
  same(nodes(panelTicketyView(guild(G))[0]).find((x) => x.options).options.map((o) => o.value), ['wymiana', 'pomoc', 'zarzad', 'middleman', 'rekrutacja', 'oszust'], 'kategorie w panelu');
  assert((await press('ticket:openoszust', NEW)).modals[0].custom_id === 'ticket:form:oszust' && (await press('ticket:openwymiana', STAFF)).modals.length === 1, 'przyciski otwierają formularze');
  const was = new Set(Object.keys(guild(G).tickets));
  await press('ticket:form:oszust', NEW, { modal: true, fields: { scammer: `<@${id(90)}>`, details: 'Nie wysłał środków.', proofs: 'https://example.com/dowod' } });
  const z = Object.keys(guild(G).tickets).find((x) => !was.has(x));
  assert(tk(z)?.type === 'oszust' && channels.get(z).parentId === SCAMCAT, 'zgłoszenie w swojej kategorii');
  assert(text(ticketCardView(tk(z), guild(G))).includes('dod:o:dodaj') && (await click('dod:o:dodaj', LOW, { ch: z })).all.includes('Tylko administracja'), 'przycisk tylko dla administracji');
  const form = (await click('dod:o:dodaj', STAFF, { ch: z })).modals[0];
  same(nodes(form.components).filter((x) => x.value).map((x) => x.value), [id(90), 'Nie wysłał środków.', 'https://example.com/dowod'], 'okienko wypełnione ze zgłoszenia');
  updateGuild(G, (x) => { x.settings.scamChannelId = PAN; });
  i = await click('dod:o:form', STAFF, { ch: z, modal: true, fields: { id: id(90), reason: 'Nie wysłał środków', proof: 'https://example.com/1' } });
  assert(guild(G).scammers[id(90)].reason === 'Nie wysłał środków' && to(PAN).at(-1).includes(`dod:o:odwolaj:${id(90)}`), 'osoba na liście, karta z odwołaniem');
  assert((await click('dod:o:form', STAFF, { modal: true, fields: { id: 'nick', reason: 'x' } })).all.includes('To nie jest ID'), 'zgłoszenie bez ID');
  for (let k = 2; k <= 6; k++) i = await run('dodaj-dowod', STAFF, { opts: { user: id(90), proof: `https://example.com/${k}` } });
  assert(i.all.includes('ma już 5 dowodów') && scamProofs(guild(G).scammers[id(90)]).length === 5 && [...channels.get(PAN).msgs.values()].at(-1).body.includes('Dowód 5'), '/dodaj-dowod: do pięciu, karta odświeżona');
  await addScammer(dg, { id: id(90), username: 'x' }, { reason: 'nowy powód', proof: 'https://example.com/9', by: members.get(STAFF).user });
  assert(scamProofs(guild(G).scammers[id(90)]).length === 5 && guild(G).scammers[id(90)].proofs.length === 4, 'poprawka wpisu nie gubi dowodów');
  await addScammer(dg, members.get(CLIENT).user, { reason: 'pomyłka', by: members.get(STAFF).user });
  assert((await click(`dod:o:odwolaj:${CLIENT}`, NEW)).all.includes('tylko osoba z listy') && (await click(`dod:o:odwolaj:${CLIENT}`, CLIENT)).modals.length === 1, 'odwołanie: tylko ta osoba');
  const pre = new Set(Object.keys(guild(G).tickets));
  await click(`dod:o:odwolanie:${CLIENT}`, CLIENT, { modal: true, fields: { text: 'To była pomyłka, mam dowody.' } });
  const od = Object.keys(guild(G).tickets).find((x) => !pre.has(x));
  assert(tk(od).form.scamList && text(ticketCardView(tk(od), guild(G))).includes(`dod:o:zdejmij:${CLIENT}`) && (await click(`dod:o:odwolaj:${CLIENT}`, CLIENT)).all.includes('już otwarte'), 'ticket odwołania');
  assert((await click(`dod:o:zdejmij:${CLIENT}`, CLIENT)).all.includes('Tylko administracja') && (await click(`dod:o:zdejmij:${CLIENT}`, STAFF)).all.includes('zdjęty') && !guild(G).scammers[CLIENT], 'zdjęcie z listy');

  // /blacklista i /unban.
  await run('blacklista dodaj', STAFF, { opts: { user: id(91), reason: 'oszustwo' } });
  assert(guild(G).blacklist[id(91)]?.reason === 'oszustwo' && (await run('blacklista lista', STAFF)).all.includes(id(91)) && (await run('blacklista sprawdz', STAFF, { opts: { user: id(91) } })).all.includes('oszustwo'), '/blacklista dodaj, lista, sprawdz');
  assert((await run('blacklista usun', STAFF, { opts: { user: id(91) } })).all.includes('zdjęty') && !guild(G).blacklist[id(91)] && (await run('blacklista lista', CLIENT)).all.includes('Tylko administracja'), '/blacklista usun i dostęp');
  assert((await run('unban', OWNER, { opts: { user: CLIENT } })).all.includes('nie ma bana') && (await run('unban', OWNER, { opts: { user: id(91) } })).all.includes('odbanowany'), '/unban');

  // Prowizje: masowa zmiana, cofnięcie, minimum metody.
  const rates = () => guild(G).settings.rates;
  const start = { ...rates() }; const fromBlik = Object.keys(start).filter((k) => k.startsWith('blik>'));
  same([parseRateChange('8'), parseRateChange('+1,5%'), parseRateChange('-0.5'), parseRateChange('abc'), parseRateChange('')], [{ set: 8 }, { change: 1.5 }, { change: -0.5 }, null, null], 'zapis zmiany stawek');
  assert((await run('prowizje masowo', OWNER, { opts: {} })).all.includes('Podaj') && (await run('prowizje masowo', STAFF, { opts: { percent: 1 } })).all.includes('administrator'), '/prowizje masowo: dostęp i puste pola');
  await run('prowizje masowo', OWNER, { opts: { from: 'blik', percent: 8 } });
  assert(fromBlik.length > 1 && fromBlik.every((k) => rates()[k] === 8) && Object.keys(start).every((k) => k.startsWith('blik>') || rates()[k] === start[k]), 'tylko wybrana metoda');
  await click('dod:prow:form:blik', OWNER, { modal: true, fields: { rate: '-0,5', min: '3,5' } });
  assert(fromBlik.every((k) => rates()[k] === 7.5) && minFeeOf(guild(G), 'blik') === 3.5, 'okienko: zmiana i minimum');
  await click('dod:prow:cofnij', OWNER);
  assert(fromBlik.every((k) => rates()[k] === 8) && minFeeOf(guild(G), 'blik') !== 3.5, 'cofnięcie ostatniej zmiany');
  await run('prowizje minimum', OWNER, { opts: { amount: 6, method: 'blik' } });
  assert(minFeeOf(guild(G), 'blik') === 6 && guild(G).settings.minFee !== 6, 'minimum jednej metody');
  assert((await click('dod:prow:form:all', OWNER, { modal: true, fields: { rate: 'dużo' } })).all.includes('Zły zapis') && (await click('dod:prow:metoda', OWNER, { values: ['blik'] })).modals.length === 1, 'okienko: zły zapis');
  updateGuild(G, (x) => { x.settings.rates = { ...start }; });

  // Nicki: [NO LIMIT], [URLOP], [ZAWIESZONY] i powrót limitu.
  await run('ustaw-limit', STAFF, { opts: { user: HIGH, amount: 0 } });
  assert(members.get(HIGH).nickname === 'wysoki [NO LIMIT]', `nick bez limitu (${members.get(HIGH).nickname})`);
  await run('ustaw-limit', STAFF, { opts: { user: HIGH, amount: 1000 } });
  members.get(LOW).nickname = 'niski [LIMIT 250]'; updateGuild(G, (x) => { x.exchangers[LOW].limit = null; });
  await vacationNick(dg, members.get(LOW), true);
  assert(members.get(LOW).nickname === 'niski [URLOP]' && guild(G).exchangers[LOW].limit === 250, 'urlop: tag, a limit z nicku trafia do bazy');
  await vacationNick(dg, members.get(LOW), false);
  assert(members.get(LOW).nickname === 'niski [LIMIT 250]', 'po urlopie limit wraca');
  assert(nickFor(guild(G), { displayName: 'x'.repeat(40), user: { username: 'u' } }, 0).length <= 32 && nickFor(guild(G), { displayName: 'a [NO LIMIT] [URLOP]', user: { username: 'u' } }, 50) === 'a [LIMIT 50]', 'nick: długość i podmiana');

  // Zarządzanie: procent, warn, zawieszenie, odwieszenie.
  assert((await run('zarzadzaj', LOW, { opts: { user: LOW } })).all.includes('Tylko administracja') && (await run('zarzadzaj', STAFF, { opts: { user: LOW } })).all.includes(`dod:z:zawies:${LOW}`), '/zarzadzaj');
  for (const f of ['limit', 'procent', 'warn', 'zawies']) assert((await click(`dod:z:${f}:${LOW}`, STAFF)).modals.length === 1, `okienko ${f}`);
  await click(`dod:z:procentform:${LOW}`, STAFF, { modal: true, fields: { percent: '15' } });
  updateGuild(G, (x) => { exchanger(x, LOW).unsettled = 100; exchanger(x, HIGH).unsettled = 100; });
  assert(toSettle(guild(G), guild(G).exchangers[LOW]) === 15 && toSettle(guild(G), guild(G).exchangers[HIGH]) === 20, 'własny procent rozliczenia');
  await click(`dod:z:warnform:${LOW}`, STAFF, { modal: true, fields: { reason: 'spóźnienie' } });
  assert(guild(G).exchangers[LOW].warnings.length === 1, 'warn');
  await click(`dod:z:zawiesform:${LOW}`, STAFF, { modal: true, fields: { reason: 'brak kontaktu' } });
  assert(guild(G).exchangers[LOW].suspended && members.get(LOW).nickname === 'niski [ZAWIESZONY]' && !members.get(LOW).roles.cache.has(R_EX), `zawieszenie (${members.get(LOW).nickname})`);
  await vacationNick(dg, members.get(LOW), false);
  assert(members.get(LOW).nickname === 'niski [ZAWIESZONY]', 'koniec urlopu nie zdejmuje znacznika zawieszenia');
  await click(`dod:z:odwies:${LOW}`, STAFF);
  assert(!guild(G).exchangers[LOW].suspended && members.get(LOW).nickname === 'niski [LIMIT 250]' && members.get(LOW).roles.cache.has(R_EX), `odwieszenie (${members.get(LOW).nickname})`);
  await click(`dod:z:limitform:${LOW}`, STAFF, { modal: true, fields: { amount: '300', tickets: '0' } });
  assert(guild(G).exchangers[LOW].limit === 300 && maxClaimedOf(guild(G), LOW) === 0, 'limit z panelu');
  assert((await click('dod:a:osoba', STAFF, { values: [HIGH] })).all.includes(`<@${HIGH}>`) && (await click('dod:a:menu', CLIENT, { values: ['kadra'] })).all.includes('tylko dla administracji'), 'Panel Admina: osoba i dostęp');
  for (const k of Object.keys(ADMIN_MENU)) assert((await click('dod:a:menu', STAFF, { values: [k] })).all.length > 20, `Panel Admina: ${k}`);

  // Rozliczenia: procent osoby, minimum, automat raz w tygodniu.
  updateGuild(G, (x) => { x.settings.ltc = null; });
  await run('min-rozliczenia', STAFF, { opts: { amount: 18 } });
  assert(!settleReady(guild(G), guild(G).exchangers[LOW]) && settleReady(guild(G), guild(G).exchangers[HIGH]), 'minimalna kwota rozliczenia');
  const ADR = 'LaMT348PWRnrqeeWArpwQPbuanpXDZGEUz';
  const sunday = Date.UTC(2026, 6, 5, 18, 30); // niedziela 20:30 czasu polskiego
  same(warsawClock(sunday), { day: 0, hour: 20, key: '2026-07-05' }, 'zegar polski');
  assert(autoSettleDue({ on: true, day: 0, hour: 20 }, sunday) && !autoSettleDue({ on: true, day: 0, hour: 21 }, sunday) && !autoSettleDue({ on: true, day: 1, hour: 20 }, sunday) && !autoSettleDue({ on: true, day: 0, hour: 20, last: '2026-07-05' }, sunday) && !autoSettleDue({ on: false, day: 0, hour: 20 }, sunday), 'kiedy wysłać rozliczenia');
  assert((await run('auto-rozliczenia', STAFF, { opts: { enabled: true } })).all.includes('właściciel') && (await run('auto-rozliczenia', OWNER, { opts: { enabled: true, address: 'abc' } })).all.includes('adres LTC'), 'automat: dostęp i adres');
  await run('auto-rozliczenia', OWNER, { opts: { enabled: true, day: 0, hour: 20, address: ADR } });
  updateGuild(G, (x) => { x.settings.autoSettle.last = null; });
  const chain = { height: 200, tx: {} };
  chainFetch = async (url) => { const t = /\/tx(?:s)?\/([0-9a-f]{64})/.exec(url)?.[1]; const json = (d) => ({ ok: true, json: async () => d }); if (url.endsWith('height')) return json(chain.height); if (t && url.includes('litecoinspace') && !chain.down) return chain.tx[t] ? json(chain.tx[t]) : { ok: false, status: 404 }; return { ok: false, status: chain.down ? 503 : 404 }; };
  ltcPriceCache = { at: Date.now(), pln: 400 };
  sent.length = 0;
  assert(await autoSettle(dg, sunday) && !(await autoSettle(dg, sunday)), 'automat: raz na tydzień');
  const roz = Object.values(guild(G).rozliczenia ?? {});
  assert(roz.length === 1 && roz[0].exchangerId === HIGH && roz[0].amount === 20 && roz[0].share === 20 && guild(G).exchangers[HIGH].unsettled === 0 && guild(G).exchangers[LOW].unsettled === 100 && to(`dm:${HIGH}`).length === 1, `rozliczenie wysłane tylko powyżej minimum (${roz.length})`);

  // TXID: brak w sieci, inny adres, za stara, za mała, dobra, użyta drugi raz.
  const R = roz[0]; const h = (n) => String(n).repeat(64); const nowS = Math.floor(Date.now() / 1000);
  const tx = (address, value, t = nowS, conf = 3) => ({ vout: [{ scriptpubkey_address: address, value }], status: conf ? { confirmed: true, block_height: chain.height - conf + 1, block_time: t } : { confirmed: false } });
  Object.assign(chain.tx, { [h(1)]: tx('LVg2kJoFNg45Nbpy53h7Fe1wKyeXVRhMH9', 5_000_000), [h(2)]: tx(ADR, 5_000_000, nowS - 90_000), [h(3)]: tx(ADR, 1_000_000), [h(4)]: tx(ADR, 5_000_000), [h(5)]: tx(ADR, 5_000_000, nowS, 0) });
  const zglos = async (txid) => { const x = mk(HIGH, { modal: true, fields: { txid } }); x.customId = `rozl:txid:${G}:${R.id}`; await handleRozl(x); return x.out.join('\n'); };
  assert((await zglos(h(9))).includes('nie ma w sieci') && (await zglos(h(1))).includes('nie wysłała nic na adres') && (await zglos(h(2))).includes('starsza niż') && guild(G).rozliczenia[R.id].status !== 'sent', 'fałszywe TXID odrzucone');
  assert((await zglos(h(3))).includes('Zgłoszone') && guild(G).rozliczenia[R.id].check.ok === false && guild(G).rozliczenia[R.id].check.note.includes('Za mało'), 'za mała wpłata oznaczona dla włodarza');
  assert((await zglos(h(4))).includes('Zgłoszone') && guild(G).rozliczenia[R.id].check.ok && text(paymentLogView(guild(G).rozliczenia[R.id], guild(G))).includes(`dod:r:sprawdz:${R.id}`), 'dobra wpłata potwierdzona w sieci');
  updateGuild(G, (x) => { x.rozliczenia.inne = { ...R, id: 'inne', txid: null, status: 'pending' }; });
  assert((await verifyPayment(guild(G), guild(G).rozliczenia.inne, h(4))).stop?.includes('już użyty') && !(await verifyPayment(guild(G), guild(G).rozliczenia.inne, h(5))).ok, 'TXID drugi raz i bez potwierdzenia');
  // Dwie osoby wysyłają ten sam TXID w tej samej chwili: przechodzi tylko jedna.
  updateGuild(G, (x) => { x.rozliczenia.inne.exchangerId = LOW; x.rozliczenia[R.id].txid = null; chain.tx['a'.repeat(64)] = tx(ADR, 5_000_000); });
  const twice = [[HIGH, R.id], [LOW, 'inne']].map(([who, rid]) => { const x = mk(who, { modal: true, fields: { txid: 'a'.repeat(64) } }); x.customId = `rozl:txid:${G}:${rid}`; return handleRozl(x).then(() => x.out.join('')); });
  const both = await Promise.all(twice);
  assert(both.filter((t) => t.includes('Zgłoszone')).length === 1 && both.filter((t) => t.includes('już użyty')).length === 1, 'ten sam TXID naraz');
  updateGuild(G, (x) => { Object.assign(x.rozliczenia.inne, { txid: null, status: 'pending', exchangerId: HIGH }); Object.assign(x.rozliczenia[R.id], { txid: h(4), status: 'sent' }); });
  chain.down = true;
  assert((await verifyPayment(guild(G), guild(G).rozliczenia.inne, h(5))).note.includes('ręcznie'), 'sieć niedostępna: decyduje człowiek');
  chain.down = false;
  assert((await click(`dod:r:sprawdz:${R.id}`, HIGH)).all.includes('włodarze') && (await click(`dod:r:sprawdz:${R.id}`, OWNER)).all.includes('na właściwy adres'), 'ponowne sprawdzenie');
  assert(ltcKey('ltc1QABC') === 'ltc1qabc' && ltcKey(ADR).startsWith('48:'), 'klucz adresu LTC');
  assert((await click('dod:r:moje', HIGH)).all.includes('Do oddania') && (await click('dod:r:historia', HIGH)).all.includes('20,00') && (await click('dod:r:moje', CLIENT)).all.includes('dla exchangerów'), 'panel rozliczeń');

  // Klucz rangi: raz, na innym koncie, z blokadą zgadywania. VIP z kwoty.
  updateGuild(G, (x) => { Object.assign(clientOf(x, CLIENT), { lcCount: 12, totalSpent: 3000 }); });
  i = await click('dod:k:nowy', CLIENT);
  const key = /[A-Z2-9]{4}(?:-[A-Z2-9]{4}){3}/.exec(i.all)[0];
  assert(!JSON.stringify(guild(G).transferKeys).includes(key.slice(0, 9)), 'klucz nie jest zapisany jawnie');
  assert((await click('dod:k:form', CLIENT, { modal: true, fields: { key } })).all.includes('tego samego konta'), 'klucz na tym samym koncie');
  assert((await click('dod:k:form', NEW, { modal: true, fields: { key: 'AAAA-AAAA-AAAA-AAAA' } })).all.includes('nieprawidłowy'), 'zły klucz');
  await click('dod:k:form', NEW, { modal: true, fields: { key: key.toLowerCase().replaceAll('-', ' ') } });
  assert(guild(G).clients[NEW].lcCount === 12 && guild(G).clients[CLIENT].lcCount === 0 && members.get(NEW).roles.cache.has(R_CLIENT), 'ranga przeniesiona kluczem');
  assert((await click('dod:k:form', NEW, { modal: true, fields: { key } })).all.includes('nieprawidłowy'), 'klucz działa raz');
  for (let k = 0; k < 5; k++) i = await click('dod:k:form', NEW, { modal: true, fields: { key: 'BBBB-BBBB-BBBB-BBBB' } });
  assert(i.all.includes('Za dużo prób'), 'blokada zgadywania');
  const oldKey = newTransferKey(G, HIGH);
  updateGuild(G, (x) => { clientOf(x, HIGH).lcCount = 2; for (const k of Object.values(x.transferKeys)) k.at = Date.now() - 31 * 86_400_000; });
  assert((await click('dod:k:form', LOW, { modal: true, fields: { key: oldKey } })).all.includes('wygasł') && guild(G).clients[HIGH].lcCount === 2, 'klucz po 30 dniach nie działa');
  updateGuild(G, (x) => { x.settings.vipAmount = 0; });
  assert(!hasPriority(guild(G), NEW) && !hasPriority(guild(G), CLIENT), 'VIP wyłączony');
  updateGuild(G, (x) => { x.settings.vipAmount = 2500; });
  assert(hasPriority(guild(G), NEW) && !hasPriority(guild(G), CLIENT), 'VIP od kwoty');

  // Weryfikacja wszystkich: bez botów i blacklisty.
  updateGuild(G, (x) => { x.blacklist[CLIENT] = { reason: 'x', at: 1 }; });
  assert((await run('zweryfikuj-all', STAFF)).all.includes('administrator') && (await run('zweryfikuj-all', OWNER)).all.includes('`5`'), '/zweryfikuj-all: podgląd');
  verifyRuns.add(G);
  assert((await click('dod:wer:start', OWNER)).all.includes('już trwa') && !members.get(NEW).roles.cache.has(R_VER), 'weryfikacja nie rusza dwa razy naraz');
  verifyRuns.delete(G);
  await click('dod:wer:start', OWNER);
  same([OWNER, STAFF, LOW, HIGH, NEW, CLIENT, BOT].map((m) => members.get(m).roles.cache.has(R_VER)), [true, true, true, true, true, false, false], 'zweryfikowani');
  assert((await run('zweryfikuj-all', OWNER)).all.includes('Wszyscy') && !verifyRuns.size, 'drugi raz nie ma kogo');
  updateGuild(G, (x) => { delete x.blacklist[CLIENT]; });

  // Statystyki i liczniki.
  updateGuild(G, (x) => { x.lcHistory = [{ at: Date.now(), amount: 100, clientId: NEW }, { at: old(80), amount: 900, clientId: NEW }, { at: old(24 * 20), amount: 50, clientId: NEW }]; });
  same(periodStats(guild(G)).map((p) => [p.count, p.total]), [[1, 100], [2, 1000], [3, 1050]], 'dzisiaj, 7 i 30 dni');
  assert(text(liveStatsView(guild(G))).includes('900,00 PLN') && totalVolume(guild(G)) === 3000, 'największa wymiana i suma');

  // Panele: każdy da się wysłać i odświeżyć, a własny tekst zostaje.
  assert(Object.keys(PANEL_TYPES).length >= 28 && commands.get('panel').data.toJSON().options[0].choices.length === 25, 'lista paneli');
  assert((await run('wyslij-panel', OWNER)).all.includes('dod:p:typ') && (await click('dod:p:typ', CLIENT, { values: ['admin'] })).all.includes('Zarządzanie serwerem'), '/wyslij-panel: dostęp');
  for (const typ of ['zglos', 'admin', 'rozliczenia', 'statystyki', 'wymiany', 'dane', 'propozycje', 'zaproszenia', 'powitania', 'informacja', 'regulaminex']) {
    assert((await click('dod:p:typ', OWNER, { values: [typ] })).all.includes(`dod:p:tu:${typ}`), `wybór panelu ${typ}`);
    await click(`dod:p:tu:${typ}`, OWNER, { ch: PAN });
    assert(guild(G).panels[typ]?.channelId === PAN, `panel ${typ} wysłany`);
    for (const size of ['# ', '']) for (const v of [].concat(PANEL_TYPES[typ].view(guild(G)))) { const [box] = styleComponents([v.toJSON()], size); assert(styleChars([box]) <= 4000 && styleCount([box]) <= 40 && JSON.stringify(box).includes('```'), `wygląd panelu ${typ}`); }
  }
  assert(!/undefined|NaN|\[object|\{nazwa\}/.test(['powitania', 'informacja', 'regulaminex'].map((t) => text(textPanelView(guild(G), t))).join()), 'teksty paneli');
  await click('dod:p:tekstform:informacja', OWNER, { modal: true, fields: { text: 'Mój tekst {nazwa}' } });
  assert(text(textPanelView(guild(G), 'informacja')).includes(`Mój tekst ${brand.name}`) && channels.get(PAN).msgs.get(guild(G).panels.informacja.messageId).body.includes('Mój tekst'), 'własny tekst panelu');
  await click('dod:p:tekstform:informacja', OWNER, { modal: true, fields: { text: '' } });
  assert(!guild(G).settings.panelText.informacja, 'powrót do domyślnego tekstu');
  await tickLiveStats(client2); const live = channels.get(PAN).msgs.get(guild(G).panels.statystyki.messageId); const edits = live.edits ?? 0;
  await tickLiveStats(client2); assert((live.edits ?? 0) === edits, 'statystyki bez zmian nie są edytowane');
  dg.memberCount = 78; await tickLiveStats(client2); assert(live.edits === edits + 1 && live.body.includes('78'), 'statystyki po zmianie');

  // Propozycja i zaproszenia z panelu, każdy przycisk nieznanej części ma odpowiedź.
  updateGuild(G, (x) => { x.settings.propozycjeChannelId = PAN; });
  assert((await click('dod:prop:open', NEW)).modals.length === 1 && (await click('dod:prop:form', NEW, { modal: true, fields: { text: 'Dodajcie nową metodę' } })).all.includes('Propozycja dodana'), 'propozycja z panelu');
  assert((await click('dod:i:moje', NEW)).out.length === 1 && (await click('dod:i:top', NEW)).out.length === 1 && (await click('dod:dane:open', NEW)).out.length === 1 && (await click('dod:nieznane', NEW)).all.includes('nie jest już dostępna'), 'pozostałe przyciski');

  // Widoki w limitach Discorda także przy długich listach.
  updateGuild(G, (x) => { for (let k = 0; k < 60; k++) { x.blacklist[id(200 + k)] = { reason: 'z'.repeat(300), at: k }; x.tickets[`t${k}`] = { channelId: id(300 + k), type: 'wymiana', userId: NEW, claimedBy: HIGH, openedAt: k + 1, form: wym(10) }; x.rozliczenia[`r${k}`] = { ...R, id: `r${k}`, status: 'pending', at: k + 1 }; } x.settings.antiLink.allowDomains = Array.from({ length: 40 }, (_, k) => `domena${k}.pl`); });
  const g = guild(G);
  const many = [blacklistView(g), blacklistView(g, 9), openTicketsView(g), settleAdminView(g), settleHistoryView(g, HIGH), feeSettingsView(g, 'x'), settingsView(g), staffListView(g, Array.from({ length: 60 }, () => members.get(HIGH))), manageView(dg, g, members.get(HIGH), 'x'), panelPickView(g), panelSendView(g, 'informacja', 'x'), notifyView(g, HIGH), mySettleView(g, HIGH)];
  for (const v of many) for (const size of ['# ', '']) { const [box] = styleComponents([v.toJSON()], size); assert(styleChars([box]) <= 4000 && styleCount([box]) <= 40 && JSON.stringify(box).includes('```'), `limit i wygląd: ${text(v).slice(0, 60)}`); }

  await new Promise((r) => realTimeout(r, 30)); // powiadomienia wysyłane w tle
  [chainFetch, ltcPriceCache] = kept;
  delete store.guilds[G];
  clearTimeout(saveTimer);
  rmSync(join(guildsDir, G), { recursive: true, force: true });
  console.log('✅ Tickety, limity, kody, rozliczenia, prowizje, klucz rangi, statystyki i panele dodatkowe przeszły sprawdzenie.');
}
