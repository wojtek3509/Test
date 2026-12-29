// ═══ OCHRONA, KODY QR, NASŁUCH WYPŁAT, LISTA OSZUSTÓW, WEZWANIA ═══════

// ─── Anty-nuke i anty-raid ─────────────────────────────────────────────
// Anty-nuke: kto w kilka sekund usuwa / tworzy kanały i role, banuje albo wyrzuca ludzi, traci rangi (albo wylatuje),
// a usunięte kanały i role wracają. Anty-raid: masowe wejścia są wyrzucane. Ustawienia: /ochrona.
const OCHRONA = { nuke: false, nukeLimit: 3, nukeCzas: 10, nukeKara: 'rangi', nukeBot: 'bot', raid: false, raidLimit: 10, raidCzas: 10, raidKara: 'kick', wiekKonta: 0, zaufani: [] };
const ochronaOf = (g) => ({ ...OCHRONA, ...(g.settings.ochrona ?? {}) });
const KARY = { rangi: 'zabranie rang', kick: 'wyrzucenie', ban: 'ban' };
const BOT_KARY = { bot: 'tylko wyrzucenie bota', ...KARY };
const RAID_MS = 10 * 60_000;
const NUKE_ACTIONS = new Map([
  [AuditLogEvent.ChannelDelete, 'usunięcie kanału'], [AuditLogEvent.ChannelCreate, 'utworzenie kanału'], [AuditLogEvent.RoleDelete, 'usunięcie roli'], [AuditLogEvent.RoleCreate, 'utworzenie roli'],
  [AuditLogEvent.MemberBanAdd, 'ban'], [AuditLogEvent.MemberKick, 'wyrzucenie'], [AuditLogEvent.MemberPrune, 'czystka osób'], [AuditLogEvent.WebhookCreate, 'utworzenie webhooka'], [AuditLogEvent.BotAdd, 'dodanie bota'],
]);
const nukeHits = new Map(); // serwer:osoba → [{ at, action, targetId }]
const nukeDone = new Map(); // serwer:osoba → kiedy ukarana (żeby nie karać dwa razy za tę samą serię)
const removedItems = new Map(); // serwer → [{ at, id, kind, item, members }]
const joinHits = new Map(); // serwer → [{ at, id }]
const raidKicked = new Set(); // wyrzuceni przez ochronę - bez pożegnania na kanale
const raidUntil = new Map(); // serwer → do kiedy trwa tryb raidu
let ochronaDelay = (ms) => new Promise((r) => setTimeout(r, ms));

const isTrusted = (dg, o, userId) => userId === dg.ownerId || userId === dg.client?.user?.id || o.zaufani.includes(userId);

/** Usunięty kanał / rola zostają w pamięci minutę - jeśli to atak, wracają. */
function rememberRemoved(dg, kind, item) {
  if (!ochronaOf(guild(dg.id)).nuke) return;
  const now = Date.now();
  const list = (removedItems.get(dg.id) ?? []).filter((x) => now - x.at < 60_000);
  const members = kind === 'role' ? [...(dg.members.cache?.values?.() ?? [])].filter((m) => m._roles?.includes?.(item.id)).map((m) => m.id) : [];
  list.push({ at: now, id: item.id, kind, item, members });
  removedItems.set(dg.id, list);
}

/** Nowe ID kanału / roli w ustawieniach, panelach i przypiętych wiadomościach bota. */
function replaceIds(guildId, ids) {
  if (!ids.size) return;
  updateGuild(guildId, (x) => {
    for (const key of ['settings', 'panels', 'sticky']) {
      if (!x[key]) continue;
      let text = JSON.stringify(x[key]);
      for (const [from, to] of ids) text = text.replaceAll(from, to);
      x[key] = JSON.parse(text);
    }
  });
}

/** Odtwarza role (razem z osobami, które je miały) i kanały usunięte w ataku. */
async function restoreRemoved(dg, targetIds) {
  const lost = (removedItems.get(dg.id) ?? []).filter((x) => targetIds.has(x.id));
  removedItems.set(dg.id, (removedItems.get(dg.id) ?? []).filter((x) => !targetIds.has(x.id)));
  const ids = new Map();
  const counts = { role: 0, channel: 0 };
  for (const { item: r, id, members } of lost.filter((x) => x.kind === 'role')) {
    const role = await dg.roles.create({ name: r.name, colors: r.colors ?? undefined, hoist: r.hoist, mentionable: r.mentionable, permissions: r.permissions, reason: 'Anty-nuke: przywrócenie' }).catch(() => null);
    if (!role) continue;
    ids.set(id, role.id);
    counts.role++;
    for (const m of members.slice(0, 100)) await dg.members.cache.get(m)?.roles.add(role.id, 'Anty-nuke: przywrócenie').catch(() => {});
  }
  // Najpierw kategorie, potem kanały w nich.
  const channels = lost.filter((x) => x.kind === 'channel' && !guild(dg.id).tickets[x.id]).sort((a, b) => Number(b.item.type === ChannelType.GuildCategory) - Number(a.item.type === ChannelType.GuildCategory));
  for (const { item: ch, id } of channels) {
    const created = await dg.channels.create({
      name: ch.name, type: ch.type, topic: ch.topic ?? undefined, nsfw: ch.nsfw, position: ch.rawPosition, rateLimitPerUser: ch.rateLimitPerUser, bitrate: ch.bitrate, userLimit: ch.userLimit, availableTags: ch.availableTags?.map(({ name, moderated, emoji }) => ({ name, moderated, emoji })),
      parent: ids.get(ch.parentId) ?? (dg.channels.cache.has(ch.parentId) ? ch.parentId : null), reason: 'Anty-nuke: przywrócenie',
      permissionOverwrites: [...(ch.permissionOverwrites?.cache?.values?.() ?? [])].map((p) => ({ id: ids.get(p.id) ?? p.id, type: p.type, allow: p.allow, deny: p.deny })).filter((p) => p.type === 1 || dg.roles.cache.has(p.id)),
    }).catch(() => null);
    if (!created) continue;
    ids.set(id, created.id);
    counts.channel++;
  }
  replaceIds(dg.id, ids);
  await resendPanels(dg, new Set(channels.map((x) => ids.get(x.id)).filter(Boolean)));
  return counts;
}

/** Panele bota z odtworzonych kanałów wysyłane od nowa. */
async function resendPanels(dg, channelIds) {
  for (const [typ, p] of Object.entries(guild(dg.id).panels ?? {})) {
    if (!channelIds.has(p.channelId) || !PANEL_TYPES[typ]) continue;
    const ch = await dg.channels.fetch(p.channelId).catch(() => null);
    const msg = await ch?.send(v2(PANEL_TYPES[typ].view(guild(dg.id)))).catch(() => null);
    if (!msg) continue;
    updateGuild(dg.id, (x) => { x.panels[typ].messageId = msg.id; });
    await PANEL_TYPES[typ].after?.(msg);
  }
}

