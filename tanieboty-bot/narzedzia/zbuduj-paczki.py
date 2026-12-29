#!/usr/bin/env python3
"""Buduje paczki/exchange.zip i paczki/mcshop.zip z kodu botów, bez marki, ID i linków poprzednich klientów.

Użycie: python3 narzedzia/zbuduj-paczki.py <folder z plnexchange/ i watershop-bot/>
Każda podmiana musi trafić dokładnie tyle razy, ile oczekujemy - gdy kod źródłowy się zmieni, skrypt się zatrzyma.
"""
import json, os, re, shutil, subprocess, sys, tempfile, zipfile

SRC = os.path.abspath(sys.argv[1])
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'paczki')
DATE = (1980, 1, 1, 0, 0, 0)

CONFIG = r'''
// Ustawienia z config.json: token, guildId, nazwa oraz opcjonalne pola opisane w README.md.
const clientConfig = (() => {
  const file = join(dirname(fileURLToPath(import.meta.url)), 'config.json');
  if (!existsSync(file)) return {};
  try {
    const data = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    return process.argv.includes('--check') ? {} : data; // sprawdzenie działa zawsze na ustawieniach domyślnych
  } catch (err) {
    console.error(`❌ Błąd w config.json: ${err.message}`);
    console.error('   Sprawdź, czy każda wartość jest w cudzysłowie "…" i czy między polami są przecinki.');
    process.exit(1);
  }
})();
const cfgText = (key, fallback) => String(clientConfig[key] ?? '').trim() || fallback;
/** Kolor paska: "#FAE027". */
const cfgColor = (key, fallback) => (/^#?[0-9a-f]{6}$/i.test(cfgText(key, '')) ? parseInt(cfgText(key, '').replace('#', ''), 16) : fallback);
const cfgList = (key, fallback) => (Array.isArray(clientConfig[key]) && clientConfig[key].length ? clientConfig[key] : fallback);
'''


def rep(s, a, b, n=1):
    if s.count(a) != n:
        sys.exit(f'Podmiana trafia {s.count(a)} razy zamiast {n}: {a[:90]!r}')
    return s.replace(a, b)


def sub(s, pat, b, n=1, flags=re.S):
    out, k = re.subn(pat, b if callable(b) else lambda m: b, s, flags=flags)
    if k != n:
        sys.exit(f'Wzorzec trafia {k} razy zamiast {n}: {pat[:90]!r}')
    return out


def plain_dashes(s):
    return s.replace('—', '-').replace('–', '-')


def snippet(name):
    return open(os.path.join(os.path.dirname(os.path.abspath(__file__)), name)).read()


STYL = snippet('styl.js')

# Emoji w bocie Exchange: klucz → (zwykłe emoji, opis). Plik emotki/<klucz>.png podmienia je na własne.
EXCHANGE_EMOJI = {
    'hello': ('👋', 'powitanie, klient'), 'arrow': ('➜', 'strzałka przed wierszami'), 'alert': ('⚠️', 'ważne'), 'newspaper': ('📰', 'regulamin, powód, lista'),
    'partnership': ('🤝', 'realizator, uczestnicy'), 'discord': ('💬', 'Discord'), 'info': ('ℹ️', 'informacja'), 'tak': ('✅', 'reakcja TAK w „Czy legit”'),
    'nie': ('❌', 'reakcja NIE w „Czy legit”'), 'exchange': ('💱', 'wymiana'), 'wallet': ('👛', 'portfel, kwota'), 'folder': ('📂', 'przejęty ticket'),
    'pen': ('✏️', 'wybierz z listy'), 'pencil': ('🖊️', 'edycja'), 'brush': ('🖌️', 'ozdoby'), 'pin': ('📌', 'przypięta wiadomość'), 'menu': ('📋', 'menu'),
    'marker': ('🖍️', 'marker'), 'money': ('💵', 'kwota wymiany'), 'dollar': ('💰', 'zarobki'), 'moneyRain': ('💸', 'boost, event'), 'boxOpen': ('📬', 'ticket otwarty'),
    'boxClosed': ('📪', 'ticket zamknięty'), 'boxCart': ('🚚', 'wysyłka'), 'trophy': ('🏆', 'ranking'), 'puchar': ('🏅', 'wygrana, realizatorzy'), 'star': ('⭐', 'ocena'),
    'gift': ('🎁', 'nagroda'), 'confetti': ('🎉', 'dołącz do konkursu'), 'calc': ('🧮', 'kalkulator'), 'calendar': ('📅', 'daty, urlopy'), 'lamp': ('💡', 'porady'),
    'bell': ('🔔', 'uwaga, dopiski'), 'announce': ('📢', 'ogłoszenia'), 'announceS': ('📣', 'kanały'), 'link': ('🔗', 'linki'), 'mail': ('📩', 'zaproszenia'),
    'no': ('❌', 'błąd'), 'banHammer': ('🔨', 'ban, zamknięcie'), 'lockOpen': ('🔓', 'odblokowane'), 'lockClosed': ('🔒', 'zablokowane'), 'trash': ('🗑️', 'usuwanie'),
    'basket': ('🧺', 'nowa wymiana'), 'like': ('👍', 'gotowe'), 'dislike': ('👎', 'przeciw'), 'timer': ('⏳', 'oczekiwanie'), 'countdown': ('⏱️', 'odliczanie'),
    'crypto': ('🪙', 'krypto'), 'diamond': ('💎', 'zniżki'), 'fire': ('🔥', 'priorytet, rekordy'), 'rules': ('📜', 'regulamin'), 'stake': ('🎲', 'Stake'),
    'stopwatch': ('⏲️', 'czas'), 'bag': ('👜', 'torba'), 'heart': ('❤️', 'podziękowania'), 'rocket': ('🚀', '2. miejsce, tydzień'), 'search': ('🔎', 'szukaj, pytanie'),
}
EXCHANGE_METHODS = {
    'blik': '📱', 'kodblik': '🔢', 'paypal': '🅿️', 'psc': '🎫', 'pscnp': '🎟️', 'mypsc': '🔵', 'skrill': '🟪', 'neteller': '🟩', 'zen': '⚡', 'revolut': '💳', 'vcc': '💠',
    'vinted': '👕', 'bank': '🏦', 'express': '🚀', 'wplatomat': '🏧', 'stake': '🎲', 'crypto': '🪙', 'ltc': '⚪', 'btc': '🟠', 'eth': '🔷', 'usdt': '🟢', 'usdc': '🔹',
    'trx': '🔴', 'sol': '🟣', 'xmr': '🟧', 'PLN': '🇵🇱', 'USD': '🇺🇸', 'EUR': '🇪🇺',
}
TOKEN = re.compile(r'<a?:(\w+):(\d+)>')

EXCHANGE_EMOJI_SYNC = r"""// Własne emotki: pliki emotki/<nazwa>.png (.gif, .jpg, .webp) bot sam wgrywa do swoich emotek aplikacji
// (Developer Portal → Emojis). Brak pliku = zwykłe emoji. Nazwy są w emotki/LISTA-NAZW.txt.
const emojiDir = join(__dirname, 'emotki');
const emojiHashFile = join(__dirname, 'data', 'emotki.json');
const EMOJI_FILE_RE = /^([a-z0-9]+)\.(png|gif|jpe?g|webp)$/i;
/** nazwa pliku → miejsca w kodzie, w których jest ta emotka. */
function emojiSlots() {
  const slots = new Map();
  const add = (name, target, key) => slots.set(name.toLowerCase(), [...(slots.get(name.toLowerCase()) ?? []), [target, key]]);
  for (const k of Object.keys(emojis)) add(k, emojis, k);
  for (const [k, m] of Object.entries(methods)) add(k, m, 'emoji');
  for (const [k, m] of Object.entries(currencies)) add(k, m, 'emoji');
  return slots;
}
async function syncAppEmojis(c) {
  let files = [];
  try { files = readdirSync(emojiDir); } catch { /* brak folderu - zostają zwykłe emoji */ }
  const slots = emojiSlots();
  const found = files.map((f) => [f, EMOJI_FILE_RE.exec(f)?.[1]?.toLowerCase()]).filter(([, name]) => name);
  for (const [f, name] of found) if (!slots.has(name)) console.warn(`⚠️ emotki/${f}: nie znam tej nazwy, sprawdź emotki/LISTA-NAZW.txt.`);
  const known = found.filter(([, name]) => slots.has(name));
  if (!known.length) return console.log('😀 Emotki: zwykłe emoji (folder emotki/ jest pusty)');
  const existing = await c.application.emojis.fetch().catch((e) => { console.warn(`⚠️ Emotki aplikacji niedostępne: ${e.message}`); return null; });
  if (!existing) return;
  let hashes = {};
  try { hashes = readJson(emojiHashFile); } catch { /* pierwszy start */ }
  let uploaded = 0;
  let used = 0;
  for (const [f, name] of known) {
    try {
      const buf = readFileSync(join(emojiDir, f));
      const hash = createHash('sha1').update(buf).digest('hex');
      const appName = name.padEnd(2, '_');
      let e = existing.find((x) => x.name === appName) ?? null;
      if (!e || hashes[name] !== hash) {
        if (e) await e.delete().catch(() => {});
        e = await c.application.emojis.create({ attachment: buf, name: appName });
        hashes[name] = hash;
        uploaded++;
      }
      for (const [target, key] of slots.get(name)) target[key] = e.toString();
      used++;
    } catch (e) { console.warn(`⚠️ Emotka ${f}: ${e.message}`); }
  }
  try { mkdirSync(dirname(emojiHashFile), { recursive: true }); writeFileSync(emojiHashFile, JSON.stringify(hashes, null, 2)); } catch { /* sprawdzi przy następnym starcie */ }
  console.log(`😀 Emotki: ${used} własnych${uploaded ? `, wgrane teraz: ${uploaded}` : ''}`);
}

"""

