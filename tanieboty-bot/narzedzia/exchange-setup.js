// ─── /setup: jedna tabela pól (ustawianie, podgląd i /setup wyczysc) ───
// Bot używa tylko tego, co jest tu wpisane. Niczego nie szuka po nazwie i sam nie tworzy kanałów ani rang.
const SETUP_FIELDS = {
  role: [['administracja', 'staffRoleId'], ['exchanger', 'exchangerRoleId'], ['zarzad', 'headRoleId'], ['wlasciciel', 'ownerRoleId'], ['klient', 'clientRoleId'], ['zweryfikowany', 'verifiedRoleId'], ['blacklista', 'blacklistRoleId'],
    ['urlop', 'urlopRoleId'], ['zawieszony', 'zawieszonyRoleId'], ['wyciszony', 'mutedRoleId'], ['bypassnormy', 'normaBypassRoleId'], ['bypassticketow', 'ticketBypassRoleId'], ['bypasscaptchy', 'captchaBypassRoleId']],
  kategorie: [['pomoc', 'helpCategoryId'], ['middleman', 'middlemanCategoryId'], ['rekrutacja', 'recruitCategoryId'], ['zarzad', 'zarzadCategoryId'], ['ponizej50', 'amountCatM50'], ['od50', 'amountCat50'], ['od100', 'amountCat100'],
    ['od200', 'amountCat200'], ['od500', 'amountCat500'], ['przejete', 'claimedCategoryId'], ['zrealizowane', 'realizedCategoryId'], ['odwolania', 'appealCategoryId'], ['oszusci', 'scamCategoryId']],
  kanaly: [['legit', 'lcChannelId'], ['opinie', 'opinieChannelId'], ['blacklista', 'blChannelId'], ['boosty', 'boostyChannelId'], ['zaproszenia', 'zaproszeniaChannelId'], ['ogloszenia', 'ogloszeniaChannelId'],
    ['rozliczenia', 'rozliczeniaChannelId'], ['urlopy', 'urlopyChannelId'], ['zmiany', 'zmianyChannelId'], ['dzienne', 'dailyLcChannelId'], ['daily', 'dailyChannelId'], ['dailyextended', 'dailyExtendedChannelId'], ['kadra', 'kadraChannelId'],
    ['upomnienia', 'staffWarnChannelId'], ['oszusci', 'scamChannelId'], ['wezwania', 'wezwaniaChannelId'], ['propozycje', 'propozycjeChannelId'], ['chat', 'chatChannelId'], ['chatklient', 'clientChatChannelId'], ['ping', 'pingChannelIds']],
  statystyki: [['uzytkownicy', 'users'], ['klienci', 'clients'], ['wymiany', 'exchanges'], ['kwota', 'amount'], ['opinie', 'reviews'], ['legitchecki', 'legits']],
  logi: LOG_TYPES.map(([key]) => [key, key]),
};
const SETUP_GROUPS = { role: ['Wszystkie role', 'Rola'], kategorie: ['Wszystkie kategorie', 'Kategoria'], kanaly: ['Wszystkie kanały', 'Kanał'], statystyki: ['Wszystkie kanały statystyk', 'Statystyki'], logi: ['Wszystkie kanały logów', 'Logi'] };
const setupStore = (settings, group) => (group === 'statystyki' ? (settings.statChannels ??= {}) : group === 'logi' ? settings.logChannels : settings);
/** Ustawione pola: [grupa, opcja, pole, ID albo lista ID]. what: „all”, grupa albo „grupa:pole”. */
function setupEntries(g, what = 'all') {
  const [only, one] = what.split(':');
  return Object.entries(SETUP_FIELDS).filter(([group]) => only === 'all' || only === group)
    .flatMap(([group, rows]) => rows.map(([opt, field]) => [group, opt, field, setupStore(g.settings, group)[field]]))
    .filter(([, , field, value]) => (Array.isArray(value) ? value.length : value) && (!one || field === one));
}
const setupName = ([group, opt]) => `${SETUP_GROUPS[group][1]}: ${opt}`;
/** Podpowiedzi do /setup wyczysc: tylko to, co jest ustawione, z nazwą kanału albo roli. */
function clearChoices(dg, g, query) {
  const all = setupEntries(g);
  const target = (id) => { const role = dg?.roles?.cache?.get?.(id); return role ? `@${role.name}` : `#${dg?.channels?.cache?.get?.(id)?.name ?? 'usunięty'}`; };
  const list = [
    ...(all.length ? [['Wszystko z /setup', 'all']] : []),
    ...Object.keys(SETUP_GROUPS).filter((group) => all.some((e) => e[0] === group)).map((group) => [SETUP_GROUPS[group][0], group]),
    ...all.map((e) => [`${setupName(e)} (${[].concat(e[3]).map(target).join(', ')})`, `${e[0]}:${e[2]}`]),
  ];
  return list.filter(([name]) => plainName(name).includes(plainName(query))).slice(0, 25).map(([name, value]) => ({ name: name.slice(0, 100), value }));
}
/** /setup wyczysc: jedno ustawienie od razu, grupa albo wszystko po potwierdzeniu. */
async function clearSetup(i, what, sure = false) {
  const list = setupEntries(guild(i.guildId), what);
  const known = what === 'all' || SETUP_GROUPS[what] || Object.entries(SETUP_FIELDS).some(([group, rows]) => rows.some(([, field]) => `${group}:${field}` === what));
  if (!known) return replyFail(i, 'Wybierz pozycję z listy podpowiedzi.');
  if (!list.length) return replyFail(i, 'Tu nic nie jest ustawione.');
  if (!what.includes(':') && !sure) {
    return replyV2(i, plnPanel({ title: 'Usuwanie ustawień', emoji: '🧹', g: guild(i.guildId),
      blocks: [[line(emojis.alert, `**${what === 'all' ? 'Wszystko z /setup' : SETUP_GROUPS[what][0]}** (${code(list.length)}) przestanie działać, dopóki nie ustawisz tego od nowa.`), line(emojis.folder, list.map(setupName).join(', ').slice(0, 1500))]],
      buttons: [new ButtonBuilder().setCustomId(`dod:setup:${what}`).setLabel('USUŃ').setEmoji(emojis.trash ?? '🗑️').setStyle(ButtonStyle.Danger)] }));
  }
  const gg = updateGuild(i.guildId, (x) => {
    for (const [group, , field, value] of list) {
      if (group === 'statystyki' || group === 'logi') delete setupStore(x.settings, group)[field];
      else x.settings[field] = Array.isArray(value) ? [] : null;
    }
  });
  const done = plnPanel({ title: 'Ustawienia usunięte', emoji: '🧹', g: gg, blocks: [[line(emojis.like, `Usunięte: ${list.map((e) => code(setupName(e))).join(', ').slice(0, 2500)}`), line(emojis.menu, 'Nowe wpiszesz przez `/setup`, podgląd: `/setup pokaz`.')]] });
  await (sure ? i.update(v2(done)) : replyV2(i, done));
  if (list.some(([group]) => group === 'kategorie')) await refreshPanel(i.guild, 'tickety');
}