/** Kara dla atakującego. Zwraca opis tego, co się udało. */
async function punishAttacker(dg, userId, kara, reason) {
  const m = await dg.members.fetch(userId).catch(() => null);
  if (kara === 'ban' || !m) return (await dg.bans.create(userId, { reason }).then(() => true).catch(() => false)) ? 'zbanowany' : null;
  if (kara === 'kick' || m.user.bot) return (await m.kick(reason).then(() => true).catch(() => false)) ? 'wyrzucony z serwera' : null;
  const keep = [...m.roles.cache.values()].filter((r) => r.id !== dg.id && (r.managed || !r.editable)).map((r) => r.id);
  const lost = [...m.roles.cache.values()].filter((r) => r.id !== dg.id).length - keep.length;
  if (!lost) return null;
  return (await m.roles.set(keep, reason).then(() => true).catch(() => false)) ? `stracił rangi (${lost})${keep.length ? `, zostało ${keep.length}, których bot nie może zabrać` : ''}` : null;
}

/** Ważne zdarzenie: kanał logów i wiadomość do właściciela serwera. */
async function alertOwner(dg, view) {
  await logTo(dg, 'ochrona', view);
  const owner = await dg.client.users.fetch(dg.ownerId).catch(() => null);
  await owner?.send(v2(view)).catch(() => {});
}

/** Wpis w dzienniku zdarzeń Discorda. Zwraca true, gdy zadziałała ochrona. */
async function onAuditEntry(entry, dg) {
  const g = guild(dg.id);
  const o = ochronaOf(g);
  const by = entry.executorId;
  if (!o.nuke || !by || !NUKE_ACTIONS.has(entry.action) || isTrusted(dg, o, by)) return false;
  const key = `${dg.id}:${by}`;
  const now = Date.now();
  const list = (nukeHits.get(key) ?? []).filter((x) => now - x.at < o.nukeCzas * 1000);
  list.push({ at: now, action: entry.action, targetId: entry.targetId });
  nukeHits.set(key, list);
  // Bot dodany przez osobę spoza zaufanych wylatuje od razu - to najczęstszy sposób ataku.
  if (entry.action === AuditLogEvent.BotAdd) {
    const bot = await dg.members.fetch(entry.targetId).catch(() => null);
    const kicked = await bot?.kick('Anty-nuke: bot dodany przez osobę spoza zaufanych').then(() => true).catch(() => false);
    const punished = o.nukeBot === 'bot' ? null : (await punishAttacker(dg, by, o.nukeBot, 'Anty-nuke: dodanie bota')) ?? 'nie udało się - rola bota musi być nad rolami administracji';
    await alertOwner(dg, actionPanel('Obcy bot', '🤖', [['Bot', `<@${entry.targetId}>`], ['Dodał', `<@${by}>`], ['Co zrobiłem', kicked ? 'wyrzuciłem bota' : 'nie mogę go wyrzucić - podnieś rolę bota wyżej'],
      punished ? ['Kara dla osoby', punished] : null, ['Zaufane osoby', 'dodajesz je przez `/ochrona zaufany`']].filter(Boolean), colors.danger, g));
  }
  if (list.length < o.nukeLimit && entry.action !== AuditLogEvent.MemberPrune) return false;
  if (now - (nukeDone.get(key) ?? 0) < 30_000) return true;
  nukeDone.set(key, now);
  const done = await punishAttacker(dg, by, o.nukeKara, 'Anty-nuke');
  await ochronaDelay(2000); // reszta serii zdarzeń zdąży dojść
  const all = nukeHits.get(key) ?? list;
  nukeHits.delete(key);
  const back = await restoreRemoved(dg, new Set(all.map((x) => x.targetId)));
  const what = [...new Set(all.map((x) => x.action))].map((a) => `${NUKE_ACTIONS.get(a)} × ${all.filter((x) => x.action === a).length}`).join(', ');
  await alertOwner(dg, actionPanel('Anty-nuke', '🛡️', [
    ['Osoba', `<@${by}> \`${by}\``], ['Co robiła', what], ['Kara', done ?? 'nie udało się - rola bota musi być nad rolami administracji'],
    back.channel || back.role ? ['Przywrócone', `kanały ${code(back.channel)} • role ${code(back.role)}`] : null,
  ].filter(Boolean), colors.danger, g));
  return true;
}

/** Nowa osoba podczas raidu albo ze zbyt młodym kontem. Zwraca true, gdy została wyrzucona. */
async function raidGuard(member) {
  const dg = member.guild;
  const g = guild(dg.id);
  const o = ochronaOf(g);
  const now = Date.now();
  const out = (m, reason) => { raidKicked.add(m.id); return (o.raidKara === 'ban' && o.raid && (raidUntil.get(dg.id) ?? 0) > now ? m.ban({ reason }) : m.kick(reason)).then(() => true).catch(() => { raidKicked.delete(m.id); return false; }); };
  if (o.raid) {
    const list = (joinHits.get(dg.id) ?? []).filter((x) => now - x.at < o.raidCzas * 1000);
    list.push({ at: now, id: member.id });
    joinHits.set(dg.id, list);
    const active = (raidUntil.get(dg.id) ?? 0) > now;
    if (active || list.length >= o.raidLimit) {
      raidUntil.set(dg.id, now + RAID_MS);
      if (!active) {
        let n = 0;
        for (const x of list.slice(0, -1)) { const m = dg.members.cache.get(x.id); if (m && await out(m, 'Anty-raid')) n++; }
        await alertOwner(dg, actionPanel('Anty-raid', '🚨', [['Wejścia', `${code(list.length)} osób w ${code(`${o.raidCzas} s`)}`], ['Wyrzucone', code(n + 1)],
          ['Tryb raidu', `do ${ts(now + RAID_MS, 't')}, przedłuża się z każdym wejściem`], ['Wyłączenie', '`/ochrona koniec-raidu`']], colors.danger, g));
      }
      return out(member, 'Anty-raid');
    }
  }
  if (o.wiekKonta && now - member.user.createdTimestamp < o.wiekKonta * 86_400_000) {
    await member.send(v2(notice(`${emojis.no} **${dg.name}** przyjmuje konta starsze niż **${o.wiekKonta} dni**. Wróć ${ts(member.user.createdTimestamp + o.wiekKonta * 86_400_000, 'R')}.`))).catch(() => {});
    const ok2 = await out(member, 'Zbyt młode konto');
    if (ok2) await logTo(dg, 'ochrona', actionPanel('Zbyt młode konto', '🐣', [['Osoba', `<@${member.id}> \`${member.user.username}\``], ['Konto założone', ts(member.user.createdTimestamp, 'R')], ['Wymagane', code(`${o.wiekKonta} dni`)]], colors.warning, g));
    return ok2;
  }
  return false;
}