STYLE_TEST = r"""
  {
    // Wygląd: duży nagłówek na kanale, mały dla jednej osoby, linie między częściami, stopka.
    const all = STYLED_VIEWS;
    for (const v of all) for (const size of ['# ', '## ', '']) {
      const raw = v.toJSON();
      const [c] = styleComponents([raw], size);
      const label = `wygląd „${JSON.stringify(raw.components[0]).slice(0, 70)}” (${size || 'mały'})`;
      const kids = c.components;
      const first = kids[0].type === 9 ? kids[0].components[0].content : kids[0].content;
      const rawHead = raw.components[0].content ?? raw.components[0].components?.[0]?.content ?? '';
      const titledView = /```/.test(rawHead) || rawHead.startsWith(`## ${brand.name.toUpperCase()} × `);
      if (titledView || (size === '' && /^(###|>) /.test(raw.components[0].content ?? ''))) assert(first.startsWith(`${size}\`\`\``) && first.endsWith('```'), `${label}: nagłówek ${first}`);
      assert(styleChars([c]) <= 4000 && styleCount([c]) <= 40, `${label}: limit Discorda`);
      assert(kids[0].type !== 14 && kids.at(-1).type !== 14 && !kids.some((x, n) => x.type === 14 && kids[n + 1]?.type === 14), `${label}: linie`);
      if (titledView) {
        assert(kids[1].type === 14 && kids[1].divider && kids.at(-2).type === 14 && kids.at(-2).divider && /^-# .*© \d{4} .* × /.test(kids.at(-1).content), `${label}: linia pod nagłówkiem i nad stopką ${kids.at(-1).content}`);
        kids.forEach((x, n) => { if (n && x.type !== 14 && kids[n - 1].type !== 14) assert(x.type === kids[n - 1].type && x.type !== 10, `${label}: brak linii przed ${x.type}`); });
      }
      const lost = (list) => list.flatMap((x) => (x.type === 1 ? x.components.map((y) => y.custom_id ?? y.url) : x.type === 10 ? [] : lost(x.components ?? [])));
      assert(JSON.stringify(lost(raw.components)) === JSON.stringify(lost(kids)), `${label}: przyciski bez zmian`);
      assert(JSON.stringify(styleComponents([c], size)[0]) === JSON.stringify(c), `${label}: drugie przejście nic nie zmienia`);
    }
    const [view] = [all.find((v) => /^#/.test(v.toJSON().components[0].content ?? ''))].map((v) => [v.toJSON()]);
    const head = (o) => { const b = o.body.data ?? o.body; return b.components[0].components[0].content.split('```')[0]; };
    const cb = (type, flags) => ({ fullRoute: '/interactions/1/tok/callback', method: 'POST', body: { type, data: { flags, components: view } } });
    const patch = { fullRoute: '/webhooks/1/tok/messages/@original', method: 'PATCH', body: { components: view } };
    assert(head(styleRequest(cb(4, 64))) === '' && head(styleRequest(patch)) === '', 'odpowiedź tylko dla jednej osoby: mały nagłówek, też po edycji');
    assert(head(styleRequest(cb(4, 0))) === '# ' && head(styleRequest(patch)) === '# ', 'publiczna odpowiedź: duży nagłówek');
    styleRequest({ fullRoute: '/interactions/1/tok/callback', method: 'POST', body: { type: 5, data: { flags: 64 } } });
    assert(head(styleRequest(patch)) === '' && head(styleRequest(cb(7, 0))) === '', 'prywatna odpowiedź po czekaniu i podmiana panelu: mały nagłówek');
    assert(head(styleRequest({ fullRoute: '/webhooks/1/tok', method: 'POST', body: { flags: 0, components: view } })) === '# ', 'publiczna dopowiedź: duży nagłówek');
    assert(head(styleRequest({ fullRoute: '/channels/5/messages', method: 'POST', body: { components: view } })) === '# ', 'panel na kanale: duży nagłówek');
    const modalBody = { fullRoute: '/interactions/1/tok/callback', method: 'POST', body: { type: 9, data: { components: [{ type: 18 }] } } };
    assert(styleRequest(modalBody) === modalBody, 'okienka bez zmian');
    privateReplies.clear();
  }
"""