/** Nick i kolor bota - tylko po włączeniu w /setup bot. Zwraca listę problemów. */
async function styleBot(dg) {
  const { botNick, botColor } = guild(dg.id).settings;
  if (!botNick && !botColor) return [];
  const me = dg.members?.me ?? (await dg.members?.fetchMe?.().catch(() => null));
  if (!me) return ['bot nie widzi swojego konta na serwerze'];
  const problems = [];
  if (botNick && me.nickname !== BOT_NICK) await me.setNickname(BOT_NICK, 'Nick bota').catch((e) => problems.push(`nick: ${e.message}`));
  if (botColor) await colorBot(dg, me).catch((e) => problems.push(`kolor: ${e.message}`));
  if (problems.length) console.warn(`Wygląd bota (${dg.name}): ${problems.join(', ')}`);
  return problems;
}
async function setBotLook(i, nick, color) {
  if (nick === null && color === null) return replyFail(i, 'Wybierz `nick` albo `kolor`, np. `/setup bot nick:True kolor:True`.');
  await i.deferReply({ flags: V2_EPHEMERAL });
  const gg = updateGuild(i.guildId, (x) => Object.assign(x.settings, nick === null ? {} : { botNick: nick }, color === null ? {} : { botColor: color }));
  const problems = await styleBot(i.guild);
  const me = i.guild.members.me;
  if (nick === false && me?.nickname) await me.setNickname(null, 'Nick bota wyłączony').catch((e) => problems.push(`nick: ${e.message}`));
  if (color === false && gg.settings.botColorRoleId && me?.roles.cache.has(gg.settings.botColorRoleId)) await me.roles.remove(gg.settings.botColorRoleId, 'Kolor bota wyłączony').catch((e) => problems.push(`kolor: ${e.message}`));
  return i.editReply(v2(plnPanel({ title: 'Wygląd bota', emoji: '🤖', g: gg, blocks: [[
    ['Nick', gg.settings.botNick ? code(BOT_NICK) : code('bez zmian')], ['Kolor nicku', code(gg.settings.botColor ? 'włączony' : 'wyłączony')],
    ...(problems.length ? [line(emojis.alert, `Nie wyszło: ${problems.join(', ')}. Bot potrzebuje „Zarządzanie rolami” i „Zmiana pseudonimu”, a jego rola musi być wysoko.`)] : []),
  ]] })));
}