/** Ban, wyrzucenie i /nuke wykonane komendą bota liczą się tej osobie tak samo jak zrobione ręcznie. */
const countAction = (i, action, targetId = null) => { onAuditEntry({ action, executorId: i.user.id, targetId }, i.guild).catch((e) => console.error('Anty-nuke:', e.message)); };

function ochronaView(dg, g) {
  const o = ochronaOf(g);
  const raid = (raidUntil.get(dg.id) ?? 0) > Date.now();
  const state = (on) => (on ? `${emojis.like} **włączony**` : `${emojis.no} **wyłączony**`);
  return plnPanel({ title: 'Ochrona', emoji: '🛡️', g, blocks: [
    [line(emojis.lockClosed, `**Anty-nuke:** ${state(o.nuke)}`), ['Próg', `${code(o.nukeLimit)} akcji w ${code(`${o.nukeCzas} s`)}`], ['Kara', code(KARY[o.nukeKara])], ['Za dodanie bota', code(BOT_KARY[o.nukeBot])]],
    [line(emojis.alert, `**Anty-raid:** ${state(o.raid)}`), ['Próg', `${code(o.raidLimit)} wejść w ${code(`${o.raidCzas} s`)}`], ['Kara', code(KARY[o.raidKara])],
      raid ? ['Tryb raidu', `trwa do ${ts(raidUntil.get(dg.id), 't')}`] : null],
    [line(emojis.calendar, `**Minimalny wiek konta:** ${o.wiekKonta ? code(`${o.wiekKonta} dni`) : code('bez limitu')}`),
      line(emojis.partnership, `**Zaufane osoby:** ${o.zaufani.length ? o.zaufani.map((x) => `<@${x}>`).join(', ') : code('tylko właściciel serwera')}`)],
    `> -# ${emojis.bell} × Bot musi mieć **Administratora** i rolę nad rolami administracji. Alarmy trafiają do właściciela w DM i na kanał logów (\`/setup logi typ:ochrona\`).`,
  ] });
}

command(
  new SlashCommandBuilder().setName('ochrona').setDescription('Anty-nuke, anty-raid i wiek kont').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((s) => s.setName('pokaz').setDescription('Pokaż ustawienia ochrony'))
    .addSubcommand((s) => s.setName('anty-nuke').setDescription('Kara za masowe usuwanie kanałów, ról, bany i dodawanie botów')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Włączyć?').setRequired(true))
      .addIntegerOption((o) => o.setName('limit').setDescription('Ile takich akcji uruchamia ochronę (domyślnie 3)').setMinValue(2).setMaxValue(20))
      .addIntegerOption((o) => o.setName('seconds').setDescription('W jakim czasie (domyślnie 10 s)').setMinValue(5).setMaxValue(120))
      .addStringOption((o) => o.setName('punishment').setDescription('Co zrobić z osobą').addChoices({ name: 'Zabierz rangi', value: 'rangi' }, { name: 'Wyrzuć', value: 'kick' }, { name: 'Zbanuj', value: 'ban' }))
      .addStringOption((o) => o.setName('bots').setDescription('Co zrobić z osobą, która doda obcego bota').addChoices({ name: 'Wyrzuć tylko bota', value: 'bot' }, { name: 'Zabierz rangi', value: 'rangi' }, { name: 'Wyrzuć', value: 'kick' }, { name: 'Zbanuj', value: 'ban' })))
    .addSubcommand((s) => s.setName('anty-raid').setDescription('Wyrzucanie osób przy masowych wejściach')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Włączyć?').setRequired(true))
      .addIntegerOption((o) => o.setName('limit').setDescription('Ile wejść uruchamia ochronę (domyślnie 10)').setMinValue(3).setMaxValue(100))
      .addIntegerOption((o) => o.setName('seconds').setDescription('W jakim czasie (domyślnie 10 s)').setMinValue(3).setMaxValue(120))
      .addStringOption((o) => o.setName('punishment').setDescription('Co zrobić z osobami').addChoices({ name: 'Wyrzuć', value: 'kick' }, { name: 'Zbanuj', value: 'ban' })))
    .addSubcommand((s) => s.setName('wiek-konta').setDescription('Najmniejszy wiek konta wchodzącej osoby')
      .addIntegerOption((o) => o.setName('days').setDescription('0 = bez limitu').setRequired(true).setMinValue(0).setMaxValue(90)))
    .addSubcommand((s) => s.setName('zaufany').setDescription('Osoba lub bot, których anty-nuke nie rusza')
      .addUserOption((o) => o.setName('user').setDescription('Osoba albo bot').setRequired(true))
      .addBooleanOption((o) => o.setName('remove').setDescription('Usunąć z zaufanych?')))
    .addSubcommand((s) => s.setName('koniec-raidu').setDescription('Zakończ tryb raidu od razu')),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'pokaz') return isAdmin(i.member) ? replyV2(i, ochronaView(i.guild, guild(i.guildId))) : replyFail(i, 'Tylko administrator serwera.');
    // Ustawienia zmienia właściciel - inaczej atakujący administrator sam by je wyłączył.
    if (i.guild.ownerId !== i.user.id && !(await isOwnerMember(i.guild, guild(i.guildId), i.user.id))) return replyFail(i, 'Ochronę ustawia tylko **właściciel** serwera.');
    if (sub === 'koniec-raidu') {
      raidUntil.delete(i.guildId);
      joinHits.delete(i.guildId);
      return replyOk(i, 'Tryb raidu zakończony - nowe osoby mogą wchodzić.');
    }
    const g = updateGuild(i.guildId, (x) => {
      const o = (x.settings.ochrona = ochronaOf(x));
      if (sub === 'anty-nuke' || sub === 'anty-raid') {
        const k = sub === 'anty-nuke' ? 'nuke' : 'raid';
        o[k] = i.options.getBoolean('enabled');
        o[`${k}Limit`] = i.options.getInteger('limit') ?? o[`${k}Limit`];
        o[`${k}Czas`] = i.options.getInteger('seconds') ?? o[`${k}Czas`];
        o[`${k}Kara`] = i.options.getString('punishment') ?? o[`${k}Kara`];
        if (k === 'nuke') o.nukeBot = i.options.getString('bots') ?? o.nukeBot;
      }
      if (sub === 'wiek-konta') o.wiekKonta = i.options.getInteger('days');
      if (sub === 'zaufany') {
        const id = i.options.getUser('user').id;
        o.zaufani = i.options.getBoolean('remove') ? o.zaufani.filter((x2) => x2 !== id) : [...new Set([...o.zaufani, id])].slice(0, 25);
      }
    });
    return replyV2(i, ochronaView(i.guild, g));
  },
);