def exchange(d):
    """Pełny bot exchange (plnexchange) bez marki, ID, rang, topki i linków tamtego serwera."""
    p = os.path.join(d, 'index.js')
    s = open(p).read()
    s = s.replace(r'[\s—–\-:•·|=,]', r'[\s\u2014\u2013\-:•·|=,]').replace(r'[+\-−–]', r'[+\-−\u2013]')

    # Emotki: definicje według klucza, reszta (testy) według tokenu.
    chars, ids = {}, {}
    def define(block, table):
        def one(m):
            key, token = m[1], TOKEN.search(m[0])
            if not token:
                return m[0]
            chars.setdefault(token[0], table[key]), ids.setdefault(token[2], table[key])
            return m[0].replace(token[0], table[key])
        return re.sub(r"^ +(\w+): ?.*$", one, block, flags=re.M)
    a, b = s.index('const emojis = {'), s.index('// Pasek po lewej')
    c, e = s.index('const methods = {'), s.index('const defaultFee')
    s = s[:a] + define(s[a:b], {k: v[0] for k, v in EXCHANGE_EMOJI.items()}) + s[b:c] + define(s[c:e], EXCHANGE_METHODS) + s[e:]
    s = TOKEN.sub(lambda m: chars.get(m[0], m[0]), s)
    for i, ch in ids.items():
        s = s.replace(f"'{i}'", f"'{ch}'").replace(f'"id":"{i}"', f'"name":"{ch}"')
    left = [t for t in TOKEN.findall(s) if t[1] != '0']
    if left:
        sys.exit(f'Zostały cudze emotki: {left[:3]}')

    # Konfiguracja marki.
    s = rep(s, "import { appendFileSync,", "import { createHash } from 'node:crypto';\nimport { appendFileSync,")
    s = rep(s, '// ═══ KONFIGURACJA MARKI ═', CONFIG.strip() + '\n\n// ═══ KONFIGURACJA MARKI ═')
    s = rep(s, "  name: 'PLN Exchange',\n  shortName: 'PLNExchange',\n  titleEmoji: '💱',\n  footerEmoji: '💱',\n", "  name: cfgText('nazwa', 'Exchange').slice(0, 40),\n  titleEmoji: cfgText('emoji', '💱'),\n")
    s = rep(s, 'const ACCENT = 0xfae027;', "const ACCENT = cfgColor('kolor', 0xfae027);")
    s = sub(s, r"const BOT_NICK = [^\n]*\nconst BOT_COLOR_ROLE = [^\n]*\nconst BOT_COLORS = [^\n]*", "const BOT_NICK = brand.name.slice(0, 32);\nconst BOT_COLOR_ROLE = `${brand.name} ・ BOT`;\nconst BOT_COLORS = { primaryColor: ACCENT, secondaryColor: cfgColor('kolor2', ACCENT === 0xfae027 ? 0xf0a920 : ACCENT) };")
    s = rep(s, "'PLN Exchange • Automatyczne LC'", '`${brand.name} • Automatyczne LC`')
    s = rep(s, "'PLN Exchange • Term chat'", '`${brand.name} • Term chat`')
    s = rep(s, "'Konfiguracja bota PLN Exchange'", "'Konfiguracja bota'")
    s = sub(s, r"\n    \.filter\(\(l\) => l && !/\^PLN EXCHANGE[^\n]*?&& !/", "\n    .filter((l) => l && !/")

    # Kanały, kategorie i rangi tamtego serwera → ustawienia.
    s = sub(s, r"// Kategoria odwołań[^\n]*\nconst DEFAULT_APPEAL_CATEGORY = [^\n]*\n", '')
    s = rep(s, "s.appealCategoryId ? `<#${s.appealCategoryId}>` : `<#${DEFAULT_APPEAL_CATEGORY}>`", 'chRef(s.appealCategoryId)')
    s = rep(s, "(g.settings.appealCategoryId || (i.guild.channels.cache?.get?.(DEFAULT_APPEAL_CATEGORY) ? DEFAULT_APPEAL_CATEGORY : null))", 'g.settings.appealCategoryId')
    s = sub(s, r"// Domyślne kanały logów na serwerze[^\n]*\nconst DEFAULT_LOG_CHANNELS = [^\n]*\n", '')
    s = rep(s, 's.logChannels[k] ?? DEFAULT_LOG_CHANNELS[k]', 's.logChannels[k]')
    s = sub(s, r"  const def = DEFAULT_LOG_CHANNELS\[kind\][^\n]*\n  if \(def\) return def;\n", '')
    s = sub(s, r" \(domyślnie \d{17,20}\)", '')
    s = sub(s, r"  if \(roles\?\.get\?\.\(DEFAULT_VERIFIED_ROLE\)\) return DEFAULT_VERIFIED_ROLE;\n", '')
    s = sub(s, r"const DEFAULT_VERIFIED_ROLE = [^\n]*\nconst USER_ROLE_PING = [^\n]*\n", 'const PING_DELETE_MS = 2000;\n')
    s = rep(s, "  const has = (m) => Boolean(m?.roles?.cache?.has(USER_ROLE_PING.roleId));\n", "  const g = guild(newM.guild.id);\n  const channels = g.settings.pingChannelIds ?? [];\n  const roleId = channels.length ? verifiedRoleId(newM.guild, g) : null;\n  if (!roleId) return 0;\n  const has = (m) => Boolean(m?.roles?.cache?.has(roleId));\n")
    s = rep(s, 'USER_ROLE_PING.channels.map', 'channels.map')
    s = rep(s, 'USER_ROLE_PING.deleteAfterMs', 'PING_DELETE_MS')
    s = sub(s, r"const MUTE_CHANNEL_IDS = [^\n]*\n", '')
    s = rep(s, "  const all = await allGuildChannels(dg);\n  const byId = all.filter((c) => MUTE_CHANNEL_IDS.includes(c.id));\n  return byId.length ? byId : all.filter((c) => muteByName(g, c));", "  return (await allGuildChannels(dg)).filter((c) => muteByName(g, c));")
    s = sub(s, r"/\*\* Kanały wyciszenia: te 3 kanały[^\n]*", '/** Kanały wyciszenia po nazwie: chat, chat klient, propozycje. */')
    s = sub(s, r"// Kanały, na których wyciszony nie pisze[^\n]*", '// Kanały, na których wyciszony nie pisze: chat, chat klient, propozycje.')

    # Upomnienia kadry i rangi bypass.
    s = sub(s, r"    const staffCh = type \? [^\n]*\n", "    const staffChId = type ? gg.settings.staffWarnChannelId : null;\n    const staffCh = staffChId ? await i.guild.channels.fetch(staffChId).catch(() => null) : null;\n")
    s = sub(s, r"// Pomocnik / administrator: na kanał upomnień kadry \(\d+\)", '// Pomocnik / administrator: na kanał upomnień kadry (/setup kanaly upomnienia)')
    s = sub(s, r"// Kanał upomnień pomocników[^\n]*\nconst STAFF_WARN_CHANNEL = [^\n]*\n// Rangi bypass[^\n]*\nconst NORMA_BYPASS_ROLE = [^\n]*\nconst TICKET_BYPASS_ROLE = [^\n]*\n",
            """// Rangi bypass (bot tworzy je przy pierwszym użyciu): norma - nie musi wyrabiać normy; ticket - odprzejmuje i zamyka (niezrealizowane) bez powodu.
const BYPASS_ROLES = { normaBypassRoleId: 'Bypass normy', ticketBypassRoleId: 'Bypass ticketów' };
async function bypassRole(dg, field) {
  const saved = guild(dg.id).settings[field];
  const role = (saved && dg.roles.cache.get(saved)) || dg.roles.cache.find((r) => r.name === BYPASS_ROLES[field] && !r.managed)
    || await dg.roles.create({ name: BYPASS_ROLES[field], permissions: [], reason: 'Ranga bypass' }).catch((e) => { console.warn(`Ranga ${BYPASS_ROLES[field]}:`, e.message); return null; });
  if (role && role.id !== saved) updateGuild(dg.id, (x) => { x.settings[field] = role.id; });
  return role?.id ?? null;
}
""")
    s = rep(s, "  const member = await i.guild.members.fetch(user.id).catch(() => null);\n  if (!member) return 'Tej osoby nie ma na serwerze.';\n  if (member.roles.cache.has(roleId))", "  if (!roleId) return 'Nie mogę utworzyć rangi - bot potrzebuje uprawnienia „Zarządzanie rolami”.';\n  const member = await i.guild.members.fetch(user.id).catch(() => null);\n  if (!member) return 'Tej osoby nie ma na serwerze.';\n  if (member.roles.cache.has(roleId))")
    s = rep(s, "      const err = await giveBypassRole(i, NORMA_BYPASS_ROLE, user);", "      const roleId = await bypassRole(i.guild, 'normaBypassRoleId');\n      const err = await giveBypassRole(i, roleId, user);")
    s = rep(s, '<@&${NORMA_BYPASS_ROLE}>', '<@&${roleId}>')
    s = rep(s, "      const err = await giveBypassRole(i, TICKET_BYPASS_ROLE, user);", "      const roleId = await bypassRole(i.guild, 'ticketBypassRoleId');\n      const err = await giveBypassRole(i, roleId, user);")
    s = rep(s, '<@&${TICKET_BYPASS_ROLE}>', '<@&${roleId}>')
    s = rep(s, "member?.roles?.cache?.has?.(NORMA_BYPASS_ROLE)", "g.settings.normaBypassRoleId && member?.roles?.cache?.has?.(g.settings.normaBypassRoleId)")
    s = rep(s, "Boolean(member?.roles?.cache?.has?.(TICKET_BYPASS_ROLE))", "{\n  const roleId = member?.guild ? guild(member.guild.id).settings.ticketBypassRoleId : null;\n  return Boolean(roleId && member.roles?.cache?.has?.(roleId));\n}")
    s = rep(s, "      .addChannelOption((o) => o.setName('kadra')", "      .addChannelOption((o) => o.setName('upomnienia').setDescription('Upomnienia pomocników i administratorów').addChannelTypes(ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('kadra')")
    s = rep(s, "kadra: 'kadraChannelId', propozycje:", "kadra: 'kadraChannelId', upomnienia: 'staffWarnChannelId', propozycje:")
    s = rep(s, "['Kadra', chRef(s.kadraChannelId)],", "['Kadra', chRef(s.kadraChannelId)], ['Upomnienia kadry', chRef(s.staffWarnChannelId)],\n      ['Ping nowych osób', (s.pingChannelIds ?? []).map((id) => `<#${id}>`).join(', ') || code('wyłączony')],")
    s = rep(s, "    .addSubcommand((s) => s.setName('pokaz').setDescription('Pokaż całą konfigurację'))", """    .addSubcommand((s) => s.setName('pokaz').setDescription('Pokaż całą konfigurację'))
    .addSubcommand((s) => s.setName('ping').setDescription('Krótki ping nowej osoby po weryfikacji (znika po 2 s). Bez kanałów = wyłącz')
      .addChannelOption((o) => o.setName('kanal1').setDescription('Kanał').addChannelTypes(ChannelType.GuildText))
      .addChannelOption((o) => o.setName('kanal2').setDescription('Drugi kanał').addChannelTypes(ChannelType.GuildText))
      .addChannelOption((o) => o.setName('kanal3').setDescription('Trzeci kanał').addChannelTypes(ChannelType.GuildText)))""")
    s = rep(s, "      if (sub === 'statystyki') {\n", "      if (sub === 'ping') gg.settings.pingChannelIds = [...new Set(['kanal1', 'kanal2', 'kanal3'].map((o) => i.options.getChannel(o)?.id).filter(Boolean))];\n      if (sub === 'statystyki') {\n")
    s = rep(s, "    return replyV2(i, setupView(g, sub));\n", "    return replyV2(i, setupView(g, sub === 'ping' ? 'kanaly' : sub));\n")

    # Backup Vaultcord: własny link albo bot i numer serwera klienta.
    s = sub(s, r"// Publiczny link weryfikacji Vaultcord[^\n]*\nconst DEFAULT_BACKUP_URL = [^\n]*\n", '')
    s = sub(s, r"// Bezpośrednia autoryzacja Discorda \(jak[^\n]*\n// state = [^\n]*\nconst VAULTCORD_STATE = [^\n]*\nconst DEFAULT_BACKUP_BOT_ID = [^\n]*\nconst vaultcordAuthUrl = \(clientId, state = VAULTCORD_STATE\) =>",
            "// Bezpośrednia autoryzacja Discorda (jak „Verify now” w Vaultcordzie): client_id = ID bota Vaultcorda, state = numer serwera w Vaultcordzie.\nconst vaultcordAuthUrl = (clientId, state) =>")
    s = sub(s, r"  const botId = g\.settings\?\.backupBotId \|\| DEFAULT_BACKUP_BOT_ID;\n  return botId \? [^\n]*\n", "  const { backupBotId, backupState } = g.settings ?? {};\n  return backupBotId && backupState ? vaultcordAuthUrl(backupBotId, backupState) : null;\n")
    s = sub(s, r"  if \(DEFAULT_BACKUP_BOT_ID \|\| g\.settings\.backupUrl \|\| g\.settings\.backupBotId\) return null;[^\n]*", "  if (g.settings.backupUrl || g.settings.backupBotId || !g.settings.backupState) return null;")
    s = sub(s, r"\['Backup \(Vaultcord\)', s\.backupUrl \? [^\n]*?\]\]\),", "['Backup (Vaultcord)', s.backupUrl ? code('własny link') : backupUrlFor(g) ? `autoryzacja przez <@${s.backupBotId}>` : code('brak')]]),")
    s = sub(s, r" \(domyślnie \$\{'\d+'\}\)", ', wymagany razem z botem')
    s = rep(s, " (np. PLNexchange backup)", '')
    s = rep(s, " (np. „PLNexchange backup”)", '')
    s = rep(s, "`/setup backup bot:@PLNexchange backup`", "`/setup backup bot:@bot state:numer`")
    s = rep(s, "      if (bot && !bot.bot) return", "      if (bot && !i.options.getString('state') && !guild(i.guildId).settings.backupState) return replyFail(i, 'Podaj też `state`, czyli numer serwera z linku Vaultcorda (`state=…`).');\n      if (bot && !bot.bot) return")
    s = sub(s, r" \(„PLNexchange backup\"[^\n)]*?nazwa z", ' (nazwa z')
    s = rep(s, "    const g = guild(i.guildId);\n    const msg = await channel.send(v2(PANEL_TYPES[typ].view(g)));", "    const g = guild(i.guildId);\n    if (typ === 'backup' && !backupUrlFor(g)) return replyFail(i, 'Najpierw ustaw link: `/setup backup link:https://…` albo `/setup backup bot:@bot state:numer`.');\n    const msg = await channel.send(v2(PANEL_TYPES[typ].view(g)));")
    s = rep(s, "  // ── Tickety ──\n  if (ns === 'ticket') {", "  if (ns === 'backup') return replyFail(i, 'Backup nie jest jeszcze ustawiony. Napisz do administracji.');\n\n  // ── Tickety ──\n  if (ns === 'ticket') {")

    # Stara topka i liczniki tamtego serwera: usunięte w całości (dane, komenda, start). Zostaje /kwota-klienta import.
    s = sub(s, r"// Dane ze starego bota — wgrywane RAZ.*?(?=/\*\* Liczby w nazwach kanałów)", '')
    s = sub(s, r"\n    \.addSubcommand\(\(s\) => s\.setName\('stara-topka'\)[^\n]*\),\n", ',\n')
    s = sub(s, r"    if \(i\.options\.getSubcommand\(\) === 'stara-topka'\) \{.*?\n    \}\n(?=    const kto = )", '')
    s = sub(s, r"  try \{ importOldTop\(dg\); \}[^\n]*\n", '')
    # Startowe rangi za kwotę: mechanizm zostaje, dane bierze z config.json klienta.
    ranks = re.search(r"// Rangi klientów z serwera[^\n]*\n[^\n]*\n(const DEFAULT_AMOUNT_RANKS = \[.*?\n\];\n)", s, re.S)
    s = rep(s, ranks[0], """/** Pary z config.json: [["ID", kwota], …]. Błędne wpisy są pomijane. */
const idPairs = (list) => (Array.isArray(list) ? list : []).map((x) => [String(x?.[0] ?? ''), Number(x?.[1])]).filter(([id, amount]) => /^\\\\d{17,20}$/.test(id) && amount > 0);
// Startowe rangi klientów (config.json → "rangiKwoty": [["ID rangi", kwota], …], 0.01 = od 1 wymiany). Wpisywane same,
// gdy /rangi-kwoty nie jest jeszcze ustawione. Bez configu: /rangi-kwoty wklej.
const DEFAULT_AMOUNT_RANKS = idPairs(clientConfig.rangiKwoty);
""".replace('\\\\', '\\'))
    s = rep(s, "  if (have.length < 3) return 0;\n", "  if (!have.length) return 0;\n")

    # Emotki, wygląd i start.
    s = rep(s, 'try { files = readdirSync(bannerDir); } catch { return \'folderu', "try { files = readdirSync(bannerDir).filter((f) => f !== 'LISTA-NAZW.txt'); } catch { return 'folderu")
    s = rep(s, '`folder banery/ jest pusty (${files.length} plików bez pasującej nazwy)`', "files.length ? `folder banery/: ${files.length} plików bez pasującej nazwy` : 'folder banery/ jest pusty (panele bez obrazka)'")
    s = sub(s, r"// Bot widzi własne emoji tylko z serwerów.*?(?=async function onReady)", EXCHANGE_EMOJI_SYNC)
    s = rep(s, '// ═══ INTERAKCJE (przyciski, menu, modale) ═', STYL + "// ═══ INTERAKCJE (przyciski, menu, modale) ═")
    s = rep(s, 'const panelNames = new Map();', "const isLogChannel = (id) => Object.values(store.guilds).some((g) => Object.values(g.settings?.logChannels ?? {}).includes(id));\nconst panelNames = new Map();")
    s = rep(s, "async function handleInteraction(i) {\n", "async function handleInteraction(i) {\n  if (i.message?.flags?.has?.(MessageFlags.Ephemeral)) markPrivate(i.token);\n")
    s = rep(s, "  client.once(Events.ClientReady, onReady);", "  styleRequests(client.rest);\n  client.once(Events.ClientReady, onReady);")
    s = rep(s, "  console.log(`✅ Zalogowano jako ${c.user.tag}`);\n", "  console.log(`✅ Zalogowano jako ${c.user.tag}`);\n  console.log('🧩 Bot Exchange, wersja @WERSJA@');\n".replace('@WERSJA@', VERSION['exchange']))
    s = sub(s, r"const configFile = [^\n]+\nconst fileConfig = [^\n]+", 'const fileConfig = clientConfig;')
    s = s.replace("❌ | Nie wybrano żadnej opcji", '👇 ︲ Kliknij, aby wybrać opcję')

    s = exchange_extras(s)

    # Folder serwera bez ustawień (np. sam dziennik po nagłym wyłączeniu) nie może zatrzymać bota.
    s = rep(s, "    if (k === 'settings') {\n", "    if (k === 'settings') {\n      g.settings ??= {};\n")
    # Test: dane tamtego serwera → zmyślone.
    cut = s.index('// ═══ SPRAWDZENIE OFFLINE')
    live, test = s[:cut], s[cut:]
    test = sub(test, r"    assert\(OLD_TOP\.clients[^\n]*\n", '')
    test = rep(test, "function selfTest() {\n", "function selfTest() {\n  " + ranks[1].replace('\n', '\n  ').rstrip() + '\n')
    test = rep(test, "    // Rangi za kwotę\n", "    assert(JSON.stringify(idPairs([['100000000000000501', 500], ['zle', 5], ['100000000000000502', 'x'], null])) === '[[\"100000000000000501\",500]]' && idPairs(undefined).length === 0, 'config: pary ID i kwota, błędne pomijane');\n    // Rangi za kwotę\n")
    test = sub(test, r"    assert\(JSON\.stringify\(backupPanelView\(\{ \.\.\.g, settings: \{ \.\.\.g\.settings, backupUrl: null, backupBotId: null \} \}\)[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*\n",
               """    assert(JSON.stringify(backupPanelView({ ...g, settings: { ...g.settings, backupUrl: null, backupBotId: null } }).toJSON()).includes('backup:missing'), 'BACKUP bez ustawień: bez cudzego linku');
    assert(cleanVaultcordUrl('https://vaultcord.win/moj-serwer?in_progress=1&ref=abc') === 'https://vaultcord.win/moj-serwer', 'link Vaultcord bez parametrów sesji');
    assert(JSON.stringify(backupPanelView({ ...g, settings: { ...g.settings, backupUrl: null, backupBotId: '1423', backupState: '77' } }).toJSON()).includes('client_id=1423&redirect_uri=https%3A%2F%2Fvaultcord.win%2Fauth&response_type=code&scope=identify%20guilds.join&state=77'), 'BACKUP z botem i numerem serwera');
""")
    test = sub(test, r" && DEFAULT_LOG_CHANNELS\.historiaLc === '\d+', 'log [^\n]*?'\);", ", 'log historii wymiany');")
    test = sub(test, r"kj\.includes\('\"name\":\"konfeti\"'\) && kj\.includes\('\"name\":\"gazeta\"'\) && !kj\.includes\('🎉'\) && !kj\.includes\('📋'\)", "kj.includes('\"name\":\"📰\"')")
    test = test.replace("'PLN EXCHANGE ・ 2026'", '`EXCHANGE ・ ${new Date().getFullYear()}`')
    test = rep(test, "`> ${methods.blik.emoji} × **KOD BLIK:** ", "`> ${methods.kodblik.emoji} × **KOD BLIK:** ")
    test = rep(test, '🎫 __**`PSC BEZ PARAGONU`**__', '🎟️ __**`PSC BEZ PARAGONU`**__')
    # Wygląd sprawdzany na wszystkich panelach.
    test = rep(test, "  console.log(`✅ ${views.length} paneli,", STYLE_TEST.replace('STYLED_VIEWS', '[...views, setupView(gFull)]') + "  console.log(`✅ ${views.length} paneli,")
    known = {}
    test = re.sub(r"(?<!\d)\d{17,20}(?![\dn])", lambda m: known.setdefault(m[0], str(10 ** 18 + len(known) + 1)), test)
    # Nicki osób z tamtego serwera → osoba1, osoba2…
    for n, nick in enumerate(sorted(set(re.findall(r"(?:username|displayName): '(\w{4,})", test)) - {'test'}, key=len, reverse=True), 1):
        live, test = (re.sub(rf'(?<!\w){nick}(?!\w)', f'osoba{n}', x) for x in (live, test))
    s = live + test

    s = s.replace('46009', '12345').replace('46010', '12346').replace('**`46 009`**', '**`12 345`**')
    s = rep(s, '} ** MINIMALNA', '} **MINIMALNA')
    s = s.replace('PLN EXCHANGE', 'EXCHANGE').replace('PLN Exchange', 'Exchange').replace("?? 'plnexchange'", "?? 'serwer'").replace('plnexchange', 'twoj-link')
    open(p, 'w').write(plain_dashes(s))
    shutil.rmtree(os.path.join(d, 'banery'), ignore_errors=True)
    names = [f'{k}: {v[1]}' for k, v in EXCHANGE_EMOJI.items()]
    folder_list(d, 'emotki', 'Wrzuć tu własne emotki. Nazwa pliku = nazwa z listy, np. exchange.png albo arrow.gif (max 256 KB).\nBez pliku bot używa zwykłego emoji. Po wgraniu zrestartuj bota.',
                names + [''] + [f'{k.lower()}: metoda płatności / waluta' for k in EXCHANGE_METHODS if k not in EXCHANGE_EMOJI])
    keys = re.search(r"const BANNER_KEYS = \[(.*?)\];", s, re.S)[1]
    folder_list(d, 'banery', BANNERS_INFO, re.findall(r"'([^']+)'", keys))


