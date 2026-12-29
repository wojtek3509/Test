// ═══ TICKETY, KADRA, ROZLICZENIA I PANELE DODATKOWE ═══════════════════

const btn = (id, label, emoji, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(style);
const linkBtn = (url, label) => new ButtonBuilder().setLabel(label).setStyle(ButtonStyle.Link).setURL(url);
const channelUrl = (guildId, channelId) => `https://discord.com/channels/${guildId}/${channelId}`;
const inputField = (id, label, { long = false, required = true, max = 100, min = null, value = null, hint = null, about = null } = {}) => {
  const input = new TextInputBuilder().setCustomId(id).setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(required).setMaxLength(max);
  if (min) input.setMinLength(min);
  if (value) input.setValue(String(value).slice(0, max));
  if (hint) input.setPlaceholder(hint);
  const l = new LabelBuilder().setLabel(label).setTextInputComponent(input);
  return about ? l.setDescription(about) : l;
};
const infoModal = (id, title, ...fields) => new ModalBuilder().setCustomId(id).setTitle(title).addLabelComponents(...fields);
const fieldText = (i, id) => (i.fields.getTextInputValue(id) ?? '').trim();
const tidyText = (s) => String(s ?? '').replace(/[`\n]/g, ' ').trim();
/** „12,5” → 12.5, a zły zapis → null. */
const parseAmount = (s) => { const t = String(s ?? '').replace(/\s|zł|pln|%/gi, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t) * 100) / 100 : null; };
const editV2 = (i, container) => i.editReply({ components: [].concat(container), flags: V2 });

// ─── Przełączniki (/ustawienia i Panel Admina) ─────────────────────────

const TOGGLES = {
  claimCaptcha: ['Captcha przy przejmowaniu', 'Kliknięcie właściwego emoji przed przejęciem ticketu', false],
  limitView: ['Tickety według limitu', 'Ticket widzą tylko exchangerzy z wystarczającym limitem', true],
  watchPayouts: ['Nasłuch LTC / SOL', 'Bot wykrywa wpłatę i wypłatę w tickecie', true],
  safeCodes: ['Kody BLIK / PSC w okienku', 'Kod widzi tylko exchanger, który przejął ticket', true],
  autoQr: ['QR do adresów krypto', 'Adres LTC, BTC, ETH, SOL albo TRON w tickecie dostaje kod QR', true],
  reminders: ['Przypomnienia dla klienta', 'DM po 6 h bez zamknięcia ticketu albo bez legit checka', true],
  nickTags: ['Oznaczenia w nickach', '[NO LIMIT], [URLOP] i [ZAWIESZONY] obok [LIMIT …]', true],
};
const flag = (g, key) => g.settings[key] ?? TOGGLES[key][2];
const PROTECTIONS = {
  nuke: ['Anty-nuke', 'Kara za masowe usuwanie kanałów i ról, bany, dodanie bota'],
  raid: ['Anty-raid', 'Wyrzucanie przy masowych wejściach'],
  link: ['Anty-link', 'Usuwanie linków poza dozwolonymi domenami'],
};
const protectionOn = (g, key) => (key === 'link' ? g.settings.antiLink.enabled : ochronaOf(g)[key]);

function settingsView(g) {
  const row = (on, name, about) => `> ${on ? emojis.like : emojis.no} × **${name}**\n> -# ${about}`;
  const all = [
    ...Object.entries(PROTECTIONS).map(([k, [name, about]]) => [`o:${k}`, name, about, protectionOn(g, k)]),
    ...Object.entries(TOGGLES).map(([k, [name, about]]) => [`t:${k}`, name, about, flag(g, k)]),
  ];
  const domains = g.settings.antiLink.allowDomains ?? [];
  return plnPanel({ title: 'Ustawienia', emoji: '⚙️', g,
    blocks: [
      all.slice(0, 3).map(([, n, a, on]) => row(on, n, a)).join('\n'),
      all.slice(3).map(([, n, a, on]) => row(on, n, a)).join('\n'),
      [['Dozwolone linki', domains.length ? domains.slice(0, 15).map(code).join(', ') : code('brak')], ['Pierwszeństwo właścicieli', code(g.settings.ownerFirst ? `${g.settings.ownerFirst} s` : 'wyłączone')],
        ['Priorytet VIP', code(g.settings.vipAmount ? `od ${plnShort(g.settings.vipAmount)}` : 'wyłączony')]],
      `> -# ${emojis.bell} × Progi i kary ochrony ustawisz przez \`/ochrona\`. Zmienia ją tylko właściciel serwera.`,
    ],
    selects: [new StringSelectMenuBuilder().setCustomId('dod:u').setPlaceholder('👇 ︲ Włącz albo wyłącz').addOptions(all.map(([value, label, about, on]) => ({ label: `${on ? 'Wyłącz' : 'Włącz'}: ${label}`.slice(0, 100), value, description: about.slice(0, 100), emoji: on ? emojis.no : emojis.like })))] });
}
async function toggleSetting(i, g, value) {
  const [kind, key] = value.split(':');
  if (kind === 'o' ? !PROTECTIONS[key] : !TOGGLES[key]) return replyFail(i, 'Nie ma takiego ustawienia.');
  if (!isAdmin(i.member)) return replyFail(i, 'Ustawienia zmienia tylko administrator serwera.');
  if (kind === 'o' && key !== 'link' && i.guild.ownerId !== i.user.id && !(await isOwnerMember(i.guild, g, i.user.id))) return replyFail(i, 'Ochronę ustawia tylko **właściciel** serwera.');
  const gg = updateGuild(i.guildId, (x) => {
    if (kind === 't') x.settings[key] = !flag(x, key);
    else if (key === 'link') x.settings.antiLink.enabled = !x.settings.antiLink.enabled;
    else { const o = ochronaOf(x); x.settings.ochrona = { ...o, [key]: !o[key] }; }
  });
  await i.update(v2(settingsView(gg)));
  const name = (kind === 'o' ? PROTECTIONS : TOGGLES)[key][0];
  await logTo(i.guild, 'ochrona', actionPanel('Zmiana ustawień', '⚙️', [['Ustawienie', name], ['Teraz', code((kind === 'o' ? protectionOn(gg, key) : flag(gg, key)) ? 'włączone' : 'wyłączone')], ['Zmienił', `${i.user}`]], colors.gold, gg));
  if (key === 'limitView') await syncAllLimitViews(i.guild);
}
command(
  new SlashCommandBuilder().setName('ustawienia').setDescription('Włącz albo wyłącz ochronę i funkcje ticketów').setDMPermission(false).setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async (i) => (isAdmin(i.member) ? replyV2(i, settingsView(guild(i.guildId))) : replyFail(i, 'Tylko administrator serwera.')),
);

// ─── Nick: [LIMIT …], [NO LIMIT], [URLOP], [ZAWIESZONY] ────────────────

const NICK_TAGS = /\[\s*(?:no limit|urlop|zawieszony)\s*\]/gi;
function nickFor(g, member, limit, state = null) {
  const tags = flag(g, 'nickTags');
  const name = String(member.displayName ?? member.user.username).replace(NICK_TAGS, '').trim();
  const clean = nickWithLimit({ displayName: name, user: member.user }, state && tags ? null : limit);
  const tag = tags ? state ?? (limit === 0 ? 'NO LIMIT' : null) : null;
  return tag ? `${clean.slice(0, 32 - tag.length - 3)} [${tag}]` : clean;
}
async function setNick(member, nick, reason) {
  if (!member || (member.nickname ?? member.displayName) === nick) return true;
  return member.setNickname(nick, reason).then(() => true).catch(() => false);
}
/** Urlop: [URLOP] w nicku, a po powrocie znowu limit (limit wpisany tylko w nicku trafia do bazy, żeby nie zginął). */
async function vacationNick(dg, member, on) {
  if (!member) return;
  const g = guild(dg.id);
  const limit = exchangerLimit(g, member);
  if (on && limit != null && g.exchangers?.[member.id]?.limit == null) updateGuild(dg.id, (x) => { exchanger(x, member.id).limit = limit; });
  await setNick(member, nickFor(g, member, limit, g.exchangers?.[member.id]?.suspended ? 'ZAWIESZONY' : on ? 'URLOP' : null), on ? 'Urlop' : 'Koniec urlopu');
}

// ─── Kto widzi wolny ticket ────────────────────────────────────────────
// Ticket widzą exchangerzy, ale osoby z limitem niższym niż kwota dostają na tym kanale zakaz podglądu (ticket.hidden).

const onVacation = (g, id) => Boolean(g.urlopy?.[id]?.approved && g.urlopy[id].to > Date.now());
function tooLowFor(dg, g, t) {
  const role = dg.roles.cache.get(g.settings.exchangerRoleId);
  if (!flag(g, 'limitView') || !role || t.type !== 'wymiana' || t.claimedBy || t.releaseAt) return [];
  const amount = ticketAmountPln(t);
  return [...(role.members?.values() ?? [])].filter((m) => {
    if (m.user.bot || isStaff(m, g) || m.id === t.userId || t.added?.includes(m.id)) return false;
    const limit = exchangerLimit(g, m);
    return limit > 0 && amount > limit;
  }).map((m) => m.id).slice(0, 80);
}
async function syncLimitView(dg, t) {
  const g = guild(dg.id);
  if (t.closedAt || t.claimedBy || t.releaseAt) return false;
  const want = tooLowFor(dg, g, t);
  const have = t.hidden ?? [];
  const off = have.filter((id) => !want.includes(id));
  const on = want.filter((id) => !have.includes(id));
  if (!off.length && !on.length) return false;
  const ow = (dg.channels.cache.get(t.channelId) ?? (await dg.channels.fetch(t.channelId).catch(() => null)))?.permissionOverwrites;
  if (!ow) return false;
  for (const id of on) await ow.edit(id, { ViewChannel: false }, { type: OverwriteType.Member, reason: 'Limit niższy niż kwota ticketu' }).catch(() => {});
  for (const id of off) await ow.delete(id, 'Limit wystarcza na ten ticket').catch(() => {});
  updateGuild(dg.id, (x) => { if (x.tickets[t.channelId]) x.tickets[t.channelId].hidden = want; });
  return true;
}
async function syncAllLimitViews(dg) {
  for (const t of Object.values(guild(dg.id).tickets)) if (t.type === 'wymiana' && !t.closedAt && !t.claimedBy) await syncLimitView(dg, t).catch((e) => console.warn('Widoczność ticketu:', e.message));
}
/** Osoba dodana ręcznie widzi ticket mimo niskiego limitu. */
function noteAdded(t, uid, add) {
  if (!t) return;
  t.added = (t.added ?? []).filter((x) => x !== uid);
  if (add) t.added.push(uid);
  if (t.hidden) t.hidden = t.hidden.filter((x) => x !== uid);
}

// ─── Pierwszeństwo właścicieli i powiadomienia exchangerów ─────────────

const TICKET_VIEW = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks];
/** Ile sekund nową wymianę widzą tylko właściciele (0 = od razu wszyscy). */
function ownerFirstFor(dg, g, type, creatorId) {
  const s = g.settings.ownerFirst ?? 0;
  const owner = dg.roles.cache.get(ownerRoleId(dg, g));
  if (!s || type !== 'wymiana' || !g.settings.exchangerRoleId || !owner) return 0;
  return [...(owner.members?.values() ?? [])].some((m) => !m.user.bot && m.id !== creatorId) ? s : 0;
}
async function releaseTicket(dg, channelId) {
  const t = guild(dg.id).tickets[channelId];
  if (!t?.releaseAt) return false;
  const g = updateGuild(dg.id, (x) => { delete x.tickets[channelId].releaseAt; });
  if (t.closedAt || t.claimedBy) return false;
  const role = g.settings.exchangerRoleId;
  const ch = await dg.channels.fetch(channelId).catch(() => null);
  if (!ch || !role) return false;
  await syncLimitView(dg, t); // najpierw zakazy, potem rola - nikt nie zobaczy ticketu ponad limit
  await setClaimVisibility(ch, g, null);
  await ch.send(v2(notice(`${emojis.bell} **Ticket czeka na exchangera** - kto pierwszy, ten lepszy.`), { content: `<@&${role}>`, allowedMentions: { roles: [role] } })).catch(() => {});
  await notifyExchangers(dg, t);
  return true;
}
const newTicketView = (g, t, guildId) => plnPanel({ title: 'Nowa wymiana', emoji: '🔔', g, blocks: [[
  line(emojis.exchange, `**${methods[t.form.from]?.label ?? t.form.from}** ${emojis.arrow} **${methods[t.form.to]?.label ?? t.form.to}**`), line(emojis.money, `**Kwota:** **${code(`${money(t.form.amount)} ${t.form.currency ?? 'PLN'}`)}**`),
  `> -# ${emojis.bell} × Powiadomienia wyłączysz w Panelu exchangera.`]], buttons: [linkBtn(channelUrl(guildId, t.channelId), 'OTWÓRZ TICKET')] });
async function notifyExchangers(dg, t) {
  if (t.type !== 'wymiana') return 0;
  const g = guild(dg.id);
  const amount = ticketAmountPln(t);
  let n = 0;
  for (const [id, ex] of Object.entries(g.exchangers)) {
    if (!ex.notify || id === t.userId || ex.suspended || ex.status === 'wyrzucony' || onVacation(g, id) || amount < (ex.notifyMin ?? 0)) continue;
    const m = await dg.members.fetch(id).catch(() => null);
    if (!m || !isExchanger(m, g)) continue;
    const limit = exchangerLimit(g, m);
    if (limit > 0 && amount > limit) continue;
    if (await m.send(v2(newTicketView(g, t, dg.id))).then(() => true).catch(() => false)) n++;
  }
  return n;
}
function notifyView(g, userId) {
  const ex = g.exchangers?.[userId] ?? {};
  return plnPanel({ title: 'Powiadomienia', emoji: '🔔', g, blocks: [[
    line(ex.notify ? emojis.like : emojis.no, `**Nowe wymiany w DM:** ${code(ex.notify ? 'włączone' : 'wyłączone')}`), line(emojis.money, `**Od kwoty:** ${code(ex.notifyMin ? plnShort(ex.notifyMin) : 'każda')}`),
    `> -# ${emojis.bell} × Dostajesz tylko wymiany w Twoim limicie, a na urlopie żadnych.`]],
  buttons: [btn('dod:n:zmien', ex.notify ? 'WYŁĄCZ' : 'WŁĄCZ', ex.notify ? emojis.no : emojis.like), btn('dod:n:kwota', 'OD KWOTY', emojis.money)] });
}

// ─── Kod BLIK / PSC w ukrytym okienku ──────────────────────────────────
// Kod jest tylko w pamięci bota: nie trafia na czat, do bazy ani do zapisu rozmowy.

const CODE_KINDS = { kodblik: ['kod BLIK', /^\d{6}$/, '6 cyfr', 10 * 60_000], psc: ['kod PSC', /^\d{16}$/, '16 cyfr', DAY_MS], pscnp: ['kod PSC', /^\d{16}$/, '16 cyfr', DAY_MS] };
const safeCodes = new Map(); // id → { guildId, channelId, for, code, until }
const codeAskView = (g, t) => plnPanel({ title: 'Podaj kod', emoji: '🔐', g, blocks: [[
  line(emojis.lockClosed, `**${upper(CODE_KINDS[t.form.from][0])}** wpisz przez przycisk poniżej.`), line(emojis.person, `Zobaczy go **tylko** <@${t.claimedBy}>.`), `> -# ${emojis.alert} × Nie wklejaj kodu na czacie.`]],
buttons: [btn('dod:kod:wpisz', 'WPISZ KOD', emojis.lockClosed)] });
const codeWaitView = (g, from) => plnPanel({ title: 'Poczekaj z kodem', emoji: '🔐', g, blocks: [[
  line(emojis.alert, `**Nie wysyłaj ${CODE_KINDS[from][0] === 'kod BLIK' ? 'kodu' : 'kodu ani paragonu'},** dopóki ktoś nie **przejmie ticketu.**`), line(emojis.lockClosed, 'Po przejęciu bot pokaże przycisk na kod - zobaczy go tylko Twój exchanger.')]] });
const codeModal = (from) => infoModal('dod:kod:form', 'Bezpieczny kod', inputField('code', `${upper(CODE_KINDS[from][0])}:`, { max: 30, min: 6, hint: `Same cyfry, ${CODE_KINDS[from][2]}` }));
async function askForCode(channel, g, t) {
  if (flag(g, 'safeCodes') && t.type === 'wymiana' && CODE_KINDS[t.form?.from]) await channel.send(v2(codeAskView(g, t), { content: `<@${t.userId}>`, allowedMentions: { users: [t.userId] } })).catch(() => {});
}
async function codeAction(i, g, action, id) {
  const t = g.tickets[i.channel.id];
  if (action === 'pokaz') {
    const c = safeCodes.get(id);
    if (!c || c.until < Date.now()) return replyFail(i, 'Ten kod już wygasł - poproś klienta o wpisanie go jeszcze raz.');
    if (c.for !== i.user.id || t?.claimedBy !== c.for) return replyFail(i, 'Kod widzi tylko exchanger, który przejął ten ticket.');
    return i.reply({ content: c.code, flags: MessageFlags.Ephemeral });
  }
  if (!t || t.closedAt || !CODE_KINDS[t.form?.from]) return replyFail(i, 'W tym tickecie nie ma kodu do podania.');
  if (i.user.id !== t.userId) return replyFail(i, 'Kod podaje tylko klient.');
  if (!t.claimedBy) return replyFail(i, 'Poczekaj, aż ktoś **przejmie ticket** - dopiero wtedy podaj kod.');
  if (action === 'wpisz') return i.showModal(codeModal(t.form.from));
  const [name, format, hint, ttl] = CODE_KINDS[t.form.from];
  const value = fieldText(i, 'code').replace(/[\s-]/g, '');
  if (!format.test(value)) return replyFail(i, `To nie wygląda na **${name}** - powinno być ${hint}.`);
  const key = randomBytes(6).toString('hex');
  safeCodes.set(key, { guildId: i.guildId, channelId: i.channel.id, for: t.claimedBy, code: value, until: Date.now() + ttl });
  await i.channel.send(v2(plnPanel({ title: 'Kod gotowy', emoji: '🔐', g, blocks: [[line(emojis.lockClosed, `Klient podał **${name}**.`), line(emojis.person, `Zobaczy go **tylko** <@${t.claimedBy}>.`)]],
    buttons: [btn(`dod:kod:pokaz:${key}`, 'POKAŻ KOD', emojis.search)] }), { content: `<@${t.claimedBy}>`, allowedMentions: { users: [t.claimedBy] } }));
  return replyOk(i, `Kod wysłany - widzi go tylko <@${t.claimedBy}>.`);
}
const CODE_ON_CHAT = { kodblik: /(?<!\d)\d{3}[\s-]?\d{3}(?!\d)/, psc: /(?<!\d)(?:\d{4}[\s-]?){3}\d{4}(?!\d)/ };
CODE_ON_CHAT.pscnp = CODE_ON_CHAT.psc;
/** Klient wysłał kod na czat, zanim ktoś przejął ticket: wiadomość znika, zanim ktokolwiek wykorzysta kod. */
async function guardCode(msg, g, t) {
  if (!flag(g, 'safeCodes') || t.closedAt || t.claimedBy || msg.author.id !== t.userId || !CODE_ON_CHAT[t.form?.from]?.test(msg.content)) return false;
  await msg.delete().catch(() => {});
  await tempNotice(msg.channel, `${msg.author}, usunąłem Twój kod. Podaj go **dopiero po przejęciu ticketu** - bot pokaże przycisk **WPISZ KOD**.`, 30_000);
  return true;
}

// ─── QR do adresu krypto wklejonego w tickecie ─────────────────────────

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58decode(s) {
  let n = 0n;
  for (const ch of s) { const k = B58.indexOf(ch); if (k < 0) return null; n = n * 58n + BigInt(k); }
  const out = [];
  for (; n > 0n; n >>= 8n) out.unshift(Number(n & 255n));
  for (const ch of s) { if (ch !== '1') break; out.unshift(0); }
  return Buffer.from(out);
}
const sha256 = (b) => createHash('sha256').update(b).digest();
/** Adres base58 z poprawną sumą kontrolną → numer sieci, inaczej null. */
function b58net(s) {
  const b = b58decode(s);
  return b?.length === 25 && sha256(sha256(b.subarray(0, 21))).subarray(0, 4).equals(b.subarray(21)) ? b[0] : null;
}
const NETS = { 0: 'BTC', 5: 'BTC', 48: 'LTC', 50: 'LTC', 65: 'TRON' };
function cryptoAddress(word) {
  if (/^(bc1|ltc1)[02-9ac-hj-np-z]{20,87}$/i.test(word) && (word === word.toLowerCase() || word === word.toUpperCase())) return /^bc1/i.test(word) ? 'BTC' : 'LTC';
  if (/^0x[0-9a-f]{40}$/i.test(word)) return 'ETH';
  if (!/^[1-9A-HJ-NP-Za-km-z]{25,44}$/.test(word)) return null;
  return NETS[b58net(word)] ?? (word.length >= 32 && b58decode(word)?.length === 32 ? 'SOL' : null);
}
async function autoQr(msg, g, t) {
  if (!flag(g, 'autoQr') || t.closedAt || !msg.content) return 0;
  const words = msg.content.split(/[\s,;<>()`*|"']+/).map((w) => w.replace(/^(?:bitcoin|litecoin|ethereum|solana|tron):/i, '').replace(/[?#].*$/, '').replace(/[.!:]+$/, ''));
  const found = [...new Set(words)].map((w) => [w, cryptoAddress(w)]).filter(([w, net]) => net && !t.qr?.includes(w)).slice(0, 2);
  for (const [address, net] of found) {
    updateGuild(msg.guild.id, (x) => { const tk = x.tickets[t.channelId]; if (tk) tk.qr = [...(tk.qr ?? []), address].slice(-20); });
    await msg.channel.send(v2(qrView(g, address, `adres **${net}**`), { files: [new AttachmentBuilder(qrPng(address), { name: 'qr.png' })], allowedMentions: { parse: [] } })).catch(() => {});
  }
  return found.length;
}

// ─── Przypomnienia dla klienta i opóźnione pokazanie ticketu ───────────

const REMIND_MS = 6 * 3_600_000;
const remindView = (g, t, guildId) => plnPanel({ title: t.vouchTemplate ? 'Zostaw legit check' : 'Twój ticket czeka', emoji: t.vouchTemplate ? '⭐' : '⏰', g, blocks: [t.vouchTemplate
  ? [line(emojis.like, '**Wymiana zakończona** - zostaw nam jeszcze **legit check.**'), g.settings.lcChannelId ? line(emojis.pen, `Skopiuj wzór poniżej i wklej na <#${g.settings.lcChannelId}>.`) : null]
  : [line(emojis.timer, `Twój ticket jest otwarty ${ts(t.openedAt, 'R')}.`), line(emojis.pen, t.claimedBy ? `Zajmuje się nim <@${t.claimedBy}> - zajrzyj, czy na coś nie czeka.` : 'Szukamy exchangera - napisz na tickecie, jeśli coś się zmieniło.')]],
buttons: [linkBtn(channelUrl(guildId, t.channelId), 'OTWÓRZ TICKET')] });
/** Czy pora przypomnieć: nazwa pola, w którym zapisujemy przypomnienie, albo null. */
function reminderDue(t, now = Date.now()) {
  if (t.closedAt || !hasVouch(t) || t.lcCountedAt) return null;
  const key = t.vouchTemplate ? 'lcRemindedAt' : 'remindedAt';
  const age = now - (t.vouchTemplate ? t.realized?.at ?? now : t.openedAt ?? now);
  return !t[key] && age >= REMIND_MS && age < 48 * 3_600_000 ? key : null;
}
let ticketsBusy = false;
async function tickTickets(c) {
  if (ticketsBusy) return;
  ticketsBusy = true;
  try {
    const now = Date.now();
    for (const [key, x] of safeCodes) if (x.until < now) safeCodes.delete(key);
    for (const dg of c.guilds.cache.values()) {
      for (const t of Object.values(guild(dg.id).tickets)) {
        if (t.closedAt) continue;
        if (t.releaseAt && t.releaseAt <= now) await releaseTicket(dg, t.channelId); // np. po restarcie bota w trakcie odliczania
        else if (t.type === 'wymiana' && !t.claimedBy) await syncLimitView(dg, t);
        const key = flag(guild(dg.id), 'reminders') ? reminderDue(t, now) : null;
        if (!key) continue;
        updateGuild(dg.id, (x) => { x.tickets[t.channelId][key] = now; });
        const u = await c.users.fetch(t.userId).catch(() => null);
        await u?.send(v2(remindView(guild(dg.id), t, dg.id))).catch(() => {});
        if (t.vouchTemplate) await u?.send({ content: t.vouchTemplate, allowedMentions: { parse: [] } }).catch(() => {});
      }
      await autoSettle(dg, now).catch((e) => console.error('Automatyczne rozliczenia:', e.message));
    }
  } finally { ticketsBusy = false; }
}

// ─── Komendy ticketów ──────────────────────────────────────────────────

const ticketHere = (i, g) => { const t = g.tickets[i.channel?.id]; return t && !t.closedAt ? t : null; };
command(
  new SlashCommandBuilder().setName('przejmij').setDescription('Przejmij ten ticket').setDMPermission(false),
  async (i) => {
    const g = guild(i.guildId);
    const t = ticketHere(i, g);
    return t ? claimTicket(i, g, t, []) : replyFail(i, 'Użyj tej komendy na kanale otwartego ticketu.');
  },
);
command(
  new SlashCommandBuilder().setName('wezwij').setDescription('Wezwij klienta (albo inną osobę) na ten ticket').setDMPermission(false)
    .addUserOption((o) => o.setName('user').setDescription('Kogo (domyślnie klient z tego ticketu)')),
  async (i) => {
    const g = guild(i.guildId);
    const t = ticketHere(i, g);
    if (!t) return replyFail(i, 'Użyj tej komendy na kanale otwartego ticketu.');
    if (!canManageTicket(i.member, g, t)) return replyFail(i, 'Wzywać może exchanger z tego ticketu i administracja.');
    const user = i.options.getUser('user') ?? (await i.client.users.fetch(t.userId).catch(() => null));
    if (!user || user.bot) return replyFail(i, 'Nie mogę wezwać tej osoby.');
    const m = await i.guild.members.fetch(user.id).catch(() => null);
    if (!m) return replyFail(i, 'Tej osoby nie ma na serwerze.');
    if (i.channel.permissionsFor?.(m)?.has(PermissionFlagsBits.ViewChannel) === false) return replyFail(i, `<@${user.id}> nie widzi tego ticketu - najpierw \`/dodaj-osobe\`.`);
    const wait = (t.summons?.[user.id] ?? (user.id === t.userId ? t.lastSummonAt : 0) ?? 0) + SUMMON_GAP;
    if (wait > Date.now()) return replyFail(i, `Ta osoba była już wzywana - kolejne wezwanie ${ts(wait, 'R')}.`);
    await i.deferReply({ flags: V2_EPHEMERAL });
    const sent = await user.send(v2(summonDmView(i.channel.id))).then(() => true).catch(() => false);
    if (sent) updateGuild(i.guildId, (x) => { const tk = x.tickets[i.channel.id]; (tk.summons ??= {})[user.id] = Date.now(); if (user.id === tk.userId) tk.lastSummonAt = Date.now(); });
    return editV2(i, sent ? ok(`Wysłano wezwanie do <@${user.id}> w DM.`) : fail(`<@${user.id}> ma zablokowane wiadomości prywatne.`));
  },
);
for (const add of [true, false]) command(
  new SlashCommandBuilder().setName(add ? 'dodaj-osobe' : 'usun-osobe').setDescription(add ? 'Dodaj osobę do tego ticketu' : 'Usuń osobę z tego ticketu').setDMPermission(false)
    .addUserOption((o) => o.setName('user').setDescription('Osoba z serwera').setRequired(true)),
  async (i) => {
    const g = guild(i.guildId);
    const t = ticketHere(i, g);
    if (!t) return replyFail(i, 'Użyj tej komendy na kanale otwartego ticketu.');
    if (!canManageTicket(i.member, g, t)) return replyFail(i, 'Osoby dodaje i usuwa exchanger z tego ticketu albo administracja.');
    const { id } = i.options.getUser('user');
    const m = await i.guild.members.fetch(id).catch(() => null);
    if (!m || m.user.bot) return replyFail(i, 'Wybierz osobę z serwera (nie bota).');
    if (!add && (id === t.userId || id === t.claimedBy)) return replyFail(i, 'Nie możesz usunąć **właściciela ticketu** ani **exchangera**, który go prowadzi.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const ow = i.channel.permissionOverwrites;
    const done = await (add ? ow.edit(id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true, EmbedLinks: true }, { reason: `Dodany do ticketu • ${i.user.tag}` }) : ow.delete(id, `Usunięty z ticketu • ${i.user.tag}`))
      .then(() => true).catch((e) => { console.error('Osoba w tickecie:', e.message); return false; });
    if (!done) return editV2(i, fail('Nie udało się zmienić uprawnień - bot potrzebuje „Zarządzanie kanałami”.'));
    updateGuild(i.guildId, (x) => noteAdded(x.tickets[i.channel.id], id, add));
    await i.channel.send(v2(notice(`### ${add ? emojis.like : emojis.no} × <@${id}> ${add ? 'został **dodany** do ticketu' : 'został **usunięty** z ticketu'} przez <@${i.user.id}>.`, add ? colors.success : colors.danger), { allowedMentions: { users: add ? [id] : [] } })).catch(() => {});
    return editV2(i, ok(add ? `<@${id}> dodany do ticketu.` : `<@${id}> usunięty z ticketu.`));
  },
);
command(
  new SlashCommandBuilder().setName('autolc-all').setDescription('Automatyczne LC we wszystkich zrealizowanych ticketach (po 30 min bez LC)').setDMPermission(false),
  async (i) => commands.get('autolc').run(i),
);
command(
  new SlashCommandBuilder().setName('ticket-clear').setDescription('Posprzątaj po ticketach: usuń kanały zamkniętych i wpisy bez kanału').setDMPermission(false),
  async (i) => {
    if (!isStaff(i.member, guild(i.guildId))) return replyFail(i, 'Tylko administracja.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const { channels, records } = await clearTickets(i.guild);
    return editV2(i, actionPanel('Sprzątanie ticketów', '🧹', [['Usunięte kanały zamkniętych ticketów', code(channels)], ['Zamknięte wpisy bez kanału', code(records)], ['Otwarte tickety', `${code(Object.values(guild(i.guildId).tickets).filter((t) => !t.closedAt).length)} zostają bez zmian`]], colors.success, guild(i.guildId)));
  },
);
async function clearTickets(dg) {
  const out = { channels: 0, records: 0 };
  const live = await dg.channels.fetch().catch(() => null);
  if (!live) return out; // bez pełnej listy kanałów nic nie ruszamy
  for (const t of Object.values(guild(dg.id).tickets)) {
    const ch = live.get(t.channelId);
    if (t.closedAt && ch && Date.now() - t.closedAt > 60_000) { if (await ch.delete('Sprzątanie zamkniętych ticketów').then(() => true).catch(() => false)) out.channels++; }
    if (!t.closedAt && !ch) { updateGuild(dg.id, (x) => Object.assign(x.tickets[t.channelId], { closedAt: Date.now(), status: 'closed', reason: 'Kanał nie istnieje' })); out.records++; }
  }
  return out;
}
command(
  new SlashCommandBuilder().setName('captcha').setDescription('Captcha przy przejmowaniu ticketów').setDMPermission(false)
    .addBooleanOption((o) => o.setName('enabled').setDescription('Włączyć?').setRequired(true)),
  async (i) => {
    if (!isStaff(i.member, guild(i.guildId))) return replyFail(i, 'Tylko administracja.');
    const on = i.options.getBoolean('enabled');
    updateGuild(i.guildId, (x) => { x.settings.claimCaptcha = on; });
    return replyOk(i, on ? 'Captcha **włączona** - przed przejęciem trzeba kliknąć właściwe emoji.' : 'Captcha **wyłączona.**');
  },
);
command(
  new SlashCommandBuilder().setName('captcha-bypass').setDescription('Nadaj rangę - ta osoba przejmuje tickety bez captchy').setDMPermission(false)
    .addUserOption((o) => o.setName('user').setDescription('Komu').setRequired(true)),
  async (i) => {
    const g = guild(i.guildId);
    if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
    const user = i.options.getUser('user');
    const roleId = await bypassRole(i.guild, 'captchaBypassRoleId');
    const err = await giveBypassRole(i, roleId, user);
    if (err) return replyFail(i, err);
    return replyV2(i, memberCardView('Bypass captchy', user, [['Użytkownik', `<@${user.id}>`], ['Ranga', `<@&${roleId}>`], ['Przejmowanie', code('bez captchy')]], g));
  },
);

// ─── Zgłoszenie oszusta ────────────────────────────────────────────────

const scamReportModal = () => infoModal('ticket:form:oszust', 'Zgłoś oszusta',
  inputField('scammer', 'KOGO ZGŁASZASZ:', { min: 2, about: 'ID albo nick osoby.', hint: 'Przykład: 123456789012345678' }),
  inputField('details', 'CO SIĘ STAŁO:', { long: true, min: 10, max: 1500 }),
  inputField('proofs', 'DOWODY:', { long: true, max: 900, required: false, about: 'Linki do zdjęć. Zrzuty ekranu możesz też wysłać na tickecie.' }));
const reportPanelView = (g) => plnPanel({ title: 'Zgłoś oszusta', emoji: '🚨', g, blocks: [[
  line(emojis.alert, '**Ktoś Cię oszukał** albo próbował? Zgłoś go, a sprawdzimy sprawę.'), line(emojis.search, 'Przygotuj **ID osoby** i **dowody** - zrzuty rozmów, potwierdzenia przelewów.'),
  `> -# ${emojis.bell} × Za fałszywe zgłoszenia grozi kara.`]], buttons: [btn('ticket:openoszust', 'ZGŁOŚ OSZUSTA', emojis.alert), btn('osz:sprawdz', 'SPRAWDŹ OSOBĘ', emojis.search)] });
const scamAddModal = (t) => infoModal('dod:o:form', 'Dodaj do listy oszustów',
  inputField('id', 'ID OSOBY:', { min: 17, max: 25, value: /\d{17,20}/.exec(t?.form?.scammer ?? '')?.[0] }),
  inputField('reason', 'POWÓD:', { min: 3, max: 300, value: tidyText(t?.form?.details).slice(0, 300) }),
  inputField('proof', 'LINK DO DOWODU:', { required: false, max: 300, value: /https?:\/\/\S+/.exec(t?.form?.proofs ?? '')?.[0] }));
const scamAppealModal = (uid) => infoModal(`dod:o:odwolanie:${uid}`, 'Odwołanie', inputField('text', 'DLACZEGO MAMY CIĘ USUNĄĆ Z LISTY:', { long: true, min: 10, max: 1000 }));
async function scamAction(i, g, action, uid) {
  if (action === 'odwolaj' || action === 'odwolanie') {
    const rec = g.scammers[uid];
    if (i.user.id !== uid) return replyFail(i, 'Odwołać się może tylko osoba z listy.');
    if (!rec) return replyFail(i, 'Nie ma Cię już na liście oszustów.');
    const open = Object.values(g.tickets).find((t) => t.type === 'odwolanie' && t.userId === uid && t.form?.scamList && !t.closedAt);
    if (open) return replyFail(i, `Masz już otwarte odwołanie: <#${open.channelId}>`);
    if (action === 'odwolaj') return i.showModal(scamAppealModal(uid));
    return createTicket(i, g, 'odwolanie', { scamList: true, reason: rec.reason, by: rec.by, text: fieldText(i, 'text') });
  }
  if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
  if (action === 'dodaj') return i.showModal(scamAddModal(g.tickets[i.channel.id]));
  if (action === 'zdejmij') {
    await i.deferReply({ flags: V2_EPHEMERAL });
    return editV2(i, (await removeScammer(i.guild, uid, i.user)) ? ok(`<@${uid}> zdjęty z listy oszustów.`) : fail('Tej osoby nie ma już na liście oszustów.'));
  }
  const id = /\d{17,20}/.exec(fieldText(i, 'id'))?.[0];
  const proof = fieldText(i, 'proof');
  if (!id) return replyFail(i, 'To nie jest ID. ID to sam numer, np. `123456789012345678`.');
  if (proof && !cleanLink(proof)) return replyFail(i, 'Dowód musi być linkiem `https://…`.');
  await i.deferReply({ flags: V2_EPHEMERAL });
  const user = await i.client.users.fetch(id).catch(() => null);
  return editV2(i, ok(await addScammer(i.guild, { id, username: user?.username ?? null }, { reason: fieldText(i, 'reason'), proof: cleanLink(proof), by: i.user })));
}
command(
  new SlashCommandBuilder().setName('dodaj-dowod').setDescription('Dodaj dowód do osoby z listy oszustów').setDMPermission(false)
    .addUserOption((o) => o.setName('user').setDescription('Osoba albo jej ID').setRequired(true))
    .addStringOption((o) => o.setName('proof').setDescription('Link do dowodu').setMaxLength(300))
    .addAttachmentOption((o) => o.setName('image').setDescription('Albo zdjęcie z dowodem')),
  async (i) => {
    const g = guild(i.guildId);
    if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
    const { id } = i.options.getUser('user');
    const link = i.options.getString('proof');
    if (!g.scammers[id]) return replyFail(i, 'Tej osoby nie ma na liście oszustów - dodaj ją przez `/oszusci dodaj`.');
    if (link && !cleanLink(link)) return replyFail(i, 'Dowód musi być linkiem `https://…` albo zdjęciem.');
    const proof = cleanLink(link) ?? i.options.getAttachment('image')?.url;
    if (!proof) return replyFail(i, 'Podaj link w polu **proof** albo dodaj zdjęcie w polu **image**.');
    if (scamProofs(g.scammers[id]).length >= 5) return replyFail(i, 'Ta osoba ma już 5 dowodów, a więcej nie zmieści się na karcie.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const gg = updateGuild(i.guildId, (x) => { (x.scammers[id].proofs ??= []).push(proof); });
    const rec = gg.scammers[id];
    const ch = rec.messageId ? await i.guild.channels.fetch(rec.channelId).catch(() => null) : null;
    await (await ch?.messages.fetch(rec.messageId).catch(() => null))?.edit(v2(scamCard(id, rec, gg))).catch(() => {});
    return editV2(i, [ok(`Dowód dodany (${scamProofs(rec).length}/5).`), scamCard(id, rec, gg)]);
  },
);

// ─── /blacklista ───────────────────────────────────────────────────────

function blacklistView(g, page = 1) {
  const all = Object.entries(g.blacklist).sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0));
  const pages = Math.max(1, Math.ceil(all.length / 15));
  const n = Math.min(Math.max(1, page), pages);
  const nav = (to, label, off) => new ButtonBuilder().setCustomId(`dod:bl:${to}`).setLabel(label).setStyle(ButtonStyle.Secondary).setDisabled(off);
  return plnPanel({ title: 'Blacklista', emoji: '🏴', g, blocks: [all.length ? all.slice((n - 1) * 15, n * 15).map(([id, r]) => `> ${emojis.banHammer} × <@${id}> \`${id}\` - ${code(tidyText(r.reason).slice(0, 80))}`).join('\n') : `> ${emojis.like} × Nikogo nie ma na blackliście.`,
    `> -# ${emojis.menu} × Razem **${all.length}** • strona **${n}/${pages}**`], buttons: pages > 1 ? [nav(n - 1, '‹ WSTECZ', n === 1), nav(n + 1, 'DALEJ ›', n === pages)] : [] });
}
command(
  new SlashCommandBuilder().setName('blacklista').setDescription('Blacklista serwera').setDMPermission(false)
    .addSubcommand((s) => s.setName('dodaj').setDescription('Dodaj osobę: bez ticketów, konkursów i weryfikacji')
      .addUserOption((o) => o.setName('user').setDescription('Osoba albo jej ID').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Powód').setRequired(true).setMaxLength(200))
      .addStringOption((o) => o.setName('proof').setDescription('Link do dowodu').setMaxLength(300)))
    .addSubcommand((s) => s.setName('usun').setDescription('Zdejmij osobę z blacklisty').addUserOption((o) => o.setName('user').setDescription('Osoba albo jej ID').setRequired(true)))
    .addSubcommand((s) => s.setName('sprawdz').setDescription('Czy osoba jest na blackliście').addUserOption((o) => o.setName('user').setDescription('Osoba albo jej ID').setRequired(true)))
    .addSubcommand((s) => s.setName('lista').setDescription('Pokaż całą blacklistę')),
  async (i) => {
    const g = guild(i.guildId);
    if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
    const sub = i.options.getSubcommand();
    if (sub === 'lista') return replyV2(i, blacklistView(g));
    const { id } = i.options.getUser('user');
    if (sub === 'sprawdz') return g.blacklist[id] ? replyV2(i, blacklistCard(id, g.blacklist[id], g)) : replyOk(i, `<@${id}> **nie jest** na blackliście.`);
    const proof = sub === 'dodaj' ? i.options.getString('proof') : null;
    if (proof && !cleanLink(proof)) return replyFail(i, 'Dowód musi być linkiem `https://…`.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    if (sub === 'usun') return editV2(i, (await removeFromBlacklist(i.guild, id, i.user.id)) ? ok(`<@${id}> zdjęty z blacklisty.`) : fail('Tej osoby nie ma na blackliście.'));
    await addToBlacklist(i.guild, id, { reason: tidyText(i.options.getString('reason')) || 'brak', proof: cleanLink(proof), by: i.user.id, at: Date.now() });
    return editV2(i, ok(`<@${id}> dodany na blacklistę${g.settings.blChannelId ? ` - karta na <#${g.settings.blChannelId}>` : ' (kanał na karty: `/setup kanaly blacklista:#kanał`)'}.`));
  },
);
command(
  new SlashCommandBuilder().setName('unban').setDescription('Odbanuj osobę').setDMPermission(false).setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName('user').setDescription('ID zbanowanej osoby').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Powód').setMaxLength(300)),
  async (i) => {
    const user = i.options.getUser('user');
    const reason = tidyText(i.options.getString('reason')) || 'brak';
    await i.deferReply({ flags: V2_EPHEMERAL });
    const err = await i.guild.bans.remove(user.id, `${reason} • ${i.user.tag}`).then(() => null).catch((e) => e);
    if (err) return editV2(i, fail(err.code === 10026 ? `<@${user.id}> nie ma bana na tym serwerze.` : 'Nie mogę zdjąć bana - bot potrzebuje uprawnienia „Banowanie członków”.'));
    await logTo(i.guild, 'ochrona', actionPanel('Unban', '🕊️', [['Osoba', `<@${user.id}> \`${user.id}\``], ['Powód', code(reason)], ['Moderator', `${i.user}`]], colors.success, guild(i.guildId)));
    return editV2(i, ok(`<@${user.id}> odbanowany - może wrócić na serwer.`));
  },
);

// ─── Prowizje: masowa zmiana i ustawienia ──────────────────────────────

/** „8” = ustaw na 8, „+1” / „-0,5” = zmień o tyle. */
function parseRateChange(s) {
  const m = /^([+-])?\s*(\d+(?:[.,]\d+)?)\s*%?$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const n = Number(m[2].replace(',', '.'));
  return m[1] ? { change: m[1] === '-' ? -n : n } : { set: n };
}
/** Zmienia stawki od razu dla wielu kierunków. Zwraca, ile się zmieniło (poprzednie są w settings.ratesBackup). */
function bulkRates(x, by, { from = null, to = null, set = null, change = 0, minFee = null }) {
  const s = x.settings;
  s.ratesBackup = { rates: { ...s.rates }, minFees: { ...s.minFees }, minFee: s.minFee, at: Date.now(), by };
  let n = 0;
  if (set != null || change) for (const [key, old] of Object.entries(s.rates)) {
    const [a, b] = key.split('>');
    if ((from && a !== from) || (to && b !== to)) continue;
    const value = Math.min(50, Math.max(0, Math.round((set ?? old + change) * 100) / 100));
    if (value !== old) { s.rates[key] = value; n++; }
  }
  if (minFee != null && from) { if (s.minFees[from] !== minFee) n++; s.minFees[from] = minFee; }
  return n;
}
function feeSettingsView(g, note = null) {
  const s = g.settings;
  const sources = prowizjeSources(g);
  const undo = s.ratesBackup;
  return plnPanel({ title: 'Ustawienia prowizji', emoji: '💱', g,
    blocks: [
      note ? line(emojis.like, note) : null,
      [['Minimalna prowizja', code(`${money(s.minFee)} PLN`)], ['Oddaje exchanger', code(pct(serverShare(g)))], ['Kierunki z ustawioną stawką', code(Object.keys(s.rates).length)]],
      sources.map((m) => { const own = Object.entries(s.rates).filter(([k]) => k.startsWith(`${m}>`)).map(([, v]) => v); const lo = Math.min(...own), hi = Math.max(...own);
        return `> ${methods[m].emoji} × **${methods[m].label}:** ${own.length ? code(lo === hi ? pct(lo) : `${pct(lo)} - ${pct(hi)}`) : code('domyślnie')} • min. ${code(`${money(minFeeOf(g, m))} PLN`)}`; }).join('\n').slice(0, 2500),
      `> -# ${emojis.bell} × Wybierz metodę, żeby zmienić jej minimalną prowizję albo wszystkie stawki naraz. Jeden kierunek: \`/prowizje ustaw\`.`,
    ],
    selects: sources.length ? [new StringSelectMenuBuilder().setCustomId('dod:prow:metoda').setPlaceholder('👇 ︲ Wybierz metodę').addOptions(sources.slice(0, 25).map((m) => ({ label: methods[m].label, value: m, emoji: methods[m].emoji })))] : [],
    buttons: [btn('dod:prow:metoda:all', 'WSZYSTKIE NARAZ', emojis.exchange), ...(undo ? [btn('dod:prow:cofnij', 'COFNIJ OSTATNIĄ ZMIANĘ', emojis.no)] : [])] });
}
const feeModal = (m) => infoModal(`dod:prow:form:${m}`, `Prowizje: ${m === 'all' ? 'wszystkie' : methods[m].label}`.slice(0, 45),
  inputField('rate', 'STAWKI:', { required: false, max: 10, about: '8 = ustaw wszystkie na 8%, +1 albo -0,5 = zmień o tyle.', hint: 'Puste = bez zmian' }),
  ...(m === 'all' ? [] : [inputField('min', 'MINIMALNA PROWIZJA (PLN):', { required: false, max: 10, hint: 'Puste = bez zmian' })]));
async function feeAction(i, g, action, m) {
  if (!isAdmin(i.member)) return replyFail(i, 'Prowizje zmienia tylko administrator.');
  if (action === 'metoda') { const key = m ?? i.values?.[0]; return key === 'all' || methods[key] ? i.showModal(feeModal(key)) : replyFail(i, 'Nie ma takiej metody.'); }
  if (action === 'cofnij') {
    const b = g.settings.ratesBackup;
    if (!b) return replyFail(i, 'Nie ma czego cofnąć.');
    const gg = updateGuild(i.guildId, (x) => { Object.assign(x.settings, { rates: b.rates, minFees: b.minFees, minFee: b.minFee }); delete x.settings.ratesBackup; });
    await i.update(v2(feeSettingsView(gg, '**Przywrócono** prowizje sprzed ostatniej zmiany.')));
    return refreshPanel(i.guild, 'prowizje');
  }
  const rate = fieldText(i, 'rate');
  const min = m === 'all' ? '' : fieldText(i, 'min');
  const change = rate ? parseRateChange(rate) : {};
  if (!change || (min && parseAmount(min) == null)) return replyFail(i, 'Zły zapis. Stawki: `8`, `+1` albo `-0,5`, a minimalna prowizja to sama kwota, np. `4`.');
  if (!rate && !min) return replyFail(i, 'Nic nie wpisano - prowizje zostają bez zmian.');
  return applyBulkRates(i, { from: m === 'all' ? null : m, ...change, minFee: min ? parseAmount(min) : null });
}
async function applyBulkRates(i, o) {
  let n = 0;
  const g = updateGuild(i.guildId, (x) => { n = bulkRates(x, i.user.id, o); });
  const scope = `${o.from ? methods[o.from].label : 'wszystkie'} ${emojis.arrow} ${o.to ? methods[o.to].label : 'wszystkie'}`;
  const what = [o.set != null ? `stawka ${pct(o.set)}` : o.change ? `${o.change > 0 ? '+' : '-'}${pct(Math.abs(o.change))}` : null, o.minFee != null ? `min. ${money(o.minFee)} PLN` : null].filter(Boolean).join(', ');
  await (i.isModalSubmit?.() && i.isFromMessage?.() ? i.update(v2(feeSettingsView(g, `**Zmieniono:** ${code(n)} • ${scope}`))) : replyV2(i, feeSettingsView(g, `**Zmieniono:** ${code(n)} • ${scope}`)));
  if (n) await logTo(i.guild, 'prowizje', actionPanel('Zmiana prowizji', '💱', [['Kierunki', scope], ['Zmiana', code(what)], ['Zmienionych', code(n)], ['Zmienił', `${i.user}`]], colors.gold, g));
  await refreshPanel(i.guild, 'prowizje');
}

// ─── Zarządzanie exchangerem i Panel Admina ────────────────────────────

const shareOf = (g, ex) => ex?.share ?? serverShare(g);
const slotsText = (n) => (n ? String(n) : 'bez limitu');
/** Limit kwoty i liczby ticketów naraz. Zwraca kartę zmiany i ostrzeżenia. */
async function setLimits(dg, member, { amount = null, tickets = null }, by) {
  const g = guild(dg.id);
  const role = g.settings.exchangerRoleId;
  const give = amount != null && role && !member.roles.cache.has(role) && !onVacation(g, member.id);
  const before = [exchangerLimit(g, member), maxClaimedOf(g, member.id)];
  const roleOk = give ? await member.roles.add(role, 'Limit realizatora').then(() => true).catch(() => false) : true;
  const gg = updateGuild(dg.id, (x) => {
    const e = exchanger(x, member.id);
    if (amount != null) { e.limit = amount; if (e.status === 'wyrzucony') e.status = 'active'; if (give && roleOk) e.roleSince = Date.now(); }
    if (tickets != null) { x.settings.claimLimits ??= {}; if (tickets === DEFAULT_MAX_CLAIMED) delete x.settings.claimLimits[member.id]; else x.settings.claimLimits[member.id] = tickets; }
  });
  const nickOk = amount == null || await setNick(member, nickFor(gg, member, amount, onVacation(gg, member.id) ? 'URLOP' : null), 'Limit realizatora');
  const was = (a, b) => (a === b ? code(b) : `${code(a)} ${emojis.arrow} ${code(b)}`);
  const view = memberCardView('Limit exchangera', member.user, [['Exchanger', `<@${member.id}>`], ['Limit kwoty', was(limitText(before[0]), limitText(exchangerLimit(gg, member)))], ['Ticketów naraz', was(slotsText(before[1]), slotsText(maxClaimedOf(gg, member.id)))],
    give && roleOk ? ['Nadana ranga', `<@&${role}>`] : null, ['Zmienił', `<@${by}>`]], gg, { color: colors.success });
  await postZmiany(dg, view, member.id);
  await syncAllLimitViews(dg);
  return [view, ...(roleOk ? [] : [warn('Nie mogę nadać roli Exchangera - rola bota musi być wyżej.')]), ...(nickOk ? [] : [warn('Limit zapisany, ale nie mogę zmienić nicku tej osoby - rola bota musi być wyżej.')])];
}
command(
  new SlashCommandBuilder().setName('ustaw-limit').setDescription('Limit exchangera: kwota i liczba ticketów naraz').setDMPermission(false)
    .addUserOption((o) => o.setName('user').setDescription('Exchanger').setRequired(true))
    .addNumberOption((o) => o.setName('amount').setDescription('Limit w PLN (0 = bez limitu)').setMinValue(0))
    .addIntegerOption((o) => o.setName('tickets').setDescription('Ile ticketów naraz (0 = bez limitu)').setMinValue(0).setMaxValue(25)),
  async (i) => {
    const g = guild(i.guildId);
    if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
    const amount = i.options.getNumber('amount');
    const tickets = i.options.getInteger('tickets');
    if (amount == null && tickets == null) return replyFail(i, 'Podaj **amount** (limit w PLN) albo **tickets** (ile ticketów naraz).');
    const m = await i.guild.members.fetch(i.options.getUser('user').id).catch(() => null);
    if (!m || m.user.bot) return replyFail(i, 'Tej osoby nie ma na serwerze.');
    if (g.exchangers[m.id]?.suspended) return replyFail(i, 'Ta osoba jest zawieszona - najpierw `/unzawieszenie`.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    return editV2(i, await setLimits(i.guild, m, { amount, tickets }, i.user.id));
  },
);

function manageView(dg, g, m, note = null) {
  const ex = g.exchangers?.[m.id] ?? {};
  const vac = onVacation(g, m.id);
  const norma = normaOf(g);
  return plnPanel({ title: 'Zarządzanie exchangerem', emoji: '🛠️', g,
    blocks: [
      note ? line(emojis.like, note) : null,
      [['Exchanger', `<@${m.id}> ${code(m.user.username)}`], ['Status', ex.suspended ? `${code('zawieszony')} ${code(ex.suspendReason ?? '-')}` : vac ? `${code('urlop')} do ${ts(g.urlopy[m.id].to, 'f')}` : code(ex.status === 'wyrzucony' ? 'poza zespołem' : 'aktywny')],
        ['Limit kwoty', code(limitText(exchangerLimit(g, m)))], ['Ticketów naraz', `${code(openClaims(dg, g, m.id).length)} z ${code(slotsText(maxClaimedOf(g, m.id)))}`]],
      [['Wymiany', `${code(ex.exchangeCount ?? 0)} na ${code(`${money(ex.volume ?? 0)} PLN`)}`], ['Zarobki od rozliczenia', `${code(`${money(ex.unsettled ?? 0)} PLN`)}${norma ? ` • norma ${code(`${money(norma)} PLN`)}` : ''}`],
        [`Do oddania (${pct(shareOf(g, ex))})`, code(`${money(toSettle(g, ex))} PLN`)], ['Warny', code(`${ex.warnings?.length ?? 0}/${MAX_WARNS}`)]],
    ],
    rows: [
      [btn(`dod:z:limit:${m.id}`, 'LIMIT', emojis.wallet), btn(`dod:z:procent:${m.id}`, 'ROZLICZENIE %', emojis.dollar), btn(`dod:z:warn:${m.id}`, 'WARN', emojis.alert)],
      [ex.suspended ? btn(`dod:z:odwies:${m.id}`, 'ODWIEŚ', emojis.like, ButtonStyle.Success) : btn(`dod:z:zawies:${m.id}`, 'ZAWIEŚ', emojis.banHammer, ButtonStyle.Danger),
        btn(`dod:z:urlop:${m.id}`, 'ZAKOŃCZ URLOP', emojis.calendar).setDisabled(!vac), btn(`dod:z:odswiez:${m.id}`, 'ODŚWIEŻ', emojis.timer)],
    ] });
}
const MANAGE_FORMS = {
  limit: (g, id, m) => infoModal(`dod:z:limitform:${id}`, 'Limit exchangera', inputField('amount', 'LIMIT KWOTY (PLN):', { required: false, max: 10, value: g.exchangers?.[id]?.limit != null ? String(g.exchangers[id].limit) : exchangerLimit(g, m), about: '0 = bez limitu, puste = bez zmian.' }),
    inputField('tickets', 'TICKETÓW NARAZ:', { required: false, max: 2, value: String(maxClaimedOf(g, id)), about: '0 = bez limitu, puste = bez zmian.' })),
  procent: (g, id) => infoModal(`dod:z:procentform:${id}`, 'Rozliczenie', inputField('percent', 'ILE % PROWIZJI ODDAJE:', { required: false, max: 6, value: g.exchangers?.[id]?.share, about: `Puste = tak jak reszta (${pct(serverShare(g))}).` })),
  warn: (g, id) => infoModal(`dod:z:warnform:${id}`, 'Warn', inputField('reason', 'POWÓD:', { min: 2, max: 300 })),
  zawies: (g, id) => infoModal(`dod:z:zawiesform:${id}`, 'Zawieszenie', inputField('reason', 'POWÓD:', { min: 2, max: 300 })),
};
function setShare(guildId, userId, percent) {
  return updateGuild(guildId, (x) => { const e = exchanger(x, userId); if (percent == null) delete e.share; else e.share = percent; });
}
async function manageAction(i, g, action, uid) {
  if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
  const m = await i.guild.members.fetch(uid).catch(() => null);
  if (!m || m.user.bot) return replyFail(i, 'Tej osoby nie ma na serwerze.');
  const show = (note) => editV2(i, manageView(i.guild, guild(i.guildId), m, note));
  if (action === 'odswiez') return i.update(v2(manageView(i.guild, g, m)));
  if (action === 'limit' && g.exchangers[uid]?.suspended) return replyFail(i, 'Ta osoba jest zawieszona - najpierw ją odwieś.');
  if (MANAGE_FORMS[action]) return i.showModal(MANAGE_FORMS[action](g, uid, m));
  if (action === 'limitform') {
    const [a, n] = [fieldText(i, 'amount'), fieldText(i, 'tickets')];
    const amount = a ? parseAmount(a) : null;
    const tickets = n ? parseAmount(n) : null;
    if ((a && amount == null) || (n && (!Number.isInteger(tickets) || tickets > 25))) return replyFail(i, 'Limit to kwota w PLN, a liczba ticketów od 0 do 25.');
    if (amount == null && tickets == null) return replyFail(i, 'Nic nie wpisano - limit zostaje bez zmian.');
    await i.deferUpdate();
    const [, ...warnings] = await setLimits(i.guild, m, { amount, tickets }, i.user.id);
    return editV2(i, [manageView(i.guild, guild(i.guildId), m, '**Limit zapisany.**'), ...warnings]);
  }
  if (action === 'procentform') {
    const v = fieldText(i, 'percent');
    const p = v ? parseAmount(v) : null;
    if (v && (p == null || p > 100)) return replyFail(i, 'Podaj procent od 0 do 100.');
    await i.deferUpdate();
    setShare(i.guildId, uid, p);
    return show('**Procent rozliczenia zapisany.**');
  }
  const { error } = await exchangerTarget(i.guild, g, uid);
  if (error) return replyFail(i, error);
  await i.deferUpdate();
  if (action === 'warnform') { const { n } = await giveWarn(i.guild, m.user, i.user.id, tidyText(fieldText(i, 'reason')) || 'brak'); return show(`**Warn wystawiony** (${n}/${MAX_WARNS}).`); }
  if (action === 'zawiesform') {
    if (g.exchangers[uid]?.suspended) return show('Ta osoba jest już zawieszona.');
    await suspendExchanger(i.guild, uid, { by: i.user.id, reason: tidyText(fieldText(i, 'reason')) || 'brak' });
    return show('**Zawieszony** - zabrana rola i limit.');
  }
  if (action === 'odwies') { if (g.exchangers[uid]?.suspended) await unsuspendExchanger(i.guild, uid, { by: i.user.id }); return show('**Odwieszony** - rola i limit wróciły.'); }
  if (action === 'urlop') { const done = await endVacation(i.guild, uid); return show(done ? '**Urlop zakończony.**' : 'Ta osoba nie jest na urlopie.'); }
}
command(
  new SlashCommandBuilder().setName('zarzadzaj').setDescription('Panel jednego exchangera: limit, rozliczenie, warn, zawieszenie, urlop').setDMPermission(false)
    .addUserOption((o) => o.setName('user').setDescription('Exchanger').setRequired(true)),
  async (i) => {
    const g = guild(i.guildId);
    if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
    const m = await i.guild.members.fetch(i.options.getUser('user').id).catch(() => null);
    return m && !m.user.bot ? replyV2(i, manageView(i.guild, g, m)) : replyFail(i, 'Tej osoby nie ma na serwerze.');
  },
);

const ADMIN_MENU = {
  kadra: ['Lista exchangerów', 'Limit, status, legit checki i kwoty', () => emojis.partnership], tickety: ['Otwarte tickety', 'Kto prowadzi i jak długo trwają', () => emojis.folder],
  norma: ['Norma zarobków', 'Kto nie wyrobił normy', () => emojis.chart], rozliczenia: ['Rozliczenia', 'Kto nie zapłacił i ustawienia', () => emojis.dollar],
  prowizje: ['Prowizje', 'Stawki i minimalne prowizje', () => emojis.exchange], ustawienia: ['Ustawienia', 'Ochrona i funkcje ticketów', () => emojis.menu], statystyki: ['Statystyki', 'Dzisiaj, tydzień, miesiąc', () => emojis.puchar],
};
const adminPanelView = (g) => plnPanel({ title: 'Panel Admina', emoji: '🛡️', g, blocks: [[
  line(emojis.person, '**Exchanger:** wybierz osobę, żeby zmienić limit, rozliczenie, warny, zawieszenie albo urlop.'), line(emojis.menu, '**Reszta:** listy, prowizje, rozliczenia i ustawienia są w drugim menu.'),
  `> -# ${emojis.lockClosed} × Działa tylko dla administracji.`]],
selects: [new UserSelectMenuBuilder().setCustomId('dod:a:osoba').setPlaceholder('👇 ︲ Wybierz exchangera'),
  new StringSelectMenuBuilder().setCustomId('dod:a:menu').setPlaceholder('👇 ︲ Wybierz, co otworzyć').addOptions(Object.entries(ADMIN_MENU).map(([value, [label, description, emoji]]) => ({ label, value, description, emoji: emoji() })))] });
function staffListView(g, members) {
  const rows = members.map((m) => ({ m, ex: g.exchangers?.[m.id] ?? {} })).sort((a, b) => (b.ex.volume ?? 0) - (a.ex.volume ?? 0));
  return plnPanel({ title: 'Lista exchangerów', emoji: '👥', g, blocks: [rows.length ? rows.slice(0, 25).map(({ m, ex }) => `> ${ex.suspended ? emojis.no : onVacation(g, m.id) ? emojis.calendar : emojis.like} × <@${m.id}> • limit ${code(limitText(exchangerLimit(g, m)))} • LC ${code(ex.exchangeCount ?? 0)} • ${code(`${money(ex.volume ?? 0)} PLN`)}`).join('\n') : '> *Nikt nie ma jeszcze roli exchangera.*',
    `> -# ${emojis.bell} × Razem **${rows.length}**${rows.length > 25 ? ', pokazuję 25 z największą kwotą' : ''}.`] });
}
function openTicketsView(g) {
  const list = Object.values(g.tickets).filter((t) => !t.closedAt).sort((a, b) => a.openedAt - b.openedAt);
  return plnPanel({ title: 'Otwarte tickety', emoji: '📂', g, blocks: [list.length ? list.slice(0, 25).map((t) => `> ${emojis.arrow} × <#${t.channelId}> • ${t.vouchTemplate ? code('czeka na LC') : t.claimedBy ? `<@${t.claimedBy}>` : code('wolny')} • ${ts(t.openedAt, 'R')}`).join('\n') : `> ${emojis.like} × Nie ma otwartych ticketów.`,
    `> -# ${emojis.bell} × Razem **${list.length}**${list.length > 25 ? ', pokazuję 25 najstarszych' : ''}.`] });
}
async function adminAction(i, g, action) {
  if (!isStaff(i.member, g)) return replyFail(i, 'Ten panel jest tylko dla administracji.');
  const pick = i.values?.[0];
  if (action === 'osoba') {
    const m = await i.guild.members.fetch(pick).catch(() => null);
    return m && !m.user.bot ? replyV2(i, manageView(i.guild, g, m)) : replyFail(i, 'Wybierz osobę z serwera (nie bota).');
  }
  if (!ADMIN_MENU[pick]) return replyFail(i, 'Nie ma takiej opcji.');
  await i.deferReply({ flags: V2_EPHEMERAL });
  const views = {
    kadra: async () => staffListView(g, await kadraMembers(i.guild, g)), tickety: () => openTicketsView(g), norma: async () => normaView(g, normaOf(g) ? await normaStatus(i.guild, g) : []),
    rozliczenia: () => settleAdminView(g), prowizje: () => feeSettingsView(g), ustawienia: () => settingsView(g), statystyki: () => liveStatsView(g),
  };
  await editV2(i, await views[pick]());
  await refreshPanel(i.guild, 'admin'); // menu wraca do stanu „nic nie wybrano”
}

// ─── Rozliczenia: automat, minimum, procent osoby, sprawdzanie TXID ────

const WEEKDAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
function warsawClock(t = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(t).map((x) => [x.type, x.value]));
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), hour: Number(p.hour), key: warsawKey(new Date(t)) };
}
function autoSettleDue(a, t = Date.now()) {
  if (!a?.on) return false;
  const now = warsawClock(t);
  return now.day === a.day && now.hour >= a.hour && a.last !== now.key;
}
async function autoSettle(dg, now = Date.now()) {
  const a = guild(dg.id).settings.autoSettle;
  if (!autoSettleDue(a, now) || rozlRunning.has(dg.id)) return false;
  updateGuild(dg.id, (x) => { x.settings.autoSettle.last = warsawClock(now).key; }); // najpierw zapis - restart w trakcie nie wyśle rozliczeń drugi raz
  rozlRunning.add(dg.id);
  const nothing = async () => {};
  const bot = dg.client.user;
  try {
    await rozliczeniaRun({ guildId: dg.id, guild: dg, client: dg.client, user: bot, member: { id: bot.id, permissions: { has: () => true }, roles: { cache: new Map() } }, options: { getString: () => a.address }, deferReply: nothing, reply: nothing, editReply: nothing });
  } finally { rozlRunning.delete(dg.id); }
  return true;
}
const autoSettleText = (a) => (a?.on ? `${WEEKDAYS[a.day]}, ${String(a.hour).padStart(2, '0')}:00` : 'wyłączone');
/** Komu wysłać rozliczenie: kwota powyżej zera i nie mniejsza niż minimum (mniejsze przechodzą na następny raz). */
const settleReady = (g, ex) => { const due = toSettle(g, ex); return due > 0 && due >= (g.settings.minSettle ?? 0); };
command(
  new SlashCommandBuilder().setName('auto-rozliczenia').setDescription('Rozliczenia wysyłane co tydzień bez komendy').setDMPermission(false)
    .addBooleanOption((o) => o.setName('enabled').setDescription('Włączyć?').setRequired(true))
    .addIntegerOption((o) => o.setName('day').setDescription('Dzień tygodnia').addChoices(...[1, 2, 3, 4, 5, 6, 0].map((value) => ({ name: WEEKDAYS[value], value }))))
    .addIntegerOption((o) => o.setName('hour').setDescription('Godzina czasu polskiego (0-23)').setMinValue(0).setMaxValue(23))
    .addStringOption((o) => o.setName('address').setDescription('Adres LTC, na który płacą exchangerzy').setMaxLength(250)),
  async (i) => {
    const g = guild(i.guildId);
    if (!(await canCloseAll(i, g))) return replyFail(i, 'Automatyczne rozliczenia ustawia tylko **właściciel.**');
    const old = g.settings.autoSettle ?? {};
    const on = i.options.getBoolean('enabled');
    const day = i.options.getInteger('day') ?? old.day ?? 0;
    const hour = i.options.getInteger('hour') ?? old.hour ?? 20;
    const address = i.options.getString('address') ? cleanLtcAddress(i.options.getString('address')) : old.address ?? null;
    if (on && !LTC_ADDRESS.test(address ?? '')) return replyFail(i, 'Podaj poprawny **adres LTC** w polu `address` (zaczyna się od `ltc1`, `L`, `M` albo `3`).');
    const now = warsawClock();
    const gg = updateGuild(i.guildId, (x) => { x.settings.autoSettle = { on, day, hour, address, last: now.day === day && now.hour >= hour ? now.key : old.last ?? null }; });
    return replyV2(i, settleAdminView(gg, on ? `**Rozliczenia będą się wysyłać same:** ${code(autoSettleText(gg.settings.autoSettle))}.` : '**Automatyczne rozliczenia wyłączone.**'));
  },
);
command(
  new SlashCommandBuilder().setName('min-rozliczenia').setDescription('Od jakiej kwoty exchanger dostaje rozliczenie (mniejsze przechodzi dalej)').setDMPermission(false)
    .addNumberOption((o) => o.setName('amount').setDescription('Kwota w PLN do oddania (0 = każda)').setRequired(true).setMinValue(0)),
  async (i) => {
    if (!isStaff(i.member, guild(i.guildId))) return replyFail(i, 'Tylko administracja.');
    const g = updateGuild(i.guildId, (x) => { x.settings.minSettle = r2(i.options.getNumber('amount')); });
    return replyV2(i, settleAdminView(g, '**Minimalna kwota rozliczenia zapisana.**'));
  },
);
command(
  new SlashCommandBuilder().setName('ustaw-rozliczenia-osoby').setDescription('Ile % prowizji oddaje wybrany exchanger').setDMPermission(false)
    .addUserOption((o) => o.setName('user').setDescription('Exchanger').setRequired(true))
    .addNumberOption((o) => o.setName('percent').setDescription('Np. 15 (puste = tak jak reszta)').setMinValue(0).setMaxValue(100)),
  async (i) => {
    const g = guild(i.guildId);
    if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
    const user = i.options.getUser('user');
    const { error } = await exchangerTarget(i.guild, g, user.id);
    if (error) return replyFail(i, error);
    const p = i.options.getNumber('percent');
    const gg = setShare(i.guildId, user.id, p);
    return replyV2(i, memberCardView('Rozliczenie exchangera', user, [['Exchanger', `<@${user.id}>`], ['Oddaje', code(pct(shareOf(gg, gg.exchangers[user.id])))], ['Ustawienie', code(p == null ? 'jak reszta zespołu' : 'własny procent')]], gg));
  },
);
const unpaidOf = (g, userId = null) => Object.values(g.rozliczenia ?? {}).filter((r) => (r.status ?? 'pending') !== 'paid' && (!userId || r.exchangerId === userId)).sort((a, b) => b.at - a.at);
function settleAdminView(g, note = null) {
  const list = unpaidOf(g);
  const own = Object.entries(g.exchangers).filter(([, e]) => e.share != null);
  return plnPanel({ title: 'Ustawienia rozliczeń', emoji: '💵', g, blocks: [
    note ? line(emojis.like, note) : null,
    [['Automatycznie', code(autoSettleText(g.settings.autoSettle))], g.settings.autoSettle?.address ? ['Adres LTC', code(g.settings.autoSettle.address)] : null, ['Minimalna kwota', code(g.settings.minSettle ? `${money(g.settings.minSettle)} PLN` : 'każda')],
      ['Oddaje exchanger', code(pct(serverShare(g)))], own.length ? ['Własny procent', own.slice(0, 10).map(([id, e]) => `<@${id}> ${code(pct(e.share))}`).join(', ')] : null],
    list.length ? `> ${emojis.no} **Niezapłacone (${list.length}):**\n${list.slice(0, 20).map((r) => `> <@${r.exchangerId}> - ${code(`${money(r.amount)} PLN`)} • ${r.status === 'sent' ? 'wysłane, do akceptacji' : 'nie zapłacone'} • ${ts(r.at, 'R')}`).join('\n')}` : `> ${emojis.like} × **Wszystkie rozliczenia są zapłacone.**`,
    `> -# ${emojis.bell} × \`/auto-rozliczenia\`, \`/min-rozliczenia\`, \`/ustaw-rozliczenia-osoby\`, \`/zarobki procent\`.`] });
}
const settlePanelView = (g) => plnPanel({ title: 'Rozliczenia', emoji: '💵', g, blocks: [[
  line(emojis.dollar, '**Sprawdź,** ile masz do oddania i czy wszystko jest zapłacone.'), line(emojis.pen, 'Kwotę, adres i miejsce na **TXID** znajdziesz pod przyciskiem.'), `> -# ${emojis.lockClosed} × Dla exchangerów. Bot sprawdza transakcję w sieci LTC.`]],
buttons: [btn('dod:r:moje', 'MOJE ROZLICZENIE', emojis.wallet), btn('dod:r:historia', 'HISTORIA', emojis.calendar)] });
function mySettleView(g, userId) {
  const ex = g.exchangers?.[userId] ?? {};
  return plnPanel({ title: 'Moje rozliczenie', emoji: '💵', g, blocks: [[['Zarobione od rozliczenia', code(`${money(ex.unsettled ?? 0)} PLN`)], [`Do oddania (${pct(shareOf(g, ex))})`, `**${code(`${money(toSettle(g, ex))} PLN`)}**`],
    ['Następne rozliczenie', code(g.settings.autoSettle?.on ? autoSettleText(g.settings.autoSettle) : 'wysyła administracja')], ['Niezapłacone', code(unpaidOf(g, userId).length)]]] });
}
function settleHistoryView(g, userId) {
  const list = Object.values(g.rozliczenia ?? {}).filter((r) => r.exchangerId === userId).sort((a, b) => b.at - a.at);
  return plnPanel({ title: 'Historia rozliczeń', emoji: '📅', g, blocks: [list.length ? list.slice(0, 15).map((r) => `> ${ts(r.at, 'd')} - ${code(`${money(r.amount)} PLN`)} • ${RZ_STATUS[r.status ?? 'pending']()}`).join('\n') : '> *Nie masz jeszcze żadnych rozliczeń.*'] });
}
async function settleAction(i, g, action, id) {
  if (action === 'sprawdz') {
    if (!canAcceptPayments(i.member, i.guild, g)) return replyFail(i, 'Wpłaty sprawdzają tylko **włodarze** (ranga Właściciel).');
    const r = g.rozliczenia?.[id];
    if (!r?.txid) return replyFail(i, 'Nie znalazłem tej wpłaty.');
    await i.deferUpdate();
    const res = await verifyPayment(g, r, r.txid);
    const gg = updateGuild(i.guildId, (x) => { x.rozliczenia[id].check = { ok: Boolean(res.ok), note: res.stop ?? res.note, at: Date.now() }; });
    return editV2(i, paymentLogView(gg.rozliczenia[id], gg));
  }
  if (!isExchanger(i.member, g) && !g.exchangers[i.user.id]) return replyFail(i, 'To panel dla exchangerów.');
  if (action === 'historia') return replyV2(i, settleHistoryView(g, i.user.id));
  return replyV2(i, [mySettleView(g, i.user.id), ...unpaidOf(g, i.user.id).slice(0, 2).map((r) => settlementView(r, g))]);
}

/** Ten sam adres zapisany inaczej (stare „3…” i nowe „M…”) ma ten sam klucz. */
function ltcKey(address) {
  const a = String(address ?? '');
  if (/^ltc1/i.test(a)) return a.toLowerCase();
  const net = b58net(a);
  return net == null ? a : `${net === 5 ? 50 : net}:${b58decode(a).subarray(1, 21).toString('hex')}`;
}
/** Transakcja LTC z sieci: { units, time, conf } na podany adres, 'brak' gdy jej nie ma, 'blad' gdy nie da się sprawdzić. */
async function ltcTransaction(txid, address) {
  const want = ltcKey(address);
  const sources = [
    async () => {
      const [tip, t] = await Promise.all([ltcHeight().catch(() => 0), chainJson(`https://litecoinspace.org/api/tx/${txid}`)]);
      return { units: (t.vout ?? []).filter((v) => ltcKey(v.scriptpubkey_address) === want).reduce((s, v) => s + BigInt(v.value), 0n), time: t.status?.block_time ? t.status.block_time * 1000 : Date.now(), conf: t.status?.confirmed ? Math.max(1, tip - t.status.block_height + 1) : 0 };
    },
    async () => {
      const t = await chainJson(`https://api.blockcypher.com/v1/ltc/main/txs/${txid}?limit=50`);
      return { units: (t.outputs ?? []).filter((v) => (v.addresses ?? []).some((a) => ltcKey(a) === want)).reduce((s, v) => s + BigInt(v.value), 0n), time: Date.parse(t.confirmed ?? t.received ?? '') || Date.now(), conf: t.confirmations ?? 0 };
    },
  ];
  let missing = false;
  for (const run of sources) { try { return await run(); } catch (e) { if (/HTTP 404/.test(e.message)) missing = true; } }
  return missing ? 'brak' : 'blad';
}
/** Sprawdza TXID rozliczenia. stop = odrzuć zgłoszenie, note = wynik dla włodarza, ok = wszystko się zgadza. */
async function verifyPayment(g, r, txid) {
  if (Object.values(g.rozliczenia ?? {}).some((x) => x.id !== r.id && x.txid === txid)) return { stop: 'Ten **TXID** był już użyty w innym rozliczeniu.' };
  if (/^ltcmweb/i.test(r.address)) return { note: 'Adres MWEB jest prywatny - sprawdź wpłatę w portfelu.' };
  const tx = await ltcTransaction(txid, r.address);
  if (tx === 'brak') return { stop: 'Takiej transakcji **nie ma w sieci LTC.** Jeśli wysłałeś ją przed chwilą, spróbuj za minutę.' };
  if (tx === 'blad') return { note: 'Nie udało się połączyć z siecią LTC - sprawdź TXID ręcznie.' };
  if (tx.units <= 0n) return { stop: 'Ta transakcja **nie wysłała nic na adres** z rozliczenia.' };
  if (tx.time < r.at - 3_600_000) return { stop: 'Ta transakcja jest **starsza niż rozliczenie.**' };
  const got = Number(coinText(tx.units, 'ltc'));
  const conf = tx.conf ? `potwierdzenia: ${tx.conf}` : 'jeszcze bez potwierdzenia';
  if (r.ltc && got < r.ltc * 0.97) return { note: `Za mało: przyszło ${ltcFixed(got)} LTC z ${ltcFixed(r.ltc)} LTC (${conf})` };
  return { ok: tx.conf > 0, note: `${ltcFixed(got)} LTC na właściwy adres (${conf})` };
}

// ─── Klucz do przeniesienia rangi i VIP ────────────────────────────────

const KEY_MS = 30 * DAY_MS;
const keyHash = (s) => createHash('sha256').update(String(s).toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
function newTransferKey(guildId, userId) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const raw = [...randomBytes(16)].map((b) => abc[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
  updateGuild(guildId, (x) => {
    x.transferKeys = Object.fromEntries(Object.entries(x.transferKeys ?? {}).filter(([, k]) => k.userId !== userId && Date.now() - k.at < KEY_MS));
    x.transferKeys[keyHash(raw)] = { userId, at: Date.now() };
  });
  return raw;
}
const keyTries = new Map(); // osoba → [kiedy]
async function keyAction(i, g, action) {
  if (action === 'nowy') {
    if (!hasClientData(g, i.user.id) || !clientOf(g, i.user.id).lcCount) return replyFail(i, 'Nie masz jeszcze żadnych wymian do przeniesienia.');
    const key = newTransferKey(i.guildId, i.user.id);
    return i.update(v2(plnPanel({ title: 'Klucz przeniesienia', emoji: '🔑', g, blocks: [`\`\`\`\n${key}\n\`\`\``, [line(emojis.lockClosed, '**Zapisz klucz poza Discordem.** Drugi raz go nie pokażę.'), line(emojis.exchange, 'Na nowym koncie: Panel klienta, **Przenieś rangi**, przycisk **MAM KLUCZ.**'),
      `> -# ${emojis.timer} × Działa raz, przez 30 dni. Nowy klucz wyłącza poprzedni.`]] })));
  }
  if (action === 'mam') return i.showModal(infoModal('dod:k:form', 'Klucz przeniesienia', inputField('key', 'KLUCZ ZE STAREGO KONTA:', { min: 16, max: 30, hint: 'XXXX-XXXX-XXXX-XXXX' })));
  const tries = (keyTries.get(i.user.id) ?? []).filter((t) => Date.now() - t < 3_600_000);
  if (tries.length >= 5) return replyFail(i, 'Za dużo prób - spróbuj ponownie za godzinę.');
  const hash = keyHash(fieldText(i, 'key'));
  const k = g.transferKeys?.[hash];
  if (!k || Date.now() - k.at > KEY_MS) { keyTries.set(i.user.id, [...tries, Date.now()]); return replyFail(i, 'Ten klucz jest nieprawidłowy albo wygasł.'); }
  if (k.userId === i.user.id) return replyFail(i, 'To klucz z tego samego konta - użyj go na nowym.');
  if (isBlacklisted(g, k.userId) || isBlacklisted(g, i.user.id)) return replyFail(i, 'Konta z blacklisty nie mogą przenosić rang.');
  await i.deferReply({ flags: V2_EPHEMERAL });
  let moved;
  const gg = updateGuild(i.guildId, (x) => { delete x.transferKeys[hash]; moved = moveClientData(x, k.userId, i.user.id, { paymentData: true }); });
  if (gg.settings.clientRoleId) await i.member.roles.add(gg.settings.clientRoleId, 'Przeniesienie rangi').catch(() => {});
  await syncAmountRankRole(i.guild, i.user.id).catch(() => {});
  const panel = actionPanel('Przeniesienie rangi', '🔁', [['Z konta', `<@${k.userId}>`], ['Na konto', `${i.user}`], ['Wymiany', code(moved.lcCount)], ['Łącznie', code(`${money(moved.totalSpent)} PLN`)], ['Sposób', code('klucz')]], colors.purple, gg);
  await logTo(i.guild, 'edycjiRangi', panel);
  return editV2(i, panel);
}
const isVip = (g, userId) => Boolean(g.settings.vipAmount > 0 && (g.clients?.[userId]?.totalSpent ?? 0) >= g.settings.vipAmount);

// ─── Weryfikacja wszystkich ────────────────────────────────────────────

const verifyRuns = new Set();
async function unverified(dg, g, roleId) {
  const all = await dg.members.fetch().catch(() => null);
  return all ? [...all.values()].filter((m) => !m.user.bot && !m.roles.cache.has(roleId) && !isBlacklisted(g, m.id) && !(g.settings.blacklistRoleId && m.roles.cache.has(g.settings.blacklistRoleId))) : null;
}
command(
  new SlashCommandBuilder().setName('zweryfikuj-all').setDescription('Nadaj rolę po weryfikacji wszystkim, którzy jej nie mają').setDMPermission(false).setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async (i) => {
    const g = guild(i.guildId);
    if (!isAdmin(i.member)) return replyFail(i, 'Tylko administrator serwera.');
    const roleId = verifiedRoleId(i.guild, g);
    if (!roleId) return replyFail(i, 'Rola weryfikacji nie jest ustawiona: `/setup role zweryfikowany:@rola`.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const list = await unverified(i.guild, g, roleId);
    if (!list) return editV2(i, fail('Nie mogę pobrać listy osób - bot potrzebuje „Server Members Intent”.'));
    if (!list.length) return editV2(i, ok('Wszyscy są już zweryfikowani.'));
    return editV2(i, plnPanel({ title: 'Weryfikacja wszystkich', emoji: '✅', g, blocks: [[line(emojis.partnership, `**Bez weryfikacji:** ${code(list.length)} osób`), line(emojis.exchange, `Każda dostanie rolę <@&${roleId}>.`), `> -# ${emojis.bell} × Boty i osoby z blacklisty są pomijane.`]],
      buttons: [btn('dod:wer:start', 'ZWERYFIKUJ WSZYSTKICH', emojis.like, ButtonStyle.Success)] }));
  },
);
async function verifyAll(i, g) {
  if (!isAdmin(i.member)) return replyFail(i, 'Tylko administrator serwera.');
  if (verifyRuns.has(i.guildId)) return replyFail(i, 'Weryfikacja wszystkich już trwa.');
  const roleId = verifiedRoleId(i.guild, g);
  verifyRuns.add(i.guildId);
  try {
    await i.deferUpdate();
    const list = (await unverified(i.guild, g, roleId)) ?? [];
    const view = (title, done, bad) => actionPanel(title, '✅', [['Zweryfikowani', code(`${done} z ${list.length}`)], bad ? ['Nie udało się', `${code(bad)} - rola bota musi być wyżej niż <@&${roleId}>`] : null, ['Uruchomił', `${i.user}`]], colors.success, g);
    let done = 0, bad = 0;
    for (const m of list) {
      if (await m.roles.add(roleId, `Weryfikacja wszystkich • ${i.user.tag}`).then(() => true).catch(() => false)) done++; else bad++;
      if (bad === 5 && !done) break; // brak uprawnień - reszta też się nie uda
      if ((done + bad) % 25 === 0) await editV2(i, view('Weryfikacja trwa', done, bad)).catch(() => {});
    }
    await logTo(i.guild, 'ochrona', view('Weryfikacja wszystkich', done, bad));
    await editV2(i, view('Weryfikacja wszystkich', done, bad)).catch(() => {}); // po 15 min Discord nie pozwala już zmienić odpowiedzi - zostaje log
  } finally { verifyRuns.delete(i.guildId); }
}

// ─── Statystyki na żywo ────────────────────────────────────────────────

const totalVolume = (g) => Math.max((g.lcHistory ?? []).reduce((a, e) => a + (e.amount || 0), 0), Object.values(g.clients ?? {}).reduce((a, c) => a + (c.totalSpent || 0), 0));
function periodStats(g, now = Date.now()) {
  const today = warsawKey(new Date(now));
  const rows = [['Dzisiaj', (e) => now - e.at < 2 * DAY_MS && warsawKey(new Date(e.at)) === today], ['7 dni', (e) => now - e.at < 7 * DAY_MS], ['30 dni', (e) => now - e.at < 30 * DAY_MS]];
  return rows.map(([name, on]) => { const list = (g.lcHistory ?? []).filter(on); return { name, count: list.length, total: list.reduce((a, e) => a + (e.amount || 0), 0) }; });
}
function liveStatsView(g) {
  const best = (g.lcHistory ?? []).reduce((a, e) => ((e.amount || 0) > (a?.amount ?? 0) ? e : a), null);
  const ops = allOpinions(g);
  const avg = avgRating(ops);
  return plnPanel({ title: 'Statystyki', emoji: '📊', g, blocks: [
    [line(emojis.like, `**Legit checki:** **${code(g.counters.lc)}**`), line(emojis.money, `**Wymieniliśmy:** **${code(`${money(totalVolume(g))} PLN`)}**`),
      line(emojis.partnership, `**Klienci:** **${code(Math.max(g.counters.clients ?? 0, Object.values(g.clients).filter((c) => c.lcCount > 0).length))}**`), g.counters.members ? line(emojis.person, `**Osoby na serwerze:** **${code(g.counters.members)}**`) : null,
      line(emojis.star, `**Opinie:** **${code(`${ops.length}${avg != null ? ` • ${avg.toFixed(2)}/5` : ''}`)}**`), best ? line(emojis.fire, `**Największa wymiana:** **${code(`${money(best.amount)} PLN`)}** • ${ts(best.at, 'd')}`) : null],
    periodStats(g).map((p) => `> ${emojis.calendar} × **${p.name}:** ${code(p.count)} wymian na ${code(`${money(p.total)} PLN`)}`).join('\n'),
    `> -# ${emojis.timer} × Liczby aktualizują się same.`] });
}
const statsShown = new Map(); // serwer → ostatnio wysłana treść
async function tickLiveStats(c) {
  for (const dg of c.guilds.cache.values()) {
    if (!guild(dg.id).panels?.statystyki) continue;
    if (guild(dg.id).counters.members !== dg.memberCount) updateGuild(dg.id, (x) => { x.counters.members = dg.memberCount; });
    const body = JSON.stringify(liveStatsView(guild(dg.id)));
    if (statsShown.get(dg.id) === body) continue; // bez zmian nie zużywamy limitu Discorda
    if (statsShown.has(dg.id)) await refreshPanel(dg, 'statystyki');
    statsShown.set(dg.id, body);
  }
}

// ─── Pozostałe panele i /wyslij-panel ──────────────────────────────────

const exchangePanelView = (g) => plnPanel({ title: 'Wymiana', emoji: '💱', g, banner: 'wymiana', blocks: [[
  line(emojis.exchange, '**Chcesz wymienić środki?** Kliknij przycisk i wypełnij krótki formularz.'), line(emojis.calc, '**Nie wiesz, ile dostaniesz?** Policz to przed otwarciem ticketu.'), `> -# ${emojis.alert} × Kod albo potwierdzenie wysyłaj **dopiero po przejęciu** ticketu.`]],
buttons: [btn('ticket:openwymiana', 'WYMIEŃ', emojis.exchange, ButtonStyle.Success), btn('calc:open', 'OBLICZ PROWIZJĘ', emojis.calc)] });
const invitesPanelView = (g) => plnPanel({ title: 'Zaproszenia', emoji: '📩', g, banner: 'zaproszenia', blocks: [[
  line(emojis.mail, '**Zapraszasz znajomych?** Bot liczy każdą osobę, która wejdzie z Twojego linku.'), line(emojis.puchar, 'Sprawdź swój wynik i **ranking zapraszających.**'), `> -# ${emojis.bell} × Nowe konta i osoby, które wyszły, się nie liczą.`]],
buttons: [btn('dod:i:moje', 'MOJE ZAPROSZENIA', emojis.mail), btn('dod:i:top', 'RANKING', emojis.puchar)] });
const suggestPanelView = (g) => plnPanel({ title: 'Propozycje', emoji: '💡', g, banner: 'propozycja', blocks: [[
  line(emojis.lamp, '**Masz pomysł na serwer?** Napisz go, a inni zagłosują.'), line(emojis.pen, 'Kliknij przycisk i opisz propozycję.')]], buttons: [btn('dod:prop:open', 'DODAJ PROPOZYCJĘ', emojis.lamp)] });
const dataPanelView = (g) => plnPanel({ title: 'Dodaj dane', emoji: '💳', g, blocks: [[
  line(emojis.wallet, '**Zapisz swoje dane do wypłat** - numer do BLIK-a, adres LTC, konto.'), line(emojis.folder, 'Po przejęciu ticketu exchanger zobaczy je od razu, z przyciskiem do skopiowania.'), `> -# ${emojis.lockClosed} × Edytujesz je i usuwasz w każdej chwili.`]],
buttons: [btn('dod:dane:open', 'MOJE DANE', emojis.wallet)] });
const panelRef = (g, typ, text) => (g.panels?.[typ] ? `<#${g.panels[typ].channelId}>` : text);
// Panele z własnym tekstem: administrator zmienia go w /wyslij-panel, a {nazwa} zamienia się na nazwę serwera.
const TEXT_PANELS = {
  powitania: { title: 'Witaj', emoji: '👋', banner: 'witamy', text: (g) => [
    line(emojis.hello, '**Cześć, dobrze, że jesteś na {nazwa}!** Tak zaczniesz:'), `> **1.** Przeczytaj ${panelRef(g, 'regulamin', 'regulamin')}.`, `> **2.** Kliknij weryfikację: ${panelRef(g, 'weryfikacja', 'kanał weryfikacji')}.`,
    `> **3.** Otwórz ticket: ${panelRef(g, 'wymiany', panelRef(g, 'tickety', 'kanał ticketów'))}.`, `> **4.** Po wymianie zostaw legit check: ${g.settings.lcChannelId ? `<#${g.settings.lcChannelId}>` : 'kanał legit check'}.`].join('\n') },
  informacja: { title: 'Informacja', emoji: '📌', banner: null, text: () => [
    line(emojis.info, '**Jak wygląda wymiana na {nazwa}:**'), '> **1.** Otwierasz ticket i podajesz metody oraz kwotę. Od razu widzisz, ile dostaniesz.', '> **2.** Czekasz, aż exchanger **przejmie** ticket.', '> **3.** Wysyłasz środki na dane podane na tickecie.', '> **4.** Dostajesz wypłatę i zostawiasz legit check.', '',
    line(emojis.alert, '**Uważaj na oszustów:**'), '> Wymieniamy **tylko na ticketach.** Administracja nigdy nie pisze pierwsza na DM i nie prosi o kod przed przejęciem ticketu.'].join('\n') },
  regulaminex: { title: 'Regulamin exchangerów', emoji: '📋', banner: 'exchanger', text: (g) => [
    '**1.** Przejmujesz tylko tickety, które możesz zrealizować od razu i w swoim limicie.', `**2.** Naraz prowadzisz najwyżej **${DEFAULT_MAX_CLAIMED}** tickety, chyba że administracja ustali inaczej.`, '**3.** Klient dostaje kwotę z ticketu. Zmiana stawki tylko za zgodą klienta i administracji.',
    '**4.** Cała rozmowa jest na tickecie. Wymiany w prywatnych wiadomościach są zakazane.', '**5.** Nie możesz dokończyć wymiany? Odprzejmij ticket i napisz powód.',
    `**6.** Oddajesz serwerowi **${pct(serverShare(g))}** prowizji. Na wpłatę masz **12 godzin** od rozliczenia, potem jest zawieszenie.`,
    normaOf(g) ? `**7.** Norma to **${money(normaOf(g))} PLN** prowizji między rozliczeniami${karaOf(g) ? `, a kara za jej brak **${money(karaOf(g))} PLN**` : ''}.` : '**7.** Nieaktywność zgłaszasz wcześniej jako urlop.',
    `**8.** Urlop to najwyżej **${VACATION_DAYS_PER_MONTH} dni** w miesiącu. Zgłaszasz go w Panelu exchangera.`, `**9.** **${MAX_WARNS}/${MAX_WARNS}** warny to zawieszenie. Oszustwo to natychmiastowe wyrzucenie i blacklista.`].map((l) => `> ${l}`).join('\n') },
};
const panelTextOf = (g, typ) => g.settings.panelText?.[typ] ?? TEXT_PANELS[typ].text(g);
function textPanelView(g, typ) {
  const p = TEXT_PANELS[typ];
  return plnPanel({ title: p.title, emoji: p.emoji, g, banner: p.banner, blocks: [panelTextOf(g, typ).replaceAll('{nazwa}', brand.name).slice(0, 3200)] });
}
const STAFF_PANELS = new Set(['admin', 'exchanger', 'rozliczenia', 'regulaminex']);
function panelPickView(g) {
  const select = (id, label, on) => new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(label)
    .addOptions(Object.entries(PANEL_TYPES).filter(([k]) => STAFF_PANELS.has(k) === on).slice(0, 25).map(([value, p]) => ({ label: p.name, value, description: g.panels?.[value] ? 'Już wysłany - możesz wysłać ponownie' : 'Jeszcze niewysłany', emoji: g.panels?.[value] ? emojis.like : emojis.pen })));
  return plnPanel({ title: 'Wyślij panel', emoji: '📨', g, blocks: [[line(emojis.pen, '**Wybierz panel,** a potem kanał.'), line(emojis.like, `**Wysłane:** ${code(`${Object.keys(PANEL_TYPES).filter((k) => g.panels?.[k]).length} z ${Object.keys(PANEL_TYPES).length}`)}`)]],
    selects: [select('dod:p:typ', '👇 ︲ Panele dla klientów', false), select('dod:p:typ:kadra', '👇 ︲ Panele dla kadry', true)] });
}
const panelSendView = (g, typ, note = null) => plnPanel({ title: 'Wyślij panel', emoji: '📨', g, blocks: [note ? line(emojis.like, note) : null, [['Panel', `**${PANEL_TYPES[typ].name}**`], ['Teraz', g.panels?.[typ] ? `<#${g.panels[typ].channelId}>` : code('niewysłany')]]],
  selects: [new ChannelSelectMenuBuilder().setCustomId(`dod:p:kanal:${typ}`).setPlaceholder('👇 ︲ Wybierz kanał').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)],
  buttons: [btn(`dod:p:tu:${typ}`, 'WYŚLIJ TUTAJ', emojis.like, ButtonStyle.Success), ...(TEXT_PANELS[typ] ? [btn(`dod:p:tekst:${typ}`, 'ZMIEŃ TREŚĆ', emojis.pen)] : []), btn('dod:p:lista', 'INNY PANEL', emojis.menu)] });
/** Wysyła panel i zapisuje, gdzie jest (jak /panel). Zwraca null albo powód, dla którego się nie udało. */
async function sendPanel(typ, channel, dg) {
  const g = guild(dg.id);
  if (typ === 'backup' && !backupUrlFor(g)) return 'Najpierw ustaw link: `/setup backup link:https://…`.';
  const msg = await channel.send(v2(PANEL_TYPES[typ].view(g))).catch(() => null);
  if (!msg) return `Nie mogę pisać na <#${channel.id}> - sprawdź uprawnienia bota.`;
  updateGuild(dg.id, (x) => {
    (x.panels ??= {})[typ] = { channelId: channel.id, messageId: msg.id };
    if (PANEL_TYPES[typ].setting) x.settings[PANEL_TYPES[typ].setting] = channel.id;
  });
  if (typ === 'statystyki') statsShown.delete(dg.id);
  await PANEL_TYPES[typ].after?.(msg);
  return null;
}
command(
  new SlashCommandBuilder().setName('wyslij-panel').setDescription('Wyślij dowolny panel: wybór z listy i zmiana treści').setDMPermission(false).setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  async (i) => replyV2(i, panelPickView(guild(i.guildId))),
);
async function panelAction(i, g, action, typ) {
  if (!i.member.permissions.has(PermissionFlagsBits.ManageGuild) && !isAdmin(i.member)) return replyFail(i, 'Panele wysyła osoba z uprawnieniem „Zarządzanie serwerem”.');
  if (action === 'lista') return i.update(v2(panelPickView(g)));
  if (action === 'typ') return PANEL_TYPES[i.values[0]] ? i.update(v2(panelSendView(g, i.values[0]))) : replyFail(i, 'Nie ma takiego panelu.');
  if (!PANEL_TYPES[typ]) return replyFail(i, 'Nie ma takiego panelu.');
  if (action === 'tekst') return i.showModal(infoModal(`dod:p:tekstform:${typ}`, 'Treść panelu', inputField('text', 'TREŚĆ:', { long: true, max: 3000, required: false, value: panelTextOf(g, typ), about: 'Puste = wróć do domyślnej. {nazwa} = nazwa serwera.' })));
  await i.deferUpdate();
  if (action === 'tekstform') {
    const text = fieldText(i, 'text');
    const gg = updateGuild(i.guildId, (x) => { x.settings.panelText ??= {}; if (text) x.settings.panelText[typ] = text; else delete x.settings.panelText[typ]; });
    await refreshPanel(i.guild, typ);
    return editV2(i, [panelSendView(gg, typ, text ? '**Treść zapisana.** Tak wygląda panel:' : '**Przywrócona domyślna treść:**'), textPanelView(gg, typ)]);
  }
  const channel = action === 'tu' ? i.channel : await i.guild.channels.fetch(i.values[0]).catch(() => null);
  const err = channel ? await sendPanel(typ, channel, i.guild) : 'Nie widzę tego kanału.';
  return editV2(i, err ? [fail(err), panelSendView(g, typ)] : panelSendView(guild(i.guildId), typ, `**Wysłano** na <#${channel.id}>.`));
}

// ─── Przyciski i okienka tej części: dod:<część>:<akcja>:… ─────────────

async function moreAction(i, g, part, [action, id]) {
  switch (part) {
    case 'u': return toggleSetting(i, g, i.values[0]);
    case 'n': {
      if (!isExchanger(i.member, g)) return replyFail(i, 'To ustawienie dla exchangerów.');
      if (action === 'pokaz') return replyV2(i, notifyView(g, i.user.id));
      if (action === 'kwota') return i.showModal(infoModal('dod:n:form', 'Powiadomienia', inputField('amount', 'OD JAKIEJ KWOTY (PLN):', { required: false, max: 10, value: g.exchangers?.[i.user.id]?.notifyMin, hint: 'Puste = każda wymiana' })));
      const text = action === 'form' ? fieldText(i, 'amount') : '';
      if (text && parseAmount(text) == null) return replyFail(i, 'Podaj samą kwotę, np. `100`.');
      return i.update(v2(notifyView(updateGuild(i.guildId, (x) => { const ex = exchanger(x, i.user.id); if (action === 'form') ex.notifyMin = parseAmount(text) ?? 0; else ex.notify = !ex.notify; }), i.user.id)));
    }
    case 'kod': return codeAction(i, g, action, id);
    case 'o': return scamAction(i, g, action, id);
    case 'bl': return isStaff(i.member, g) ? i.update(v2(blacklistView(g, Number(action) || 1))) : replyFail(i, 'Tylko administracja.');
    case 'prow': return feeAction(i, g, action, id);
    case 'z': return manageAction(i, g, action, id);
    case 'a': return adminAction(i, g, action);
    case 'r': return settleAction(i, g, action, id);
    case 'k': return keyAction(i, g, action);
    case 'wer': return verifyAll(i, g);
    case 'setup': return isAdmin(i.member) ? clearSetup(i, action, true) : replyFail(i, 'Ustawienia zmienia tylko administrator serwera.');
    case 'i': return replyV2(i, action === 'top' ? invitesRanking(g) : invitesView(i.user, g.invites[i.user.id], g));
    case 'dane': return replyV2(i, clientDataView(g, i.user));
    case 'p': return panelAction(i, g, action, id);
    case 'prop': {
      if (isBlacklisted(g, i.user.id)) return replyFail(i, 'Jesteś na blackliście.');
      if (action === 'open') return i.showModal(infoModal('dod:prop:form', 'Propozycja', inputField('text', 'TWOJA PROPOZYCJA:', { long: true, min: 10, max: 1000 })));
      const ch = (g.settings.propozycjeChannelId ? await i.guild.channels.fetch(g.settings.propozycjeChannelId).catch(() => null) : null) ?? i.channel;
      await i.deferReply({ flags: V2_EPHEMERAL });
      const sent = await postPropozycja(ch, i.user.id, fieldText(i, 'text')).catch(() => null);
      return editV2(i, sent ? ok(`Propozycja dodana na <#${ch.id}>.`) : fail('Nie udało się wysłać propozycji - daj znać administracji.'));
    }
    default: return replyFail(i, 'Ta opcja nie jest już dostępna.');
  }
}