// ─── /nuke: kanał od nowa, bez wiadomości ──────────────────────────────

command(
  new SlashCommandBuilder().setName('nuke').setDescription('Wyczyść cały kanał - bot tworzy go od nowa z tymi samymi ustawieniami').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption((o) => o.setName('channel').setDescription('Kanał (domyślnie ten)').addChannelTypes(ChannelType.GuildText)),
  async (i) => {
    if (!isAdmin(i.member)) return replyFail(i, 'Tylko administrator serwera.');
    const ch = i.options.getChannel('channel') ?? i.channel;
    const g = guild(i.guildId);
    if (ch.type !== ChannelType.GuildText) return replyFail(i, 'To działa tylko na zwykłym kanale tekstowym.');
    if (g.tickets[ch.id] && !g.tickets[ch.id].closedAt) return replyFail(i, 'To kanał otwartego ticketu - zamknij go przez `/zamknij`.');
    return replyV2(i, plnPanel({ title: 'Nuke kanału', emoji: '💣', g, blocks: [[
      line(emojis.alert, `Usunę **wszystkie wiadomości** z <#${ch.id}>. Tego nie da się cofnąć.`),
      line(emojis.info, 'Nazwa, uprawnienia, ustawienia bota i jego panele zostają.')]],
    buttons: [new ButtonBuilder().setCustomId(`nuke:go:${ch.id}`).setLabel('WYCZYŚĆ KANAŁ').setEmoji(emojis.trash).setStyle(ButtonStyle.Danger)] }));
  },
);

async function nukeChannel(i, channelId) {
  if (!isAdmin(i.member)) return replyFail(i, 'Tylko administrator serwera.');
  const ch = await i.guild.channels.fetch(channelId).catch(() => null);
  if (!ch) return replyFail(i, 'Tego kanału już nie ma.');
  await i.deferUpdate();
  const fresh = await ch.clone({ reason: `/nuke: ${i.user.tag}` }).catch((e) => { console.error('/nuke:', e.message); return null; });
  if (!fresh) return i.editReply(v2(fail('Nie mogę utworzyć kanału - bot potrzebuje uprawnienia „Zarządzanie kanałami”.')));
  replaceIds(i.guildId, new Map([[ch.id, fresh.id]]));
  const removed = await ch.delete(`/nuke: ${i.user.tag}`).then(() => true).catch(() => false);
  await fresh.setPosition(ch.rawPosition).catch(() => {});
  await resendPanels(i.guild, new Set([fresh.id]));
  await fresh.send(v2(notice(`${emojis.like} Kanał wyczyszczony przez <@${i.user.id}>.`), { allowedMentions: { parse: [] } })).catch(() => {});
  if (removed) countAction(i, AuditLogEvent.ChannelDelete);
  await logTo(i.guild, 'ochrona', actionPanel('Nuke kanału', '💣', [['Kanał', `<#${fresh.id}> ${code(fresh.name)}`], ['Moderator', `${i.user}`]], colors.warning, guild(i.guildId)));
  // Gdy komendę wpisano na czyszczonym kanale, jej odpowiedź znika razem z nim.
  return i.editReply(v2(removed ? ok(`Gotowe: <#${fresh.id}>`) : fail(`Nowy kanał to <#${fresh.id}>, ale starego nie mogę usunąć.`))).catch(() => {});
}

// ─── Captcha przejęcia ─────────────────────────────────────────────────
// Przejmij → „kliknij jabłko” i 5 emoji. Odsiewa programy, które same klikają „Przejmij”.
const CAPTCHA = [['🍎', 'jabłko'], ['🍌', 'banana'], ['🚗', 'samochód'], ['🐶', 'psa'], ['⚽', 'piłkę'], ['🔑', 'klucz'], ['🌙', 'księżyc'], ['🎸', 'gitarę'], ['🚲', 'rower'], ['🐟', 'rybę'], ['🍕', 'pizzę'], ['☂️', 'parasol']];
const captchas = new Map(); // klucz → { userId, channelId, right, at }
const captchaBlock = new Map(); // osoba → do kiedy nie może przejmować po pomyłce
const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Zwraca true, gdy przejęcie ma poczekać na captchę (odpowiedź już wysłana). */
async function claimCaptcha(i, g, [key, choice] = []) {
  if (!g.settings.claimCaptcha || (g.settings.captchaBypassRoleId && i.member.roles?.cache?.has?.(g.settings.captchaBypassRoleId))) return false;
  const now = Date.now();
  if (key) {
    const c = captchas.get(key);
    captchas.delete(key);
    if (c && c.userId === i.user.id && c.channelId === i.channel.id && now - c.at < 60_000) {
      if (c.right === choice) { await i.deferUpdate(); return false; }
      captchaBlock.set(i.user.id, now + 10_000);
      await i.update(v2(fail(`Zła odpowiedź. Spróbuj ponownie ${ts(now + 10_000, 'R')}.`)));
      return true;
    }
    await i.update(v2(fail('Czas minął - kliknij „Przejmij” jeszcze raz.')));
    return true;
  }
  if ((captchaBlock.get(i.user.id) ?? 0) > now) { await replyFail(i, `Zła odpowiedź. Spróbuj ponownie ${ts(captchaBlock.get(i.user.id), 'R')}.`); return true; }
  for (const [k, c] of captchas) if (now - c.at > 60_000) captchas.delete(k);
  const options = shuffled(CAPTCHA).slice(0, 5).map(([emoji, name]) => ({ emoji, name, id: createHash('sha1').update(`${Math.random()}${now}${emoji}`).digest('hex').slice(0, 10) }));
  const right = options[Math.floor(Math.random() * options.length)];
  const id = createHash('sha1').update(`${i.user.id}${now}${Math.random()}`).digest('hex').slice(0, 12);
  captchas.set(id, { userId: i.user.id, channelId: i.channel.id, right: right.id, at: now });
  await replyV2(i, plnPanel({ title: 'Captcha', emoji: '🧩', g, blocks: [[line(emojis.pen, `Aby przejąć ticket, kliknij **${right.name}**.`), `> -# ${emojis.timer} × Masz minutę.`]],
    buttons: options.map((x) => new ButtonBuilder().setCustomId(`ticket:claim:${id}:${x.id}`).setEmoji(x.emoji).setStyle(ButtonStyle.Secondary)) }));
  return true;
}