def exchange_extras(s):
    """Funkcje ponad oryginał: ochrona, QR, nasłuch wypłat, lista oszustów, wezwania, /nuke, captcha (narzedzia/exchange-dodatki.js)."""
    s = rep(s, "import { createHash } from 'node:crypto';\n", "import { createHash } from 'node:crypto';\nimport { deflateSync } from 'node:zlib';\nimport qrcode from 'qrcode-generator';\n")
    s = rep(s, '// ═══ INTERAKCJE (przyciski, menu, modale) ═', snippet('exchange-dodatki.js') + '// ═══ INTERAKCJE (przyciski, menu, modale) ═')
    head = "  const [ns, action, ...rest] = i.customId.split(':');\n  const g = guild(i.guildId);\n"
    s = rep(s, "async function handleComponent(i) {\n" + head, "async function handleComponent(i) {\n" + head + "  if (EXTRA_NS.has(ns) || (ns === 'dane' && action === 'qr')) return extraComponent(i, g, ns, action, rest);\n")
    s = rep(s, "async function handleModal(i) {\n" + head, "async function handleModal(i) {\n" + head + "  if (ns === 'osz') return extraModal(i, g);\n")
    # Przejęcie: captcha i nasłuch.
    a = s.index("    if (action === 'claim') {")
    b = s.index("    if (action === 'unclaim') {", a)
    claim = s[a:b]
    claim = rep(claim, "      const now = Date.now();\n", "      if (await claimCaptcha(i, g, rest)) return;\n      if (ticket.claimedBy) return i.editReply(v2(fail(`Ticket przejął już <@${ticket.claimedBy}>.`)));\n      const now = Date.now();\n")
    claim = rep(claim, "await i.deferReply({ flags: V2_EPHEMERAL });", "if (!i.deferred) await i.deferReply({ flags: V2_EPHEMERAL });")
    s = s[:a] + claim + s[b:]
    s = rep(s, "claimLogView(tk, channel, gg, claimer), ticketTypes[tk.type].log, 'ticket');\n  return noData;", "claimLogView(tk, channel, gg, claimer), ticketTypes[tk.type].log, 'ticket');\n  syncWatch(dg, tk);\n  return noData;")
    s = rep(s, ".setLabel('× SKOPIUJ DANE').setEmoji(emojis.wallet).setStyle(ButtonStyle.Secondary)],", ".setLabel('× SKOPIUJ DANE').setEmoji(emojis.wallet).setStyle(ButtonStyle.Secondary),\n      new ButtonBuilder().setCustomId(`dane:qr:${userId}:${m}`).setLabel('× KOD QR').setEmoji(emojis.search).setStyle(ButtonStyle.Secondary)],")
    s = rep(s, "  if (ticket.claimedBy) blocks.push(`> ${emojis.arrow} × **Obsługuje:** <@${ticket.claimedBy}>`);\n  if (ticket.priority)", "  if (g.scammers?.[ticket.userId]) blocks.push(line(emojis.alert, `**Uwaga: ta osoba jest na liście oszustów!** Powód: ${code(g.scammers[ticket.userId].reason)}`));\n  if (ticket.claimedBy) blocks.push(`> ${emojis.arrow} × **Obsługuje:** <@${ticket.claimedBy}>`);\n  if (ticket.priority)")
    # Zdarzenia.
    s = rep(s, "  countMember(member.guild.id, 'joined');\n", "  countMember(member.guild.id, 'joined');\n  if (await raidGuard(member)) return;\n")
    s = rep(s, "    GatewayIntentBits.GuildInvites,\n    GatewayIntentBits.GuildMessages,\n", "    GatewayIntentBits.GuildInvites,\n    GatewayIntentBits.GuildModeration, // dziennik zdarzeń dla anty-nuke\n    GatewayIntentBits.GuildMessages,\n")
    s = rep(s, "  client.on(Events.GuildRoleDelete,", "  client.on(Events.GuildAuditLogEntryCreate, (entry, dg) => onAuditEntry(entry, dg).catch((e) => console.error('Anty-nuke:', e.message)));\n  client.on(Events.GuildRoleDelete, (r) => rememberRemoved(r.guild, 'role', r));\n  client.on(Events.ChannelDelete, (ch) => ch.guild && rememberRemoved(ch.guild, 'channel', ch));\n  client.on(Events.GuildRoleDelete,")
    s = rep(s, "  startDailyLcTimer(c);\n", "  setInterval(() => tickWatch(c).catch((e) => console.error('Nasłuch wypłat:', e.message)), 60_000);\n  startDailyLcTimer(c);\n")
    s = rep(s, "  if (g.settings.leaveChannelId) {", "  if (raidKicked.delete(member.id)) return;\n  if (g.settings.leaveChannelId) {")
    s = rep(s, "  await run(m, `${powod} • ${i.user.tag}`);\n", "  await run(m, `${powod} • ${i.user.tag}`);\n  if (kind === 'Ban' || kind === 'Kick') countAction(i, kind === 'Ban' ? AuditLogEvent.MemberBanAdd : AuditLogEvent.MemberKick, m.id);\n")
    # Kto widzi nowe komendy: /wezwij i /qr wszyscy, /oszusci exchangerzy i administracja (klienci mają panel).
    s = rep(s, "const PUBLIC_COMMANDS = new Set(['termchat']);", "const PUBLIC_COMMANDS = new Set(['termchat', 'wezwij', 'qr']);")
    s = rep(s, "'odprzejmij', 'kyc']);", "'odprzejmij', 'kyc', 'oszusci']);")
    # Panele, logi, ustawienia.
    s = rep(s, "  znizka: { name: 'Wylosuj zniżkę', view: (g) => znizkaPanelView(g) },\n", "  znizka: { name: 'Wylosuj zniżkę', view: (g) => znizkaPanelView(g) },\n  oszusci: { name: 'Sprawdź oszusta', view: (g) => oszusciPanelView(g) },\n")
    s = rep(s, "  ['fixy', 'Fixy'],", "  ['ochrona', 'Logi ochrony i moderacji'], ['fixy', 'Fixy'],")
    s = rep(s, "security: ['logisecurity']", "security: ['logisecurity'], ochrona: ['logiochron', 'logimoderac']")
    # „logi security” zostają wyciszone jak w oryginale - trafiają na kanał „ochrona”, dopiero gdy ktoś go ustawi.
    s = rep(s, "  if (MUTED_LOGS.has(kind)) return false;\n", "  if (kind === 'security') kind = 'ochrona';\n  if (MUTED_LOGS.has(kind)) return false;\n")
    s = rep(s, "      .addChannelOption((o) => o.setName('upomnienia')", "      .addChannelOption((o) => o.setName('oszusci').setDescription('Karty z listy oszustów').addChannelTypes(ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('wezwania').setDescription('Wezwania moderatora (/wezwij)').addChannelTypes(ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('upomnienia')")
    s = rep(s, "upomnienia: 'staffWarnChannelId',", "upomnienia: 'staffWarnChannelId', oszusci: 'scamChannelId', wezwania: 'wezwaniaChannelId',")
    s = rep(s, "    .addSubcommand((s) => s.setName('ping')", """    .addSubcommand((s) => s.setName('captcha').setDescription('Captcha przy przejmowaniu ticketów')
      .addBooleanOption((o) => o.setName('wlaczona').setDescription('Włączyć?').setRequired(true)))
    .addSubcommand((s) => s.setName('nasluch').setDescription('Wykrywanie wypłat i wpłat LTC / SOL w ticketach wymiany')
      .addBooleanOption((o) => o.setName('wlaczony').setDescription('Włączyć?').setRequired(true))
      .addIntegerOption((o) => o.setName('potwierdzenia').setDescription('Po ilu potwierdzeniach LTC wpłata jest pewna (domyślnie 1)').setMinValue(1).setMaxValue(6)))
    .addSubcommand((s) => s.setName('ping')""")
    s = rep(s, "      if (sub === 'ping') gg.settings.pingChannelIds", "      if (sub === 'captcha') gg.settings.claimCaptcha = i.options.getBoolean('wlaczona');\n      if (sub === 'nasluch') Object.assign(gg.settings, { watchPayouts: i.options.getBoolean('wlaczony'), watchConfirmations: i.options.getInteger('potwierdzenia') ?? watchConf(gg) });\n      if (sub === 'ping') gg.settings.pingChannelIds")
    s = rep(s, "      ['Ping nowych osób',", "      ['Lista oszustów', chRef(s.scamChannelId)], ['Wezwania moderatora', chRef(s.wezwaniaChannelId)],\n      ['Ping nowych osób',")
    s = rep(s, "      ['Limit przejętych ticketów', `", "      ['Captcha przejęcia', code(s.claimCaptcha ? 'włączona' : 'wyłączona')], ['Nasłuch LTC / SOL', code(watchOn(g) ? `włączony, potwierdzenia: ${watchConf(g)}` : 'wyłączony')],\n      ['Ochrona', `anty-nuke ${code(ochronaOf(g).nuke ? 'włączony' : 'wyłączony')} • anty-raid ${code(ochronaOf(g).raid ? 'włączony' : 'wyłączony')}`],\n      ['Limit przejętych ticketów', `")
    # Sprawdzenie offline.
    s = rep(s, "if (process.argv.includes('--check')) { selfTest(); process.exit(0); }", "if (process.argv.includes('--check')) { selfTest(); await extraTest(); process.exit(0); }")
    s = rep(s, "function selfTest() {\n", snippet('exchange-dodatki.test.js') + "\nfunction selfTest() {\n")
    return s


