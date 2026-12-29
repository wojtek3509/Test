/** Sprawdzenie offline: ochrona, QR, nasłuch, lista oszustów, wezwania, captcha, /nuke. */
async function extraTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error(`Test nie przeszedł: ${msg}`); };
  const text = (v) => { const out = []; const walk = (l) => (l ?? []).forEach((x) => { if (x.content) out.push(x.content); if (x.label) out.push(x.label); if (x.custom_id) out.push(x.custom_id); if (x.url) out.push(x.url); walk(x.components); }); walk([].concat(v.components ?? v).map((x) => x.toJSON?.() ?? x)); return out.join('\n'); };
  const G = '1000000000000000900', [OWNER, BAD, OK1, CLIENT, EXCH] = ['901', '902', '903', '904', '905'].map((x) => `1000000000000000${x}`);
  const map = (list) => new Map(list.map((x) => [x.id, x]));
  const sent = [];
  const mkChannel = (id, name, extra = {}) => ({ id, name, type: ChannelType.GuildText, rawPosition: 1, parentId: null, isTextBased: () => true, permissionOverwrites: { cache: new Map() },
    messages: { fetch: async (m) => ({ id: m, edit: async (p) => sent.push({ to: id, edit: m, body: text(p) }), delete: async () => {} }) },
    send: async (p) => { sent.push({ to: id, body: text(p) }); return { id: `m${sent.length}` }; }, ...extra });
  const mkMember = (id, roles = [], extra = {}) => { const m = { id, user: { id, username: `u${id.slice(-3)}`, bot: false, createdTimestamp: Date.now() - 400 * 86_400_000 }, _roles: roles.map((r) => r.id), done: [],
    roles: { cache: map(roles), set: async (keep) => { m.done.push(`roles:${keep.join()}`); }, add: async (r) => { m.done.push(`add:${r}`); } }, kick: async () => { m.done.push('kick'); }, ban: async () => { m.done.push('ban'); }, send: async () => {}, ...extra }; return m; };
  const role = (id, extra = {}) => ({ id, name: `r${id}`, managed: false, editable: true, hoist: false, mentionable: false, permissions: 0n, ...extra });
  const channels = new Map();
  const roles = new Map();
  const members = new Map();
  let n = 0;
  const dg = { id: G, name: 'Test', ownerId: OWNER, bans: { create: async (id) => sent.push({ to: 'ban', body: id }) }, client: { user: { id: '1' }, users: { fetch: async (id) => ({ id, send: async (p) => sent.push({ to: `dm:${id}`, body: text(p) }) }) } },
    members: { cache: members, fetch: async (id) => { if (!members.has(id)) throw new Error('brak'); return members.get(id); } },
    roles: { cache: roles, create: async (o) => { const r = role(`10000000000000008${10 + n++}`, o); roles.set(r.id, r); return r; } },
    channels: { cache: channels, fetch: async (id) => channels.get(id) ?? null, create: async (o) => { const c = mkChannel(`10000000000000008${10 + n++}`, o.name, { created: o, type: o.type }); channels.set(c.id, c); return c; } } };
  for (const m of [mkMember(OWNER), mkMember(BAD, [role('r1'), role('r2', { managed: true })]), mkMember(OK1), mkMember(CLIENT), mkMember(EXCH)]) members.set(m.id, m);
  ochronaDelay = async () => {};
  delete store.guilds[G];
  const LOG = '1000000000000000700', CH = '1000000000000000701';
  channels.set(LOG, mkChannel(LOG, 'logi-ochrony'));
  const reset = (patch = {}) => { sent.length = 0; nukeHits.clear(); nukeDone.clear(); joinHits.clear(); raidUntil.clear(); removedItems.clear(); for (const m of members.values()) m.done.length = 0;
    updateGuild(G, (x) => { Object.assign(x.settings, { ochrona: { ...OCHRONA, ...patch }, logChannels: { ochrona: LOG } }); }); };
  const D = AuditLogEvent.ChannelDelete;

  // Anty-nuke: wyłączony nic nie robi; próg; zaufani, właściciel i sam bot są bezpieczni.
  reset();
  for (let k = 0; k < 6; k++) assert(!(await onAuditEntry({ action: D, executorId: BAD, targetId: `${k}` }, dg)), 'anty-nuke wyłączony');
  reset({ nuke: true, zaufani: [OK1] });
  for (const who of [OWNER, OK1, '1', null]) for (let k = 0; k < 6; k++) assert(!(await onAuditEntry({ action: D, executorId: who, targetId: `${k}` }, dg)), 'anty-nuke: zaufani');
  assert(!(await onAuditEntry({ action: AuditLogEvent.MessageDelete, executorId: BAD, targetId: '1' }, dg)) && !nukeHits.size, 'anty-nuke: zwykłe akcje się nie liczą');
  // Usunięte: kategoria + kanał w niej (z panelem bota) + rola → kara i przywrócenie z nowymi ID.
  const CAT = '1000000000000000702', ROLE = '1000000000000000703';
  updateGuild(G, (x) => { x.settings.lcChannelId = CH; x.settings.staffRoleId = ROLE; x.panels = { oszusci: { channelId: CH, messageId: 'stara' } }; });
  members.get(OK1)._roles = [ROLE];
  rememberRemoved(dg, 'channel', mkChannel(CH, 'legit', { parentId: CAT, permissionOverwrites: { cache: map([{ id: ROLE, type: 0, allow: 1n, deny: 0n }]) } }));
  rememberRemoved(dg, 'channel', mkChannel(CAT, 'kategoria', { type: ChannelType.GuildCategory }));
  rememberRemoved(dg, 'role', role(ROLE, { name: 'Administracja' }));
  assert(!(await onAuditEntry({ action: D, executorId: BAD, targetId: CH }, dg)) && !(await onAuditEntry({ action: D, executorId: BAD, targetId: CAT }, dg)), 'anty-nuke: poniżej progu');
  assert(await onAuditEntry({ action: AuditLogEvent.RoleDelete, executorId: BAD, targetId: ROLE }, dg), 'anty-nuke: próg');
  assert(members.get(BAD).done.join() === 'roles:r2', `anty-nuke: zabrane rangi, rola zarządzana zostaje (${members.get(BAD).done})`);
  const gx = guild(G);
  const back = channels.get(gx.settings.lcChannelId);
  assert(back?.name === 'legit' && back.created.permissionOverwrites[0].id === gx.settings.staffRoleId && channels.get(back.created.parent)?.name === 'kategoria' && roles.get(gx.settings.staffRoleId)?.name === 'Administracja', 'anty-nuke: kategoria, kanał, rola i ustawienia wracają');
  assert(members.get(OK1).done.join() === `add:${gx.settings.staffRoleId}` && gx.panels.oszusci.channelId === back.id && gx.panels.oszusci.messageId !== 'stara', 'anty-nuke: osoby odzyskują rolę, panel wysłany od nowa');
  assert(sent.some((x) => x.to === LOG && x.body.includes('usunięcie kanału × 2') && x.body.includes('kanały `2` • role `1`')) && sent.some((x) => x.to === `dm:${OWNER}`), 'anty-nuke: log i DM do właściciela');
  // Obcy bot wylatuje od razu, kara „ban” działa także dla osoby, która już wyszła.
  reset({ nuke: true, nukeKara: 'ban', nukeLimit: 2 });
  members.set('1000000000000000906', mkMember('1000000000000000906'));
  await onAuditEntry({ action: AuditLogEvent.BotAdd, executorId: BAD, targetId: '1000000000000000906' }, dg);
  assert(members.get('1000000000000000906').done.join() === 'kick', 'anty-nuke: obcy bot');
  for (let k = 0; k < 2; k++) await onAuditEntry({ action: D, executorId: '1000000000000000999', targetId: `${k}` }, dg);
  assert(sent.some((x) => x.to === 'ban' && x.body === '1000000000000000999'), 'anty-nuke: ban');

  // Anty-raid: próg, tryb raidu, koniec, wiek konta.
  const wejdz = (id, age = 400) => { const m = mkMember(id); m.guild = dg; m.user.createdTimestamp = Date.now() - age * 86_400_000; members.set(id, m); return m; };
  reset({ raid: true, raidLimit: 3 });
  const j = [1, 2, 3, 4].map((k) => wejdz(`100000000000000060${k}`));
  assert(!(await raidGuard(j[0])) && !(await raidGuard(j[1])) && await raidGuard(j[2]) && await raidGuard(j[3]) && j.every((m) => m.done.join() === 'kick'), 'anty-raid: od progu wszyscy wylatują');
  assert(sent.filter((x) => x.to === LOG).length === 1 && j.every((m) => raidKicked.has(m.id)), 'anty-raid: jeden alarm na raid, bez pożegnań');
  raidKicked.clear();
  raidUntil.clear(); joinHits.clear();
  assert(!(await raidGuard(wejdz('1000000000000000610'))), 'anty-raid: po raidzie można wchodzić');
  reset({ wiekKonta: 7 });
  assert(await raidGuard(wejdz('1000000000000000611', 2)) && !(await raidGuard(wejdz('1000000000000000612', 8))), 'wiek konta');

  // QR: poprawny PNG, polskie znaki, długi tekst.
  for (const t of ['ltc1qg82ytmnm7gq2wpmyh6sdr0c2c5qvbe8ufq8e5x', 'zażółć gęślą jaźń', 'x'.repeat(QR_MAX)]) { const png = qrPng(t); assert(png.subarray(1, 4).toString() === 'PNG' && png.readUInt32BE(16) >= 200 && png.readUInt32BE(16) === png.readUInt32BE(20), 'kod QR'); }

  // Nasłuch: adresy, dwie sieci, przejście „wykryta” → „potwierdzona”, bez powtórek i własnych wysyłek.
  const LTC = 'ltc1qg82ytmnm7gq2wpmyh6sdr0c2c5qvbe8ufq8e5x', SOL = '4Nd1mBQtrMJVYVfKf2PJy9NZUZdTAsp7D4xWLs4gDB4T';
  updateGuild(G, (x) => { clientOf(x, CLIENT).paymentData = { ltc: { text: 'x', copy: `litecoin:${LTC}` } }; clientOf(x, EXCH).paymentData = { sol: { text: 'x', copy: SOL } }; clientOf(x, OK1).paymentData = { crypto: { text: 'x', copy: SOL }, blik: { text: 'x', copy: '500600700' }, ltc: { text: 'x', copy: 'ltcmweb1qqtest0000000000000000000000' } }; });
  const g1 = guild(G);
  assert(watchedAddress(g1, CLIENT, 'ltc')?.address === LTC && watchedAddress(g1, EXCH, 'sol')?.coin === 'sol' && watchedAddress(g1, OK1, 'crypto')?.coin === 'sol' && !watchedAddress(g1, OK1, 'blik') && !watchedAddress(g1, OK1, 'ltc') && !watchedAddress(g1, BAD, 'ltc'), 'nasłuch: które adresy da się śledzić');
  assert(coinText(12_345_000n, 'ltc') === '0.12345' && coinText(100_000_000n, 'ltc') === '1' && coinText(1_500_000_000n, 'sol') === '1.5' && coinText(1_000_000_000_000n, 'sol') === '1000', 'nasłuch: kwoty');
  const TK = '1000000000000000710';
  channels.set(TK, mkChannel(TK, 'ticket'));
  updateGuild(G, (x) => { x.tickets[TK] = { channelId: TK, type: 'wymiana', userId: CLIENT, claimedBy: EXCH, claimedAt: Date.now(), form: { from: 'sol', to: 'ltc', amount: 100 } }; });
  assert(syncWatch(dg, guild(G).tickets[TK]).map((w) => `${w.kind}:${w.coin}:${w.userId}`).join() === `wyplata:ltc:${CLIENT},wplata:sol:${EXCH}`, 'nasłuch: wypłata klienta i wpłata do exchangera');
  let conf = 0; let mainDown = false; let final = 'confirmed'; const now = Math.floor(Date.now() / 1000);
  chainFetch = async (url, init) => {
    const json = (d) => ({ ok: true, json: async () => d });
    if (url.includes('coingecko')) return json({ solana: { pln: 600 } });
    if (url.includes('litecoinspace')) { if (mainDown) return { ok: false, status: 503 }; if (url.endsWith('height')) return json(100); return json([
      { txid: 'aaa', status: conf ? { confirmed: true, block_height: 101 - conf, block_time: now } : { confirmed: false }, vout: [{ scriptpubkey_address: LTC, value: 25_000_000 }, { scriptpubkey_address: 'inny', value: 5 }], vin: [] },
      { txid: 'reszta', status: { confirmed: true, block_height: 90, block_time: now }, vout: [{ scriptpubkey_address: LTC, value: 1_000_000 }], vin: [{ prevout: { scriptpubkey_address: LTC, value: 9_000_000 } }] },
      { txid: 'stara', status: { confirmed: true, block_height: 5, block_time: now - 90_000 }, vout: [{ scriptpubkey_address: LTC, value: 70_000_000 }], vin: [] }]); }
    if (url.includes('blockcypher')) return json({ txrefs: [{ tx_hash: 'aaa', tx_input_n: -1, value: 25_000_000, confirmations: conf, received: new Date().toISOString() }] });
    if (url.includes('solana') || url.includes('publicnode')) { const { method } = JSON.parse(init.body); if (url.includes('api.mainnet')) return { ok: false, status: 429 }; return json({ result: method === 'getSignaturesForAddress' ? [{ signature: 'sss', blockTime: now, confirmationStatus: final }, { signature: 'zla', err: {}, blockTime: now }, { signature: 'dawna', blockTime: now - 9000, confirmationStatus: 'finalized' }] : { meta: { err: null, preBalances: [1, 0], postBalances: [0, 2_000_000_000] }, transaction: { message: { accountKeys: [{ pubkey: 'ktos' }, { pubkey: SOL }] } } } }); }
    return { ok: false, status: 404 };
  };
  ltcPriceCache = { at: Date.now(), pln: 400 };
  const client2 = { guilds: { cache: new Map([[G, dg]]) } };
  const tick = async () => { sent.length = 0; await tickWatch(client2); return sent.filter((x) => x.to === TK).map((x) => `${x.edit ? 'edycja' : 'nowa'}:${/× (.*?)```/.exec(x.body)?.[1]}`); };
  let got = await tick();
  assert(got.join() === 'nowa:WYPŁATA WYKRYTA,nowa:WPŁATA WYKRYTA', `nasłuch: obie wykryte (${got})`);
  assert(sent.some((x) => x.body.includes('0.25 LTC') && x.body.includes('100,00 PLN') && x.body.includes('litecoinspace.org/tx/aaa')) && sent.some((x) => x.body.includes('2 SOL') && /1.?200,00 PLN/.test(x.body)), 'nasłuch: kwoty, kurs i link');
  assert((await tick()).length === 0, 'nasłuch: bez powtórek');
  conf = 1; final = 'finalized'; mainDown = true;
  got = await tick();
  assert(got.join() === 'edycja:WYPŁATA POTWIERDZONA,edycja:WPŁATA POTWIERDZONA', `nasłuch: potwierdzone, zapasowe źródła (${got})`);
  assert((await tick()).length === 0, 'nasłuch: po potwierdzeniu cisza');
  // Zmiana danych, exchangera i metody w trakcie: stare wpisy zostają, dochodzą nowe, bez powtórek.
  updateGuild(G, (x) => { x.tickets[TK].claimedBy = OK1; x.tickets[TK].form.from = 'crypto'; });
  const w2 = syncWatch(dg, guild(G).tickets[TK]);
  assert(w2.map((w) => `${w.kind}:${w.userId}`).join() === `wyplata:${CLIENT},wplata:${OK1}` && Object.keys(w2[0].seen).join() === 'aaa' && syncWatch(dg, guild(G).tickets[TK]).every((w, k) => w === w2[k]), 'nasłuch: nowy exchanger i metoda');
  updateGuild(G, (x) => { x.settings.watchPayouts = false; });
  assert(syncWatch(dg, guild(G).tickets[TK]).length === 0 && !guild(G).tickets[TK].watch, 'nasłuch wyłączony');

  // Captcha: dobra odpowiedź, zła, cudza i przeterminowana.
  updateGuild(G, (x) => { x.settings.claimCaptcha = true; });
  const mk = (id = EXCH, ch = TK) => { const i = { user: { id }, channel: { id: ch }, out: [], reply: async (p) => i.out.push(text(p)), update: async (p) => i.out.push(text(p)), deferUpdate: async () => i.out.push('dalej') }; return i; };
  const ask = async (id) => { const i = mk(id); assert(await claimCaptcha(i, guild(G)), 'captcha: pyta'); const keys = [...i.out[0].matchAll(/ticket:claim:(\w+):(\w+)/g)].map((m) => [m[1], m[2]]); assert(keys.length === 5 && !i.out[0].includes('🍎 jabłko'), 'captcha: 5 przycisków'); return keys; };
  let keys = await ask(EXCH);
  const right = captchas.get(keys[0][0]).right;
  let i2 = mk('inna'); assert(await claimCaptcha(i2, guild(G), keys.find((k) => k[1] === right)), 'captcha: cudza');
  keys = await ask(EXCH);
  i2 = mk(); assert(!(await claimCaptcha(i2, guild(G), keys.find((k) => k[1] === captchas.get(keys[0][0]).right))) && i2.out[0] === 'dalej', 'captcha: dobra odpowiedź przepuszcza');
  i2 = mk(); assert(await claimCaptcha(i2, guild(G), keys[0]), 'captcha: ta sama drugi raz nie działa');
  keys = await ask(EXCH);
  i2 = mk(); assert(await claimCaptcha(i2, guild(G), keys.find((k) => k[1] !== captchas.get(keys[0][0]).right)) && i2.out[0].includes('Zła odpowiedź'), 'captcha: zła odpowiedź');
  i2 = mk(); assert(await claimCaptcha(i2, guild(G)) && i2.out[0].includes('Zła odpowiedź'), 'captcha: chwila przerwy po pomyłce');
  updateGuild(G, (x) => { x.settings.claimCaptcha = false; });
  assert(!(await claimCaptcha(mk(), guild(G))), 'captcha wyłączona');

  // Lista oszustów i wezwania: widoki mieszczą się w limicie, ostrzeżenie w tickecie.
  updateGuild(G, (x) => { for (let k = 0; k < 40; k++) x.scammers[`10000000000000004${10 + k}`] = { reason: 'y'.repeat(300), at: k, proof: 'https://example.com/a' }; x.scammers[CLIENT] = { reason: 'nie zapłacił', at: 99 }; });
  const g2 = guild(G);
  for (const v of [scamListView(g2), scamListView(g2, 3), scamListView(g2, 99), scamCard(CLIENT, g2.scammers[CLIENT], g2), oszusciPanelView(g2), ochronaView(dg, g2), callView(g2, { id: 'a', userId: OK1, channelId: CH, reason: 'x', at: 1 }), callView(g2, { id: 'a', userId: OK1, channelId: CH, reason: 'x', at: 1, by: OWNER, takenAt: 2 }), qrView(g2, 'x'.repeat(QR_MAX), 'x'), paymentCardView(g2, CLIENT, 'ltc', 'klient')]) {
    for (const size of ['# ', '']) { const [c] = styleComponents([v.toJSON()], size); assert(styleChars([c]) <= 4000 && styleCount([c]) <= 40 && JSON.stringify(c).includes('```'), 'nowe panele w limicie i w nowym wyglądzie'); }
  }
  assert(text(scamListView(g2, 99)).includes('strona **3/3**') && text(scamCheckView(g2, CLIENT)).includes('nie zapłacił') && text(scamCheckView(g2, OK1)).includes('nie ma na liście'), 'lista oszustów');
  assert(text(exchangeCardView(g2.tickets[TK], g2)).includes('jest na liście oszustów') && text(paymentCardView(g2, CLIENT, 'ltc', 'klient')).includes(`dane:qr:${CLIENT}:ltc`), 'ostrzeżenie w tickecie i przycisk QR');

  // /nuke: nowy kanał, stary usunięty, ustawienia przepisane, tylko dla administratora.
  reset();
  const old = mkChannel('1000000000000000720', 'czat', { rawPosition: 4 });
  let deleted = false; let position = null;
  old.clone = async () => { const c = mkChannel('1000000000000000721', 'czat', { setPosition: async (p) => { position = p; } }); channels.set(c.id, c); return c; };
  old.delete = async () => { deleted = true; };
  channels.set(old.id, old);
  updateGuild(G, (x) => { x.settings.opinieChannelId = old.id; x.panels = { regulamin: { channelId: old.id, messageId: 'stara' } }; });
  const ni = (admin) => { const i = { guildId: G, guild: dg, user: { id: OWNER, tag: 'szef', toString: () => '<@1>' }, member: { permissions: { has: () => admin }, roles: { cache: new Map() } }, out: [], reply: async (p) => i.out.push(text(p)), deferUpdate: async () => {}, editReply: async (p) => i.out.push(text(p)) }; return i; };
  const no = ni(false); await nukeChannel(no, old.id);
  assert(!deleted && no.out[0].includes('Tylko administrator'), '/nuke: tylko administrator');
  await nukeChannel(ni(true), old.id);
  assert(deleted && position === 4 && guild(G).settings.opinieChannelId === '1000000000000000721' && guild(G).panels.regulamin.messageId !== 'stara' && sent.some((x) => x.to === LOG && x.body.includes('NUKE KANAŁU')), '/nuke: kanał od nowa, ustawienia i panel zostają');

  // Folder tylko z dziennikiem: bot startuje z domyślnymi ustawieniami.
  store.guilds[G] = {};
  assert(guild(G).settings.minFee === defaultMinFee && guild(G).tickets, 'serwer bez zapisanych ustawień');

  delete store.guilds[G];
  clearTimeout(saveTimer);
  rmSync(join(guildsDir, G), { recursive: true, force: true });
  chainFetch = (...a) => fetch(...a);
  console.log('✅ Ochrona, kody QR, nasłuch LTC / SOL, lista oszustów, wezwania, captcha i /nuke przeszły sprawdzenie.');
}