// ─── Kody QR ───────────────────────────────────────────────────────────

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** Kod QR jako obrazek PNG (liczony w bocie, dane nigdzie nie są wysyłane). */
function qrPng(text) {
  const qr = qrcode(0, 'M');
  qr.addData(Buffer.from(String(text), 'utf8').toString('latin1'), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const scale = Math.max(4, Math.floor(512 / (n + 8)));
  const size = (n + 8) * scale;
  const raw = Buffer.alloc((size + 1) * size, 255);
  for (let y = 0; y < size; y++) {
    raw[y * (size + 1)] = 0;
    const r = Math.floor(y / scale) - 4;
    for (let x = 0; x < size; x++) { const c = Math.floor(x / scale) - 4; if (r >= 0 && c >= 0 && r < n && c < n && qr.isDark(r, c)) raw[y * (size + 1) + 1 + x] = 0; }
  }
  const chunk = (type, data) => { const head = Buffer.alloc(4); head.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body)); return Buffer.concat([head, body, crc]); };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const QR_MAX = 800;
function qrView(g, text, label) {
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  c.addTextDisplayComponents((t) => t.setContent(plnTitle('Kod QR', '🔳')));
  c.addTextDisplayComponents((t) => t.setContent([line(emojis.search, `**Zeskanuj telefonem** - ${label}.`), `> ${code(String(text).slice(0, 300))}`].join('\n')));
  c.addMediaGalleryComponents((gal) => gal.addItems((it) => it.setURL('attachment://qr.png')));
  footer(c);
  return c;
}
const replyQr = (i, g, text, label) => i.reply(v2(qrView(g, text, label), { ephemeral: true, files: [new AttachmentBuilder(qrPng(text), { name: 'qr.png' })] }));

command(
  new SlashCommandBuilder().setName('qr').setDescription('Zrób kod QR, np. z adresu portfela').setDMPermission(false)
    .addStringOption((o) => o.setName('text').setDescription('Adres, numer albo link').setRequired(true).setMaxLength(QR_MAX)),
  async (i) => replyQr(i, guild(i.guildId), i.options.getString('text').trim() || '-', 'treść poniżej'),
);

// ─── Nasłuch wypłat LTC / SOL ──────────────────────────────────────────
// Po przejęciu wymiany bot co minutę sprawdza w blockchainie adres klienta (wypłata) i exchangera (wpłata) z „Moich danych”.
const CHAINS = {
  ltc: { label: 'LTC', decimals: 8, min: 50_000n, valid: (a) => LTC_ADDRESS.test(a) && !/^ltcmweb/i.test(a), tx: (id) => `https://litecoinspace.org/tx/${id}`, gecko: 'litecoin' },
  sol: { label: 'SOL', decimals: 9, min: 500_000n, valid: (a) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a), tx: (id) => `https://solscan.io/tx/${id}`, gecko: 'solana' },
};
const WATCH_MS = 24 * 3_600_000;
const SOL_NODES = ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com', 'https://solana.drpc.org'];
let chainFetch = (...a) => fetch(...a);
async function chainJson(url, init = {}) {
  const res = await chainFetch(url, { ...init, headers: { accept: 'application/json', 'content-type': 'application/json' }, signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status}`);
  return res.json();
}
/** Pierwsze źródło, które odpowie (gdy jedno ma przerwę, działa następne). */
async function firstOf(list) {
  const errors = [];
  for (const run of list) { try { return await run(); } catch (e) { errors.push(e.message); } }
  throw new Error(errors.join(' | '));
}
let ltcTip = { at: 0, height: 0 };
async function ltcHeight() {
  if (Date.now() - ltcTip.at > 30_000) ltcTip = { at: Date.now(), height: Number(await chainJson('https://litecoinspace.org/api/blocks/tip/height')) };
  return ltcTip.height;
}
const scanChain = {
  ltc: (address, since) => firstOf([
    async () => {
      const [tip, txs] = await Promise.all([ltcHeight(), chainJson(`https://litecoinspace.org/api/address/${address}/txs`)]);
      return (txs ?? []).map((t) => ({
        id: t.txid, time: t.status?.block_time ? t.status.block_time * 1000 : Date.now(), conf: t.status?.confirmed ? Math.max(1, tip - t.status.block_height + 1) : 0,
        units: (t.vout ?? []).filter((v) => v.scriptpubkey_address === address).reduce((s, v) => s + BigInt(v.value), 0n) - (t.vin ?? []).filter((v) => v.prevout?.scriptpubkey_address === address).reduce((s, v) => s + BigInt(v.prevout.value), 0n),
      })).filter((t) => t.time >= since);
    },
    async () => {
      const data = await chainJson(`https://api.blockcypher.com/v1/ltc/main/addrs/${address}?limit=50`);
      const byTx = new Map();
      for (const r of [...(data?.unconfirmed_txrefs ?? []), ...(data?.txrefs ?? [])]) {
        const t = byTx.get(r.tx_hash) ?? { id: r.tx_hash, units: 0n, conf: 0, time: Date.parse(r.confirmed ?? r.received ?? '') || Date.now() };
        t.units += r.tx_input_n === -1 ? BigInt(r.value) : -BigInt(r.value);
        t.conf = Math.max(t.conf, r.confirmations ?? 0);
        byTx.set(r.tx_hash, t);
      }
      return [...byTx.values()].filter((t) => t.time >= since);
    },
  ]),
  sol: (address, since, known = new Set()) => firstOf(SOL_NODES.map((url) => async () => {
    const rpc = async (method, params) => { const d = await chainJson(url, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }); if (d?.error) throw new Error(`${new URL(url).host}: ${d.error.message}`); return d?.result; };
    const out = [];
    for (const s of (await rpc('getSignaturesForAddress', [address, { limit: 15, commitment: 'confirmed' }])) ?? []) {
      const time = (s.blockTime ?? Date.now() / 1000) * 1000;
      if (s.err || time < since) continue;
      const conf = s.confirmationStatus === 'finalized' ? 99 : 0;
      if (known.has(s.signature)) { out.push({ id: s.signature, time, conf }); continue; }
      const tx = await rpc('getTransaction', [s.signature, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]);
      if (!tx?.meta || tx.meta.err) continue;
      const n = (tx.transaction?.message?.accountKeys ?? []).map((k) => (typeof k === 'string' ? k : k.pubkey)).indexOf(address);
      if (n >= 0) out.push({ id: s.signature, time, conf, units: BigInt(tx.meta.postBalances[n]) - BigInt(tx.meta.preBalances[n]) });
    }
    return out;
  })),
};
const coinText = (units, coin) => { const d = CHAINS[coin].decimals; const s = String(units).padStart(d + 1, '0'); return `${s.slice(0, -d)}.${s.slice(-d)}`.replace(/\.?0+$/, ''); };
const coinPrices = new Map(); // moneta → { at, pln }
async function coinPln(coin) {
  if (coin === 'ltc') return ltcPricePln();
  const old = coinPrices.get(coin);
  if (old && Date.now() - old.at < 60_000) return old.pln;
  const pln = await firstOf([
    async () => (await chainJson(`https://api.coingecko.com/api/v3/simple/price?ids=${CHAINS[coin].gecko}&vs_currencies=pln`))?.[CHAINS[coin].gecko]?.pln ?? Promise.reject(new Error('brak kursu')),
    async () => (await chainJson(`https://min-api.cryptocompare.com/data/price?fsym=${CHAINS[coin].label}&tsyms=PLN`))?.PLN ?? Promise.reject(new Error('brak kursu')),
  ]).catch(() => null);
  if (pln) coinPrices.set(coin, { at: Date.now(), pln });
  return pln;
}