def folder_list(d, folder, info, names):
    """Pusty folder na grafiki klienta z listą nazw plików."""
    path = os.path.join(d, folder)
    shutil.rmtree(path, ignore_errors=True)
    os.makedirs(path)
    open(os.path.join(path, 'LISTA-NAZW.txt'), 'w').write(f'{info}\n\n' + '\n'.join(names) + '\n')


BANNERS_INFO = 'Wrzuć tu własne banery. Nazwa pliku = nazwa z listy, np. konkurs.png (też .jpg, .gif, .webp).\nBez pliku panel wysyła się bez obrazka. Po wgraniu zrestartuj bota.'


def mcshop(d):
    p = os.path.join(d, 'index.js')
    s = open(p).read()
    s = rep(s, '// ═══ KONFIGURACJA MARKI ═', CONFIG.strip() + '\n\n// ═══ KONFIGURACJA MARKI ═')
    s = rep(s, "  name: 'Water Shop™',\n  titleEmoji: '🌊',\n  vanityFallback: 'watershop',",
            "  name: cfgText('nazwa', 'Mój Sklep'),\n  titleEmoji: cfgText('emoji', '🛒'),\n  // Końcówka stałego linku serwera (.gg/…), np. do dropu za status.\n  vanityFallback: cfgText('link', 'twoj-link').replace(/^.*\\//, ''),")
    # Osoby z pełnym dostępem: zamiast wpisanych na stałe - lista w config.json (domyślnie pusta).
    s = sub(s, r"/\*\* Osoby z pełnym dostępem[^\n]*\nconst SUPER_IDS = [^\n]*\n", "/** Osoby z pełnym dostępem do bota poza administracją serwera: config.json → \"pelnyDostep\": [\"ID osoby\"]. */\nconst FULL_ACCESS = new Set(cfgList('pelnyDostep', []).map(String).filter((id) => /^\\d{17,20}$/.test(id)));\n").replace('SUPER_IDS', 'FULL_ACCESS')
    # Emotki z cudzych serwerów.
    servers = re.findall(r"^  (\w+): '<", re.search(r"const SERVER_EMOJI = \{.*?\n\};", s, re.S)[0], re.M)
    s = sub(s, r"const SERVER_EMOJI = \{.*?\n\};", 'const SERVER_EMOJI = {\n' + ''.join(f"  get {k}() {{ return E.{k.upper()}; }},\n" for k in servers) + '};')
    s = rep(s, "const EMOJI_DEFAULTS = {\n", "const EMOJI_DEFAULTS = {\n  ARROW: cfgText('strzalka', '➜'), TAK: '✅', NIE: '❌',\n  " + ' '.join(f'{k.upper()}: null,' for k in servers) + ' // logo serwera przy cenniku (bez pliku: brak emotki)\n')
    s = rep(s, "if (m && EMOJI_DEFAULTS[m[1].toUpperCase()])", "if (m && m[1].toUpperCase() in EMOJI_DEFAULTS)")
    s = sub(s, r"  const slots = \[\n    \[emojis, 'arrow'\].*?\n  \];", "  const slots = [[E, 'ARROW'], [EXT_EMOJI, 'footer'], [EXT_EMOJI, 'ana']];")
    s = rep(s, "const TAK_ID = emojiId(emojis.tak);\nconst NIE_ID = emojiId(emojis.nie);\n", '')
    s = rep(s, "(TAK_ID && e?.id === TAK_ID)", "(emojiId(emojis.tak) && e?.id === emojiId(emojis.tak))")
    s = rep(s, "(NIE_ID && e?.id === NIE_ID)", "(emojiId(emojis.nie) && e?.id === emojiId(emojis.nie))")
    s = sub(s, r"const EXT_EMOJI = [^\n]*", "const EXT_EMOJI = { footer: brand.titleEmoji, ana: '💎' };")
    s = sub(s, r"  arrow: '<a:[^\n]*", "  get arrow() { return E.ARROW; }, // przed wierszami")
    s = sub(s, r"  tak: '<a:[^\n]*", "  get tak() { return E.TAK; },")
    s = sub(s, r"  nie: '<a:[^\n]*", "  get nie() { return E.NIE; },")
    # Kanały i role poprzedniego serwera.
    s = sub(s, r"const DEFAULT_DAILY_LC_CHANNEL = [^\n]*", 'const DEFAULT_DAILY_LC_CHANNEL = null;')
    s = sub(s, r"const DEFAULT_INVITES_CHANNEL = [^\n]*", 'const DEFAULT_INVITES_CHANNEL = null;')
    s = sub(s, r"// Rangi poziomów na serwerze[^\n]*\nconst DEFAULT_BONUS_ROLES = \{.*?\n\};", '// Rangi poziomów: bot tworzy je sam albo ustawiasz własne: /ustawienia bonusy.\nconst DEFAULT_BONUS_ROLES = {};')
    s = sub(s, r"const ROLE_100 = [^\n]*", "const ROLE_100 = { min: 100, id: cfgText('ranga100zl', null) };")
    s = sub(s, r"const VERIFY_LINKS = \{.*?\n\};\nconst verifyLinkOf = [^\n]*", "const verifyLinkOf = () => (/^https:\\/\\/\\S{1,500}$/.test(clientConfig.linkWeryfikacji ?? '') ? clientConfig.linkWeryfikacji : null);")
    s = rep(s, '// Link jest publiczny i przypisany do serwera. Serwer bez linku ma zwykły przycisk z rolą.', '// Link: config.json → linkWeryfikacji. Bez niego jest zwykły przycisk z rolą.')
    s = rep(s, "przycisk otwiera zgodę Discorda, a zapis osoby i rolę robi strona backupu, nie ten bot.", "przycisk otwiera stronę weryfikacji, a rolę nadaje ta strona, nie ten bot.")
    # Nagrody i bonusy ustawiane w config.json.
    for name, key in [('KOLO_PRIZES', 'kolo'), ('DROP_PRIZES', 'drop'), ('NAGRODY_ZA_ZAPROSZENIA', 'nagrodyZaZaproszenia'), ('BONUS_TIERS', 'bonusy')]:
        m = re.search(r"const %s = (\[\n.*?\n\]);" % name, s, re.S)
        if not m:
            sys.exit(f'Brak listy {name}')
        s = s[:m.start()] + f"const {name} = cfgList('{key}', {m[1]});" + s[m.end():]
    s = sub(s, r"const DROP_STATUS_RE = [^\n]*", "const DROP_STATUS_RE = new RegExp(`(discord\\\\.gg|\\\\.gg)/${brand.vanityFallback.replace(/[^\\w-]/g, '')}\\\\b`, 'i');")
    # Wygląd paneli (narzedzia/styl.js).
    s = sub(s, r"const ACCENT = (0x[0-9a-f]+);", 'const ACCENT = cfgColor(\'kolor\', @KOLOR@);').replace('@KOLOR@', re.search(r"const ACCENT = (0x[0-9a-f]+);", open(p).read())[1])
    s = rep(s, "async function handleInteraction(i) {\n", STYL + "const isLogChannel = (id) => [...store.values()].some((g) => Object.entries(g.settings ?? {}).some(([k, v]) => v === id && /log/i.test(k)));\n\nasync function handleInteraction(i) {\n  if (i.message?.flags?.has?.(MessageFlags.Ephemeral)) markPrivate(i.token);\n")
    s = sub(s, r"(?<=partials: \[Partials\.Message, Partials\.Reaction, Partials\.User\],\n  \}\);\n)", '  styleRequests(client.rest);\n')
    s = rep(s, "  console.log(`✅ Logika zaproszeń, ${views.length}", STYLE_TEST.replace('STYLED_VIEWS', 'views') + "  console.log(`✅ Logika zaproszeń, ${views.length}")
    # Marka w tekstach.
    s = rep(s, "'## ```🌊 ︲ WATER SHOP × REGULAMIN SPRZEDAWCÓW```'", "`## \\`\\`\\`${brand.titleEmoji} ︲ ${brand.name.toUpperCase()} × REGULAMIN SPRZEDAWCÓW\\`\\`\\``")
    s = rep(s, "︲ © 2026 Watɛr shop™`", "︲ © ${new Date().getFullYear()} ${brand.name}`")
    s = rep(s, " *(krowy płacą 100 zł)*", '')
    s = sub(s, r"  console\.log\('🧩 Wersja bota:[^\n]*", "  console.log('🧩 Bot MC Shop, wersja @WERSJA@');".replace('@WERSJA@', VERSION['mcshop']))
    s = re.sub(r" ?\(jak (?:w PLN Exchange|na plnexchange|na tanieboty)\)", '', s)
    s = rep(s, ' (jak „WARN WYSTAWIONY” na plnexchange)', '')
    # Testy: marka domyślna i brak linku na stałe.
    s = sub(s, r"weryfikacjaView\(g, VERIFY_LINKS\['\d+'\]\)", "weryfikacjaView(g, 'https://example.com/weryfikacja')")
    s = sub(s, r"  \{\n    const link = VERIFY_LINKS\[.*?\n  \}\n", """  {
    const has = (v, t) => JSON.stringify(v.toJSON()).includes(t);
    assert(has(weryfikacjaView(g, 'https://example.com/w'), 'https://example.com/w') && has(weryfikacjaView(g, null), 'weryf:go'), 'weryfikacja: link albo przycisk');
  }
""")
    s = rep(s, "DROP_STATUS_RE.test('sklep .gg/watershop') && DROP_STATUS_RE.test('discord.gg/WaterShop') && !DROP_STATUS_RE.test('gg/watershopx')",
            "DROP_STATUS_RE.test(`sklep .gg/${brand.vanityFallback}`) && DROP_STATUS_RE.test(`discord.gg/${brand.vanityFallback.toUpperCase()}`) && !DROP_STATUS_RE.test(`.gg/${brand.vanityFallback}x`)")
    s = re.sub(r"isTakEmoji\(\{ id: '\d+', name: 'watershopCHECKMARK' \}\)", "isTakEmoji({ name: 'sklepCHECKMARK' })", s)
    s = re.sub(r"id: '\d+', name: 'watershopNIE'", "name: 'sklepNIE'", s)
    s = re.sub(r" && nv\.includes\('<:gg:\d+>'\) && nv\.includes\('Minestar_Logo'\)", '', s)
    s = rep(s, """ && ss.includes('"name":"gg"') && ss.includes('Minestar_Logo_V2_ac79ccf6d3') && /"label":"STRYCHAMC LIFESTEAL","value":"strychamc-lifesteal","emoji"/.test(ss) && ss.includes('"name":"pyk"') && ss.includes('"name":"DONUT"')""", " && ss.includes('STRYCHAMC LIFESTEAL')")
    s = s.replace("🌊 ・ Water Shop™", '🛒 ・ Mój Sklep').replace('Water Shop™', 'Mój Sklep').replace('WATER SHOP', 'SKLEP').replace('watershop', 'sklep').replace('WaterShop', 'sklep').replace('Watershop', 'Sklep')
    s = sub(s, r"const configFile = [^\n]+\nconst fileConfig = [^\n]+", 'const fileConfig = clientConfig;')
    open(p, 'w').write(plain_dashes(s))
    # Grafiki i emotki każdy klient ma własne.
    slots = re.search(r"const EMOJI_DEFAULTS = \{\n(.*?)\n\};", s, re.S)[1]
    named = re.findall(r"(\w+): (?:'([^']+)'|cfgText\('strzalka', '([^']+)'\)|null)", slots)
    folder_list(d, 'emotki', 'Wrzuć tu własne emotki. Nazwa pliku = nazwa z listy, np. BLIK.png albo ARROW.gif (max 256 KB).\nBez pliku bot używa zwykłego emoji. Po wgraniu zrestartuj bota.',
                [f'{k}: {a or b or "logo serwera, bez pliku brak emotki"}' for k, a, b in named])
    keys = re.search(r"const BANNER_KEYS = \[(.*?)\];", s, re.S)[1]
    folder_list(d, 'banery', BANNERS_INFO, re.findall(r"'([^']+)'", keys))


README_COMMON = '''
## Uruchomienie

1. Wejdź na https://discord.com/developers/applications → **New Application** → **Bot** → **Reset Token** i skopiuj token.
2. Na tej samej stronie włącz trzy przełączniki **Privileged Gateway Intents**.
3. W panelu hostingu otwórz `config.json` i wpisz `token` oraz `guildId` (ID Twojego serwera Discord).
4. Kliknij **Start**. W konsoli pojawi się link do zaproszenia bota.

Tokena nikomu nie wysyłaj.

## config.json

| Pole | Co robi |
|---|---|
| `token` | token bota |
| `guildId` | ID Twojego serwera, komendy pojawią się od razu |
| `nazwa` | nazwa widoczna w tytułach i stopkach |
| `emoji` | emoji w tytułach i stopce (zwykłe, np. 💎) |
| `kolor` | kolor paska paneli, np. `"#FAE027"` |
| `czcionka` | `"zwykla"` wyłącza ozdobne litery w nagłówkach |
'''
README_END = '''
## Emotki i banery

Paczka jest bez grafik. Wrzuć własne pliki do folderów `emotki/` i `banery/`, nazwy są w `LISTA-NAZW.txt` w każdym z nich. Po wgraniu kliknij Restart. Bez plików bot używa zwykłych emoji, a panele wysyłają się bez obrazka.

## Dane i aktualizacje

Baza bota jest w folderze `data/`. Aktualizacja podmienia `index.js`, a `config.json` i `data/` zostawia. Zmiany zrobione ręcznie w `index.js` przepadną przy aktualizacji, dlatego ustawiaj bota komendami i w `config.json`.
'''
READMES = {
    'exchange': '# Bot Exchange\n' + README_COMMON + "| `haslo` | zdanie pod nazwą |\n| `kolor2` | drugi kolor nicku bota (przejście kolorów) |\n" + '''
Bot potrzebuje roli z **Administratorem**, ustawionej nad rolami administracji. Bez tego anty-nuke nie zabierze nikomu rang.

## Pierwsze kroki na serwerze

1. `/setup role` - administracja, exchanger, zarząd, właściciel, klient, zweryfikowany, blacklista, urlop, zawieszony.
2. `/setup kategorie` - pomoc, zarząd, middleman, rekrutacja, odwołania, kategorie kwot (poniżej 50, od 50, 100, 200, 500), przejęte i zrealizowane.
3. `/setup kanaly` - legit checki, opinie, blacklista, boosty, zaproszenia, rozliczenia, urlopy, zmiany, upomnienia, daily, dzienne LC, propozycje, oszuści, wezwania.
4. `/setup logi` i `/setup statystyki` - kanały logów i liczniki w nazwach kanałów.
5. `/powitania ustaw` - powitania i pożegnania.
6. `/prowizje ustaw`, `/prowizje minimum`, `/prowizje-zmien` - Twoje prowizje. Startowe stawki są przykładowe.
7. `/rangi-kwoty dodaj` albo `/rangi-kwoty wklej` - rangi klientów za wymienioną kwotę.
8. `/panel` - wysyła wybrany panel: tickety, rekrutacja, panel klienta, legit check, regulamin, weryfikacja, kadra, rankingi, prowizje, kalkulator, opinie, zniżki, czy legit, sprawdź oszusta, backup.
9. `/setup pokaz` - podgląd całej konfiguracji.

Dodatkowo:

- `/ochrona anty-nuke`, `/ochrona anty-raid`, `/ochrona wiek-konta` - ochrona serwera, na start wyłączona. Ustawia ją właściciel, a zaufane osoby i boty dodaje przez `/ochrona zaufany`. Alarmy: `/setup logi typ:ochrona` i DM do właściciela.
- `/setup captcha` - krótka captcha przed przejęciem ticketu.
- `/setup nasluch` - bot sprawdza co minutę adresy LTC i SOL z „Moich danych” klienta i exchangera i pisze w tickecie o wpłacie i wypłacie. Na start włączony.
- `/oszusci dodaj`, `/oszusci sprawdz` i panel „Sprawdź oszusta” - lista oszustów. Karty trafiają na kanał z `/setup kanaly oszusci`.
- `/wezwij` - każdy może wezwać moderatora, raz na 5 minut. Kanał ustawia `/setup kanaly wezwania`.
- `/qr` (dla wszystkich) i przycisk „Kod QR” przy danych do płatności.
- `/nuke` - czyści cały kanał, ustawienia i panele bota zostają.
- `/setup backup` - link do Vaultcorda klienta. Bez niego panel Backup się nie wyśle.
- `/setup ping` - krótki ping nowej osoby po weryfikacji na wybranych kanałach.
- `/norma bypass` i `/ticket bypass` - bot sam tworzy rangi przy pierwszym użyciu.
- `/kwota-klienta import` - wklejenie topki klientów z poprzedniego bota.
- Regulamin jest przykładowy, przeczytaj go przed wysłaniem.
''' + README_END,
    'mcshop': '# Bot MC Shop\n' + README_COMMON + '''| `link` | końcówka Twojego stałego linku `.gg/…`, potrzebna do dropu za status |
| `strzalka` | znak przed wierszami (albo plik `emotki/ARROW.gif`) |
| `linkWeryfikacji` | link do strony weryfikacji; bez niego działa zwykły przycisk z rolą |
| `kolo`, `drop` | nagrody: `[{ "name": "10k", "chance": 5 }]`, szansa w procentach |
| `nagrodyZaZaproszenia` | `[{ "serwer": "Nazwa", "key": "nazwa", "list": [[5, "80k"]] }]` |
| `bonusy` | progi wydatków: `[{ "name": "250+", "min": 250, "bonus": 30 }]` |
| `ranga100zl` | ID roli nadawanej po wydaniu 100 zł |

**Zanim wyślesz panele koła, dropu i nagród, ustaw własne nagrody.** Domyślne to tylko przykład.

## Pierwsze kroki na serwerze

1. `/ustawienia` - kanały, role i kategorie.
2. Cenniki są przykładowe. Zmień je na swoje przed wysłaniem paneli.
3. `/panel` - wysyła wybrany panel (tickety, cenniki, regulamin, weryfikacja i inne).
4. Regulamin jest przykładowy, przeczytaj go przed wysłaniem.
''' + README_END,
}
VERSION = {k: json.load(open(os.path.join(OUT, f'{k}.json')))['wersja'] for k in ('exchange', 'mcshop')}
# Nic z tych rzeczy nie może trafić do klientów.
FORBIDDEN = re.compile(r'water ?shop|watɛr|SUPER_IDS|pln ?exchange|CompV2|tanieboty\.xyz|[—–]', re.I)
# ID użyte tylko w testach (zmyślone), nie wskazują na żaden prawdziwy serwer.
TEST_IDS = re.compile(r'1000000000000000\d{3}|123456789012345678|1478121224277197005|10000000000000050[12]')