/** Adres osoby do śledzenia przy tej metodzie: { coin, address } albo null. */
function watchedAddress(g, userId, m) {
  const address = String(dataFor(g, userId, m)?.copy ?? '').replace(/\s+/g, '').replace(/^(litecoin|solana):/i, '').replace(/[?#].*$/, '');
  if (!address) return null;
  const coin = m === 'ltc' || m === 'sol' ? m : m !== 'crypto' ? null : CHAINS.ltc.valid(address) ? 'ltc' : address.length >= 43 ? 'sol' : null;
  return coin && CHAINS[coin].valid(address) ? { coin, address } : null;
}
const watchOn = (g) => g.settings.watchPayouts !== false;
const watchConf = (g) => g.settings.watchConfirmations ?? 1;

/** Co śledzić w tickecie wymiany. Uwzględnia zmianę metody (/zmien), nowe „Moje dane” i nowego exchangera. */
function syncWatch(dg, tk) {
  const g = guild(dg.id);
  const { from, to } = tk.form ?? {};
  const now = Date.now();
  const old = tk.watch ?? [];
  let list = [];
  if (tk.type === 'wymiana' && tk.claimedBy && watchOn(g)) {
    list = old.filter((w) => (w.kind === 'wyplata' ? w.userId === tk.userId : w.userId === tk.claimedBy));
    for (const [kind, userId, m] of [['wyplata', tk.userId, to], ['wplata', tk.claimedBy, from]]) {
      const a = now - (tk.claimedAt ?? now) < WATCH_MS ? watchedAddress(g, userId, m) : null;
      if (a && !list.some((w) => w.kind === kind && w.address === a.address)) list.push({ kind, userId, ...a, since: now - 60_000, until: now + WATCH_MS, seen: {} });
    }
  }
  if (list.length !== old.length || list.some((w, n) => w !== old[n])) updateGuild(dg.id, () => { if (list.length) tk.watch = list; else delete tk.watch; });
  return list;
}

function payoutView(g, w, tx, pln) {
  const done = tx.conf >= (w.coin === 'sol' ? 1 : watchConf(g));
  const out = w.kind === 'wyplata';
  return plnPanel({
    title: `${out ? 'Wypłata' : 'Wpłata'} ${done ? 'potwierdzona' : 'wykryta'}`, emoji: done ? '✅' : '📡', g,
    blocks: [[
      line(emojis.crypto, `**Kwota:** **${code(`${coinText(tx.units, w.coin)} ${CHAINS[w.coin].label}`)}**${pln ? ` (≈ ${code(`${money(Math.round(Number(coinText(tx.units, w.coin)) * pln * 100) / 100)} PLN`)})` : ''}`),
      line(emojis.wallet, `**Na adres:** ${code(`${w.address.slice(0, 10)}…${w.address.slice(-6)}`)} • <@${w.userId}>`),
      line(done ? emojis.like : emojis.timer, done ? `**Potwierdzona w sieci** ${CHAINS[w.coin].label}` : `**Czeka na potwierdzenie** w sieci ${CHAINS[w.coin].label} - zmienię tę wiadomość sam`),
    ]],
    buttons: [new ButtonBuilder().setLabel('ZOBACZ TRANSAKCJĘ').setStyle(ButtonStyle.Link).setURL(CHAINS[w.coin].tx(tx.id))],
  });
}

let watchBusy = false;
const watchWarned = new Map();
async function tickWatch(c) {
  if (watchBusy) return;
  watchBusy = true;
  try {
    for (const dg of c.guilds.cache.values()) {
      const g = guild(dg.id);
      if (!watchOn(g)) continue;
      for (const tk of Object.values(g.tickets)) {
        if (tk.type !== 'wymiana' || tk.closedAt || !tk.claimedBy) continue;
        for (const w of syncWatch(dg, tk)) if (w.until > Date.now()) await checkWatch(dg, tk, w).catch((e) => {
          if (Date.now() - (watchWarned.get(w.coin) ?? 0) < 15 * 60_000) return;
          watchWarned.set(w.coin, Date.now());
          console.warn(`Nasłuch ${CHAINS[w.coin].label}: ${e.message}`);
        });
      }
    }
  } finally { watchBusy = false; }
}
async function checkWatch(dg, tk, w) {
  const g = guild(dg.id);
  const need = w.coin === 'sol' ? 1 : watchConf(g);
  const open = Object.values(w.seen).some((x) => !x.done);
  const known = new Set(Object.keys(w.seen));
  const txs = await scanChain[w.coin](w.address, w.since, known);
  for (const tx of txs) {
    const old = w.seen[tx.id];
    if (old ? old.done || tx.conf < need || !open : (tx.units ?? 0n) < CHAINS[w.coin].min) continue;
    tx.units ??= BigInt(old.units);
    const ch = await dg.channels.fetch(tk.channelId).catch(() => null);
    if (!ch) return;
    const view = payoutView(g, w, tx, await coinPln(w.coin));
    let messageId = old?.messageId ?? null;
    if (old) await (await ch.messages.fetch(old.messageId).catch(() => null))?.edit(v2(view)).catch(() => {});
    else messageId = (await ch.send(v2(view, { content: `<@${w.userId}>`, allowedMentions: { users: [w.userId] } })).catch(() => null))?.id ?? null;
    updateGuild(dg.id, () => { w.seen[tx.id] = { units: String(tx.units), messageId, done: tx.conf >= need }; });
    if (!old) journal(dg, `Nasłuch: ${w.kind} ${coinText(tx.units, w.coin)} ${CHAINS[w.coin].label} • kanał <#${tk.channelId}> • ${tx.id}`);
  }
}

// ─── Lista oszustów ────────────────────────────────────────────────────
// Publiczna lista osób (także spoza serwera). Karta trafia na kanał z /setup kanaly oszusci, a exchanger widzi ostrzeżenie w tickecie.
const scamLine = (uid, r) => `> ${emojis.no} × <@${uid}> \`${uid}\` - ${code(r.reason.slice(0, 80))}`;
const cleanLink = (s) => (isUrl(s) ? s.trim() : null);
const scamProofs = (r) => [r.proof, ...(r.proofs ?? [])].filter(Boolean);
function scamCard(uid, r, g) {
  return plnPanel({ title: 'Oszust', emoji: '🚨', g, blocks: [[
    line(emojis.no, `**Osoba:** <@${uid}>${r.name ? ` ${code(r.name)}` : ''}`), line(emojis.lamp, `**ID:** **${code(uid)}**`), line(emojis.bell, `**Powód:** ${code(r.reason)}`),
    ...scamProofs(r).map((p, n, all) => line(emojis.search, `**Dowód${all.length > 1 ? ` ${n + 1}` : ''}:** ${p}`))], `> -# ${emojis.arrow} × Dodane ${ts(r.at, 'f')}`],
  buttons: [new ButtonBuilder().setCustomId(`dod:o:odwolaj:${uid}`).setLabel('ODWOŁAJ SIĘ').setEmoji(emojis.scroll).setStyle(ButtonStyle.Secondary)] });
}
function scamListView(g, page = 1) {
  const all = Object.entries(g.scammers).sort((a, b) => b[1].at - a[1].at);
  const pages = Math.max(1, Math.ceil(all.length / 15));
  const n = Math.min(Math.max(1, page), pages);
  const nav = (to, label, off) => new ButtonBuilder().setCustomId(`osz:strona:${to}`).setLabel(label).setStyle(ButtonStyle.Secondary).setDisabled(off);
  return plnPanel({ title: 'Lista oszustów', emoji: '🚨', g, blocks: [all.length ? all.slice((n - 1) * 15, n * 15).map(([id, r]) => scamLine(id, r)).join('\n') : `> ${emojis.like} × Lista jest pusta.`,
    `> -# ${emojis.menu} × Razem **${all.length}** • strona **${n}/${pages}**`], buttons: pages > 1 ? [nav(n - 1, '‹ WSTECZ', n === 1), nav(n + 1, 'DALEJ ›', n === pages)] : [] });
}
const scamCheckView = (g, uid) => (g.scammers[uid] ? scamCard(uid, g.scammers[uid], g) : plnPanel({ title: 'Sprawdzenie osoby', emoji: '🔎', g, blocks: [[
  line(emojis.like, `<@${uid}> \`${uid}\` **nie ma na liście oszustów.**`), g.blacklist[uid] ? line(emojis.alert, `Jest za to na **blackliście** serwera: ${code(g.blacklist[uid].reason)}`) : null,
  `> -# ${emojis.bell} × Brak na liście nie daje pewności - przy większej kwocie weź **middlemana**.`]] }));
function oszusciPanelView(g) {
  return plnPanel({ title: 'Sprawdź oszusta', emoji: '🚨', g, blocks: [[
    line(emojis.search, '**Nie znasz osoby,** z którą chcesz coś wymienić? **Sprawdź ją** przed transakcją.'), line(emojis.pen, 'Kliknij przycisk i wklej **ID** osoby.')]],
  buttons: [new ButtonBuilder().setCustomId('osz:sprawdz').setLabel('SPRAWDŹ OSOBĘ').setEmoji(emojis.search).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('osz:lista').setLabel('LISTA OSZUSTÓW').setEmoji(emojis.menu).setStyle(ButtonStyle.Secondary)] });
}
const scamCheckModal = () => new ModalBuilder().setCustomId('osz:form').setTitle('Sprawdź oszusta').addLabelComponents(
  new LabelBuilder().setLabel('ID OSOBY:').setDescription('Przytrzymaj profil → Kopiuj ID użytkownika (tryb dewelopera).')
    .setTextInputComponent(new TextInputBuilder().setCustomId('id').setStyle(TextInputStyle.Short).setMinLength(17).setMaxLength(25).setPlaceholder('Przykład: 123456789012345678').setRequired(true)));

async function removeScamCard(dg, rec) {
  const ch = rec?.messageId && rec.channelId ? await dg.channels.fetch(rec.channelId).catch(() => null) : null;
  await (await ch?.messages.fetch(rec.messageId).catch(() => null))?.delete().catch(() => {});
}
/** Dodaje osobę do listy (karta na kanale, log). Zwraca tekst dla administracji. Dowody z poprzedniego wpisu zostają. */
async function addScammer(dg, user, { reason, proof = null, by }) {
  const g = guild(dg.id);
  const old = g.scammers[user.id];
  const rec = { name: user.username ?? old?.name ?? null, reason: String(reason).replace(/[`\n]/g, ' ').trim() || 'brak', proof, by: by.id, at: Date.now() };
  const kept = old ? scamProofs(old).filter((p) => p !== proof).slice(0, proof ? 4 : 5) : [];
  if (kept.length) rec.proofs = kept;
  await removeScamCard(dg, old);
  const ch = g.settings.scamChannelId ? await dg.channels.fetch(g.settings.scamChannelId).catch(() => null) : null;
  const msg = await ch?.send(v2(scamCard(user.id, rec, g), { allowedMentions: { parse: [] } })).catch(() => null);
  const gg = updateGuild(dg.id, (x) => { x.scammers[user.id] = { ...rec, messageId: msg?.id ?? null, channelId: msg ? ch.id : null }; });
  await logTo(dg, 'ochrona', actionPanel('Dodano oszusta', '🚨', [['Osoba', `<@${user.id}> \`${user.id}\``], ['Powód', code(rec.reason)], ['Dodał', `${by}`]], colors.danger, gg));
  return `<@${user.id}> dodany do listy oszustów${msg ? ` - karta na <#${ch.id}>` : ' (kanał na karty: `/setup kanaly oszusci:#kanał`)'}.`;
}
/** Zdejmuje osobę z listy. false = nie było jej tam. */
async function removeScammer(dg, uid, by) {
  const rec = guild(dg.id).scammers[uid];
  if (!rec) return false;
  const g = updateGuild(dg.id, (x) => { delete x.scammers[uid]; });
  await removeScamCard(dg, rec);
  await logTo(dg, 'ochrona', actionPanel('Usunięto z listy oszustów', '🚨', [['Osoba', `<@${uid}> \`${uid}\``], ['Usunął', `${by}`]], colors.success, g));
  return true;
}
command(
  new SlashCommandBuilder().setName('oszusci').setDescription('Lista oszustów').setDMPermission(false)
    .addSubcommand((s) => s.setName('sprawdz').setDescription('Czy osoba jest na liście oszustów')
      .addUserOption((o) => o.setName('user').setDescription('Osoba albo jej ID').setRequired(true)))
    .addSubcommand((s) => s.setName('lista').setDescription('Pokaż całą listę'))
    .addSubcommand((s) => s.setName('dodaj').setDescription('Dodaj osobę do listy')
      .addUserOption((o) => o.setName('user').setDescription('Osoba albo jej ID (także spoza serwera)').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Co zrobiła').setRequired(true).setMaxLength(300))
      .addStringOption((o) => o.setName('proof').setDescription('Link do dowodu').setMaxLength(300))
      .addAttachmentOption((o) => o.setName('image').setDescription('Albo zdjęcie z dowodem')))
    .addSubcommand((s) => s.setName('usun').setDescription('Usuń osobę z listy')
      .addUserOption((o) => o.setName('user').setDescription('Osoba albo jej ID').setRequired(true))),
  async (i) => {
    const g = guild(i.guildId);
    const sub = i.options.getSubcommand();
    if (sub === 'lista') return replyV2(i, scamListView(g));
    const user = i.options.getUser('user');
    if (sub === 'sprawdz') return replyV2(i, scamCheckView(g, user.id));
    if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
    if (sub === 'usun') {
      if (!g.scammers[user.id]) return replyFail(i, 'Tej osoby nie ma na liście oszustów.');
      await i.deferReply({ flags: V2_EPHEMERAL });
      await removeScammer(i.guild, user.id, i.user);
      return i.editReply(v2(ok(`<@${user.id}> zdjęty z listy oszustów.`)));
    }
    const link = i.options.getString('proof');
    if (link && !cleanLink(link)) return replyFail(i, 'Dowód musi być linkiem `https://…` albo zdjęciem.');
    await i.deferReply({ flags: V2_EPHEMERAL });
    const file = i.options.getAttachment('image');
    return i.editReply(v2(ok(await addScammer(i.guild, user, { reason: i.options.getString('reason'), proof: cleanLink(link) ?? file?.url ?? null, by: i.user }))));
  },
);

// ─── Wezwanie moderatora ───────────────────────────────────────────────

const CALL_COOLDOWN = 5 * 60_000;
const lastCall = new Map(); // serwer:osoba → kiedy
const callView = (g, r) => plnPanel({ title: 'Wezwanie moderatora', emoji: '🆘', g, blocks: [[
  line(emojis.hello, `**Wzywa:** <@${r.userId}>`), line(emojis.pin, `**Kanał:** <#${r.channelId}>`), line(emojis.newspaper, `**Powód:** ${code(r.reason)}`),
  r.by ? line(emojis.like, `**Zajmuje się:** <@${r.by}> • ${ts(r.takenAt, 'R')}`) : line(emojis.timer, `**Czeka** od ${ts(r.at, 'R')}`)]],
buttons: [new ButtonBuilder().setCustomId(`wezw:biore:${r.id}`).setLabel(r.by ? 'ZAJĘTE' : 'ZAJMUJĘ SIĘ').setEmoji(emojis.like).setStyle(ButtonStyle.Secondary).setDisabled(Boolean(r.by))] });

command(
  new SlashCommandBuilder().setName('wezwij-moderatora').setDescription('Wezwij moderatora na ten kanał').setDMPermission(false)
    .addStringOption((o) => o.setName('reason').setDescription('Co się dzieje').setRequired(true).setMinLength(3).setMaxLength(300)),
  async (i) => {
    const g = guild(i.guildId);
    const role = g.settings.staffRoleId;
    if (!role) return replyFail(i, 'Administracja nie jest jeszcze ustawiona (`/setup role administracja:@rola`).');
    const key = `${i.guildId}:${i.user.id}`;
    const wait = (lastCall.get(key) ?? 0) + CALL_COOLDOWN;
    if (wait > Date.now()) return replyFail(i, `Moderator był już wzywany - kolejne wezwanie ${ts(wait, 'R')}.`);
    await i.deferReply({ flags: V2_EPHEMERAL });
    const ch = (g.settings.wezwaniaChannelId ? await i.guild.channels.fetch(g.settings.wezwaniaChannelId).catch(() => null) : null) ?? i.channel;
    const r = { id: Date.now().toString(36), userId: i.user.id, channelId: i.channel.id, reason: i.options.getString('reason').replace(/[`\n]/g, ' ').trim() || 'brak', at: Date.now() };
    const msg = await ch.send(v2(callView(g, r), { content: `<@&${role}>`, allowedMentions: { roles: [role] } })).catch(() => null);
    if (!msg) return i.editReply(v2(fail('Nie mogę pisać na kanale wezwań - napisz do administracji w tickecie.')));
    lastCall.set(key, Date.now());
    updateGuild(i.guildId, (x) => { x.wezwania = Object.fromEntries([...Object.entries(x.wezwania ?? {}), [r.id, r]].slice(-50)); });
    return i.editReply(v2(ok('Moderator wezwany - ktoś zaraz się odezwie.')));
  },
);

// ─── Przyciski i okienka tej części ────────────────────────────────────

const EXTRA_NS = new Set(['nuke', 'osz', 'wezw']);
async function extraComponent(i, g, ns, action, rest) {
  if (ns === 'dane') { // dane:qr
    const e = dataFor(g, rest[0], rest[1]);
    return e?.copy ? replyQr(i, g, e.copy, `**${methods[rest[1]]?.label ?? rest[1]}** osoby <@${rest[0]}>`) : replyFail(i, 'Te dane zostały usunięte.');
  }
  if (ns === 'nuke') return nukeChannel(i, action === 'go' ? rest[0] : '');
  if (ns === 'osz') {
    if (action === 'sprawdz') return i.showModal(scamCheckModal());
    if (action === 'strona') return i.update(v2(scamListView(g, Number(rest[0]) || 1)));
    return replyV2(i, scamListView(g));
  }
  if (!isStaff(i.member, g)) return replyFail(i, 'Tylko administracja.');
  const r = g.wezwania?.[rest[0]];
  if (!r) return replyFail(i, 'To wezwanie jest już nieaktualne.');
  if (r.by) return replyFail(i, `Tym wezwaniem zajmuje się już <@${r.by}>.`);
  const gg = updateGuild(i.guildId, (x) => Object.assign(x.wezwania[r.id], { by: i.user.id, takenAt: Date.now() }));
  return i.update({ ...v2(callView(gg, gg.wezwania[r.id]), { content: `<@${r.userId}>`, allowedMentions: { users: [r.userId] } }) });
}
function extraModal(i, g) {
  const id = /\d{17,20}/.exec(i.fields.getTextInputValue('id'))?.[0];
  return id ? replyV2(i, scamCheckView(g, id)) : replyFail(i, 'To nie jest ID. ID to sam numer, np. `123456789012345678`.');
}