CONFIG_EXAMPLE = {
    'exchange': {'token': 'TUTAJ_WKLEJ_TOKEN', 'guildId': '', 'nazwa': 'Exchange', 'emoji': '💱', 'haslo': '', 'kolor': '#FAE027', 'kolor2': '#F0A920', 'czcionka': 'ozdobna',
                 'rangiKwoty': []},
    'mcshop': {'token': 'TUTAJ_WKLEJ_TOKEN', 'guildId': '', 'nazwa': 'Mój Sklep', 'emoji': '🛒', 'kolor': '#2FA8FF', 'czcionka': 'ozdobna', 'link': '', 'strzalka': '➜',
               'linkWeryfikacji': '', 'ranga100zl': '', 'pelnyDostep': [], 'kolo': [], 'drop': [], 'nagrodyZaZaproszenia': [], 'bonusy': []},
}

for name, folder, fn in [('exchange', 'plnexchange', exchange), ('mcshop', 'watershop-bot', mcshop)]:
    with tempfile.TemporaryDirectory() as tmp:
        d = os.path.join(tmp, name)
        shutil.copytree(os.path.join(SRC, folder), d, ignore=shutil.ignore_patterns('node_modules', 'data', 'config.json', '.env', 'package-lock.json', '.git', '.claude'))
        fn(d)
        pkg = json.load(open(os.path.join(d, 'package.json')))
        pkg.update(name=f'bot-{name}', version=VERSION[name], description=f'Bot {name}', private=True)
        pkg.pop('license', None)
        if 'discord-html-transcripts' in pkg['dependencies']:
            pkg['dependencies']['discord-html-transcripts'] = '3.2.0'  # 3.3.0 jest zepsute
        if name == 'exchange':
            pkg['dependencies']['qrcode-generator'] = '2.0.4'  # kody QR, bez zależności
        pkg['overrides'] = {'undici': '^6.29.2', 'ws': '^8.23.4'}
        json.dump(pkg, open(os.path.join(d, 'package.json'), 'w'), indent=2, ensure_ascii=False)
        open(os.path.join(d, 'README.md'), 'w').write(READMES[name])
        json.dump(CONFIG_EXAMPLE[name], open(os.path.join(d, 'config.example.json'), 'w'), indent=2, ensure_ascii=False)
        subprocess.run(['npm', 'install', '--omit=dev', '--no-fund'], cwd=d, check=True)
        subprocess.run(['npm', 'audit', '--omit=dev'], cwd=d)
        subprocess.run(['node', 'index.js', '--check'], cwd=d, check=True)
        start = subprocess.run(['node', 'index.js'], cwd=d, capture_output=True, text=True)
        if start.returncode != 1 or 'token' not in (start.stdout + start.stderr).lower():
            sys.exit(f'{name}: start bez tokena: {start.stdout}{start.stderr}')
        files = []
        for root, dirs, names in os.walk(d):
            dirs[:] = sorted(x for x in dirs if x not in ('node_modules', 'data'))
            files += [os.path.join(root, n) for n in sorted(names)]
        for f in files:
            if FORBIDDEN.search(os.path.basename(f)):
                sys.exit(f'Zakazana nazwa pliku: {f}')
            if f.endswith(('.js', '.json', '.md', '.txt')) and not f.endswith('package-lock.json'):
                text = open(f).read()
                bad = FORBIDDEN.search(text)
                ids = {x for x in re.findall(r'(?<!\d)\d{17,20}(?![\dn])', text) if not TEST_IDS.fullmatch(x)}
                if bad or ids:
                    sys.exit(f'{os.path.basename(f)}: zostało {bad and bad[0]} {ids}')
        target = os.path.join(OUT, f'{name}.zip')
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
            for f in files:
                info = zipfile.ZipInfo(os.path.relpath(f, d), DATE)
                info.compress_type, info.external_attr = zipfile.ZIP_DEFLATED, 0o644 << 16
                z.writestr(info, open(f, 'rb').read())
        print(f'✅ {target}: {len(files)} plików, {os.path.getsize(target) // 1024} KB')
