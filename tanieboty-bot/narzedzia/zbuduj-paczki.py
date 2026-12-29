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
    open(p, 'w').write(exchange_setup_only(exchange_more(plain_dashes(s))))
    shutil.rmtree(os.path.join(d, 'banery'), ignore_errors=True)
    names = [f'{k}: {v[1]}' for k, v in EXCHANGE_EMOJI.items()]
    folder_list(d, 'emotki', 'Wrzuć tu własne emotki. Nazwa pliku = nazwa z listy, np. exchange.png albo arrow.gif (max 256 KB).\nBez pliku bot używa zwykłego emoji. Po wgraniu zrestartuj bota.',
                names + [''] + [f'{k.lower()}: metoda płatności / waluta' for k in EXCHANGE_METHODS if k not in EXCHANGE_EMOJI])
    keys = re.search(r"const BANNER_KEYS = \[(.*?)\];", s, re.S)[1]
    folder_list(d, 'banery', BANNERS_INFO, re.findall(r"'([^']+)'", keys))


def exchange_extras(s):
    """Funkcje ponad oryginał: ochrona, QR, nasłuch wypłat, lista oszustów, wezwania, captcha (narzedzia/exchange-dodatki.js)."""
    s = rep(s, "import { createHash } from 'node:crypto';\n", "import { createHash } from 'node:crypto';\nimport { deflateSync } from 'node:zlib';\nimport qrcode from 'qrcode-generator';\n")
    s = rep(s, '// ═══ INTERAKCJE (przyciski, menu, modale) ═', snippet('exchange-dodatki.js') + snippet('exchange-funkcje.js') + '// ═══ INTERAKCJE (przyciski, menu, modale) ═')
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
    # Kto widzi nowe komendy: /wezwij-moderatora i /qr wszyscy, komendy ticketów i /oszusci exchangerzy i administracja (klienci mają panel).
    s = rep(s, "const PUBLIC_COMMANDS = new Set(['termchat']);", "const PUBLIC_COMMANDS = new Set(['termchat', 'wezwij-moderatora', 'qr']);")
    s = rep(s, "'odprzejmij', 'kyc']);", "'odprzejmij', 'kyc', 'oszusci', 'przejmij', 'wezwij', 'dodaj-osobe', 'usun-osobe']);")
    # Panele, logi, ustawienia.
    s = rep(s, "  znizka: { name: 'Wylosuj zniżkę', view: (g) => znizkaPanelView(g) },\n", "  znizka: { name: 'Wylosuj zniżkę', view: (g) => znizkaPanelView(g) },\n  oszusci: { name: 'Sprawdź oszusta', view: (g) => oszusciPanelView(g) },\n")
    s = rep(s, "  ['fixy', 'Fixy'],", "  ['ochrona', 'Logi ochrony i moderacji'], ['fixy', 'Fixy'],")
    s = rep(s, "security: ['logisecurity']", "security: ['logisecurity'], ochrona: ['logiochron', 'logimoderac']")
    # „logi security” zostają wyciszone jak w oryginale - trafiają na kanał „ochrona”, dopiero gdy ktoś go ustawi.
    s = rep(s, "  if (MUTED_LOGS.has(kind)) return false;\n", "  if (kind === 'security') kind = 'ochrona';\n  if (MUTED_LOGS.has(kind)) return false;\n")
    s = rep(s, "      .addChannelOption((o) => o.setName('upomnienia')", "      .addChannelOption((o) => o.setName('oszusci').setDescription('Karty z listy oszustów').addChannelTypes(ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('wezwania').setDescription('Wezwania moderatora (/wezwij-moderatora)').addChannelTypes(ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('upomnienia')")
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
    s = rep(s, "if (process.argv.includes('--check')) { selfTest(); process.exit(0); }", "if (process.argv.includes('--check')) { selfTest(); await extraTest(); await moreTest(); process.exit(0); }")
    s = rep(s, "function selfTest() {\n", snippet('exchange-dodatki.test.js') + snippet('exchange-funkcje.test.js') + "\nfunction selfTest() {\n")
    return s


def exchange_more(s):
    """Tickety, kadra, rozliczenia i panele dodatkowe (narzedzia/exchange-funkcje.js)."""
    s = rep(s, "import { createHash } from 'node:crypto';", "import { createHash, randomBytes } from 'node:crypto';")
    m = re.search(r"import \{([^}]*)\} from 'discord\.js';", s)
    have = set(re.findall(r'\w+', m[1]))
    need = [n for n in ('ChannelSelectMenuBuilder', 'OverwriteType', 'UserSelectMenuBuilder') if n not in have]
    s = s[:m.start()] + 'import {' + m[1].rstrip().rstrip(',') + ',\n  ' + ', '.join(need) + ",\n} from 'discord.js';" + s[m.end():]
    for fn in ('handleComponent', 'handleModal'):
        head = f"async function {fn}(i) {{\n  const [ns, action, ...rest] = i.customId.split(':');\n  const g = guild(i.guildId);\n"
        s = rep(s, head, head + "  if (ns === 'dod') return moreAction(i, g, action, rest);\n")

    # Zgłoszenie oszusta, middleman i rekrutacja w ogólnym panelu (pojawiają się po ustawieniu kategorii).
    s = rep(s, "  // „Zgłoś oszusta\" wyłączone - typ zostaje tylko dla starych, jeszcze otwartych ticketów.\n", '')
    s = rep(s, "    if (action === 'openoszust') return replyFail(i, 'Zgłaszanie oszustów zostało wyłączone - opisz sprawę w tickecie **pomocy.**');\n", "    if (action === 'openoszust') return openTicketModal(i, g, 'oszust');\n    if (action === 'openwymiana') return openTicketModal(i, g, 'wymiana');\n")
    s = rep(s, "    if (type === 'oszust') return replyFail(i, 'Zgłaszanie oszustów zostało wyłączone - opisz sprawę w tickecie **pomocy.**');\n", '')
    s = rep(s, "    } else if (type === 'rekrutacja') {\n      Object.assign(f, {", "    } else if (type === 'oszust') {\n      Object.assign(f, { scammer: tidyText(txt('scammer')), details: txt('details'), proofs: txt('proofs') || null });\n    } else if (type === 'rekrutacja') {\n      Object.assign(f, {")
    s = rep(s, "middleman: middlemanModal, rekrutacja: recruitModal }[type];", "middleman: middlemanModal, rekrutacja: recruitModal, oszust: scamReportModal }[type];")
    s = rep(s, "|| (type === 'zarzad' ? g.settings.helpCategoryId : null)", "|| (type === 'zarzad' || type === 'oszust' ? g.settings.helpCategoryId : null)")
    s = rep(s, "          { label: 'Chciałbym skontaktować się z zarządem.', value: 'zarzad', emoji: emojis.diamond },\n        ]),", "          { label: 'Chciałbym skontaktować się z zarządem.', value: 'zarzad', emoji: emojis.diamond },\n          ...(g?.settings?.middlemanCategoryId ? [{ label: 'Potrzebuję middlemana.', value: 'middleman', emoji: emojis.partnership }] : []),\n          ...(g?.settings?.recruitCategoryId ? [{ label: 'Chcę dołączyć do zespołu.', value: 'rekrutacja', emoji: emojis.pencil }] : []),\n          ...(g?.settings?.scamCategoryId ? [{ label: 'Chciałbym zgłosić oszusta.', value: 'oszust', emoji: emojis.alert }] : []),\n        ]),")
    s = rep(s, "    ticketHasPriority(ticket) ? new ButtonBuilder().setCustomId('ticket:priority')", "    ticket.type === 'odwolanie' && ticket.form?.scamList ? new ButtonBuilder().setCustomId(`dod:o:zdejmij:${ticket.userId}`).setLabel('ZDEJMIJ Z LISTY').setEmoji(emojis.like).setStyle(ButtonStyle.Success) : null,\n    ticket.type === 'oszust' ? new ButtonBuilder().setCustomId('dod:o:dodaj').setLabel('Dodaj do listy').setEmoji(emojis.banHammer).setStyle(ButtonStyle.Danger) : null,\n    ticketHasPriority(ticket) ? new ButtonBuilder().setCustomId('ticket:priority')")
    s = rep(s, "      .addChannelOption((o) => o.setName('odwolania').setDescription('Odwołania od blacklisty i warnów').addChannelTypes(ChannelType.GuildCategory)))", "      .addChannelOption((o) => o.setName('odwolania').setDescription('Odwołania od blacklisty i warnów').addChannelTypes(ChannelType.GuildCategory))\n      .addChannelOption((o) => o.setName('oszusci').setDescription('Zgłoszenia oszustów (bez niej: kategoria pomocy)').addChannelTypes(ChannelType.GuildCategory)))")
    s = rep(s, "zrealizowane: 'realizedCategoryId', odwolania: 'appealCategoryId',", "zrealizowane: 'realizedCategoryId', odwolania: 'appealCategoryId', oszusci: 'scamCategoryId',")
    s = rep(s, "    if (sub === 'statystyki') updateStatChannels(i.guild).catch(() => {});\n", "    if (sub === 'statystyki') updateStatChannels(i.guild).catch(() => {});\n    if (sub === 'kategorie') await refreshPanel(i.guild, 'tickety');\n")

    # Przejęcie: wspólny kod przycisku i /przejmij.
    a = s.index("    if (action === 'claim') {")
    b = s.index("    if (action === 'unclaim') {", a)
    claim = s[a:b]
    body = claim[claim.index('\n') + 1:claim.rindex('    }\n')]
    body = re.sub(r'^    ', '', body, flags=re.M)
    body = rep(body, "  if (ticket.claimedBy) return replyFail(i, `Ticket przejął już <@${ticket.claimedBy}>.`);\n", "  if (ticket.claimedBy) return replyFail(i, `Ticket przejął już <@${ticket.claimedBy}>.`);\n  if (ticket.releaseAt > Date.now() && !(await isOwnerMember(i.guild, g, i.user.id))) return replyFail(i, `Pierwszeństwo mają właściciele - ticket przejmiesz ${ts(ticket.releaseAt, 'R')}.`);\n")
    body = rep(body, "ownerMode: false });\n", "ownerMode: false });\n    delete x.tickets[i.channel.id].releaseAt;\n")
    s = s[:a] + "    if (action === 'claim') return claimTicket(i, g, ticket, rest);\n" + s[b:]
    s = rep(s, "async function applyClaim(", "/** Przejęcie ticketu: przycisk na karcie albo /przejmij. */\nasync function claimTicket(i, g, ticket, rest) {\n" + body + "}\nasync function applyClaim(")
    s = rep(s, "  const clientU = await client.users.fetch(tk.userId).catch(() => null);\n  await clientU?.send(v2(claimDmView(", "  await askForCode(channel, gg, tk);\n  const clientU = await client.users.fetch(tk.userId).catch(() => null);\n  await clientU?.send(v2(claimDmView(")
    s = rep(s, "      if (!done) return i.update({ components: [fail('Nie udało się zmienić uprawnień - bot potrzebuje „Zarządzanie kanałami”.')], flags: V2 });\n", "      if (!done) return i.update({ components: [fail('Nie udało się zmienić uprawnień - bot potrzebuje „Zarządzanie kanałami”.')], flags: V2 });\n      updateGuild(i.guildId, (x) => noteAdded(x.tickets[i.channel.id], uid, add));\n")

    # Nowa wymiana: pierwszeństwo właścicieli, limity i powiadomienia.
    s = rep(s, "  if (g.settings.exchangerRoleId && (type === 'wymiana' || type === 'middleman') && !ownerId) overwrites.push(", "  const first = ownerId ? 0 : ownerFirstFor(i.guild, g, type, i.user.id);\n  if (first) overwrites.push({ id: ownerRoleId(i.guild, g), allow: TICKET_VIEW });\n  const hidden = ownerId || first ? [] : tooLowFor(i.guild, g, { type, form, userId: i.user.id });\n  for (const id of hidden) overwrites.push({ id, type: OverwriteType.Member, deny: [P.ViewChannel] });\n  if (g.settings.exchangerRoleId && (type === 'wymiana' || type === 'middleman') && !ownerId && !first) overwrites.push(")
    s = rep(s, "form, status: 'open', claimedBy: null, priority };\n", "form, status: 'open', claimedBy: null, priority, ...(hidden.length ? { hidden } : {}), ...(first ? { releaseAt: Date.now() + first * 1000 } : {}) };\n")
    s = rep(s, "  return i.editReply({ components: [ok(`Ticket utworzony: <#${channel.id}>`)], flags: V2 });\n", "  if (type === 'wymiana' && !ownerId && flag(g, 'safeCodes') && CODE_KINDS[form.from]) await channel.send(v2(codeWaitView(g, form.from))).catch(() => {});\n  if (first) setTimeout(() => releaseTicket(i.guild, channel.id).catch((e) => console.error('Pierwszeństwo właścicieli:', e.message)), first * 1000);\n  else if (!ownerId) notifyExchangers(i.guild, ticket).catch((e) => console.error('Powiadomienia:', e.message));\n  return i.editReply({ components: [ok(`Ticket utworzony: <#${channel.id}>`)], flags: V2 });\n")
    s = rep(s, "        .addChoices({ name: 'Włącz', value: 'on' }, { name: 'Wyłącz', value: 'off' }))),\n  async (i) => {\n    const g = guild(i.guildId);\n    if (!(await canCloseAll(i, g))) return replyFail(i, 'Tylko właściciele.');\n", """        .addChoices({ name: 'Włącz', value: 'on' }, { name: 'Wyłącz', value: 'off' })))
    .addSubcommand((s) => s.setName('pierwszenstwo').setDescription('Nową wymianę najpierw widzą tylko właściciele, potem bot pinguje exchangerów')
      .addIntegerOption((o) => o.setName('seconds').setDescription('Ile sekund (np. 15, 0 = wyłącz)').setRequired(true).setMinValue(0).setMaxValue(300))),
  async (i) => {
    const g = guild(i.guildId);
    if (!(await canCloseAll(i, g))) return replyFail(i, 'Tylko właściciele.');
    if (i.options.getSubcommand() === 'pierwszenstwo') {
      const seconds = i.options.getInteger('seconds');
      if (seconds && !ownerRoleId(i.guild, g)) return replyFail(i, 'Najpierw ustaw rangę właściciela: `/setup role wlasciciel:@rola`.');
      updateGuild(i.guildId, (x) => { x.settings.ownerFirst = seconds; });
      return replyOk(i, seconds ? `Nową wymianę przez **${seconds} s** widzą tylko właściciele, a potem bot dodaje i pinguje exchangerów.` : 'Pierwszeństwo właścicieli **wyłączone** - nową wymianę od razu widzą wszyscy exchangerzy.');
    }
""")

    # Kody i adresy krypto na czacie ticketu.
    s = rep(s, "  if (await onBlacklistMessage(msg)) return;\n", "  if (await onBlacklistMessage(msg)) return;\n\n  // Ticket: kod wklejony za wcześnie znika, a adres krypto dostaje kod QR.\n  const tk = g.tickets[msg.channel.id];\n  if (tk && (await guardCode(msg, g, tk))) return;\n  if (tk) await autoQr(msg, g, tk);\n")

    # Nicki: [LIMIT …], [NO LIMIT], [URLOP], [ZAWIESZONY].
    s = rep(s, "member.setNickname(nickWithLimit(member, null), 'Zawieszenie - limit zabrany')", "member.setNickname(nickFor(guild(dg.id), member, null, 'ZAWIESZONY'), 'Zawieszenie - limit zabrany')")
    s = rep(s, "    if (state.limit != null) await member.setNickname(nickWithLimit(member, state.limit), 'Odwieszenie - limit przywrócony').catch(() => {});\n", "    await setNick(member, nickFor(g, member, state.limit ?? null, onVacation(g, userId) ? 'URLOP' : null), 'Odwieszenie - limit przywrócony');\n")
    s = rep(s, "member.setNickname(nickWithLimit(member, null), 'Lota - limit zabrany')", "member.setNickname(nickFor(guild(i.guildId), member, null), 'Lota - limit zabrany')")
    s = rep(s, "toMember.setNickname(nickWithLimit(toMember, ex.limit), 'Przeniesienie", "toMember.setNickname(nickFor(gg, toMember, ex.limit, onVacation(gg, toUser.id) ? 'URLOP' : null), 'Przeniesienie")
    s = rep(s, "  if (fromMember && LIMIT_IN_NICK.test(fromMember.displayName ?? '')) await fromMember.setNickname(nickWithLimit(fromMember, null), 'Przeniesienie exchangera - limit zabrany').catch(() => {});", "  if (fromMember) await setNick(fromMember, nickFor(gg, fromMember, null), 'Przeniesienie exchangera - limit zabrany');")
    s = rep(s, "    const nick = nickWithLimit(member, newLimit);\n", "    const nick = nickFor(gg, member, newLimit, onVacation(gg, member.id) ? 'URLOP' : null);\n")
    s = rep(s, "vacation: { from, to }, lastVacationStart: from });\n  });\n", "vacation: { from, to }, lastVacationStart: from });\n  });\n  await vacationNick(i.guild, i.member, true);\n")
    s = rep(s, "  const left = vacationBudget(gg, userId, now).left;\n", "  await vacationNick(discordGuild, member, false);\n  const left = vacationBudget(gg, userId, now).left;\n")
    s = rep(s, "ticketBypassRoleId: 'Bypass ticketów' };", "ticketBypassRoleId: 'Bypass ticketów', captchaBypassRoleId: 'Bypass captchy' };")

    # Prowizje: minimum dla jednej metody, zmiana wielu stawek naraz, ustawienia.
    s = rep(s, "      .addNumberOption((o) => o.setName('amount').setDescription('Kwota').setRequired(true).setMinValue(0))),\n  async (i) => {\n    const sub = i.options.getSubcommand();", """      .addNumberOption((o) => o.setName('amount').setDescription('Kwota').setRequired(true).setMinValue(0))
      .addStringOption((o) => o.setName('method').setDescription('Tylko dla tej metody (puste = domyślna dla wszystkich)').addChoices(...methodChoices())))
    .addSubcommand((s) => s.setName('masowo').setDescription('Zmień wiele prowizji naraz, np. wszystkie z BLIK na 8%')
      .addNumberOption((o) => o.setName('percent').setDescription('Ustaw wszystkie na tyle %').setMinValue(0).setMaxValue(50))
      .addNumberOption((o) => o.setName('change').setDescription('Albo zmień o tyle, np. 1 albo -0.5').setMinValue(-50).setMaxValue(50))
      .addStringOption((o) => o.setName('from').setDescription('Tylko z tej metody').addChoices(...methodChoices()))
      .addStringOption((o) => o.setName('to').setDescription('Tylko na tę metodę').addChoices(...methodChoices())))
    .addSubcommand((s) => s.setName('ustawienia').setDescription('Wszystkie prowizje i minimalne kwoty w jednym panelu')),
  async (i) => {
    const sub = i.options.getSubcommand();""")
    s = rep(s, "    if (!isAdmin(i.member)) return replyFail(i, 'Tylko administratorzy.');\n    if (sub === 'ustaw') {\n", """    if (!isAdmin(i.member)) return replyFail(i, 'Tylko administratorzy.');
    if (sub === 'ustawienia') return replyV2(i, feeSettingsView(g));
    if (sub === 'masowo') {
      const [set, change] = [i.options.getNumber('percent'), i.options.getNumber('change')];
      if ((set == null) === (change == null)) return replyFail(i, 'Podaj **percent** (nowa stawka) albo **change** (o ile zmienić).');
      const [from, to] = ['from', 'to'].map((o) => i.options.getString(o)).map((m) => (m ? rateKey(m) : null));
      return applyBulkRates(i, { from, to, set, change: change ?? 0 });
    }
    if (sub === 'ustaw') {
""")
    s = rep(s, "      const gg = updateGuild(i.guildId, (x) => { x.settings.minFee = k; });\n", "      const only = i.options.getString('method');\n      const gg = updateGuild(i.guildId, (x) => { if (only) (x.settings.minFees ??= {})[rateKey(only)] = k; else x.settings.minFee = k; });\n      if (only) { await refreshPanel(i.guild, 'prowizje'); return replyV2(i, feeSettingsView(gg, `**Minimalna prowizja** dla **${methodName(rateKey(only))}:** ${code(`${money(k)} PLN`)}`)); }\n")

    # Rozliczenia: własny procent osoby, minimalna kwota, sprawdzanie TXID w sieci.
    s = rep(s, "const toSettle = (g, ex) => Math.round((ex?.unsettled ?? 0) * serverShare(g)) / 100;", "const toSettle = (g, ex) => Math.round((ex?.unsettled ?? 0) * shareOf(g, ex)) / 100;")
    s = rep(s, "  const share = owner ? 0 : serverShare(g); // włodarz nie oddaje prowizji", "  const share = owner ? 0 : shareOf(g, g.exchangers?.[entry.exchangerId]); // włodarz nie oddaje prowizji")
    s = rep(s, "        [`Do oddania (${pct(serverShare(g))})`, code(`${money(toSettle(g, ex))} PLN`)],\n", "        [`Do oddania (${pct(shareOf(g, ex))})`, code(`${money(toSettle(g, ex))} PLN`)],\n        ['Limit', code(limitText(ex.limit ?? null))], ['Ticketów naraz', code(slotsText(maxClaimedOf(g, user.id)))],\n        normaOf(g) ? ['Norma', `${code(`${money(ex.unsettled ?? 0)} PLN`)} z ${code(`${money(normaOf(g))} PLN`)}`] : null, ['Urlop w tym miesiącu', `${code(dniTxt(vacationBudget(g, user.id).left))} do wykorzystania`],\n")
    s = rep(s, "      new ButtonBuilder().setCustomId('exch:dane').setLabel('Moje dane').setEmoji(emojis.wallet).setStyle(ButtonStyle.Secondary),\n", "      new ButtonBuilder().setCustomId('exch:dane').setLabel('Moje dane').setEmoji(emojis.wallet).setStyle(ButtonStyle.Secondary),\n      new ButtonBuilder().setCustomId('dod:n:pokaz').setLabel('Powiadomienia').setEmoji(emojis.bell).setStyle(ButtonStyle.Secondary),\n", 2)
    s = rep(s, "e.status !== 'wyrzucony' && toSettle(g, e) > 0)", "e.status !== 'wyrzucony' && settleReady(g, e))")
    s = rep(s, "commission: e.unsettled ?? 0, share, address", "commission: e.unsettled ?? 0, share: shareOf(g, e), address")
    s = rep(s, "    updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { status: 'sent', txid, sentAt: Date.now() }));\n", "    await i.deferReply({ flags: V2_EPHEMERAL });\n    const check = await verifyPayment(g, r, txid);\n    const late = guild(guildId).rozliczenia ?? {}; // w czasie sprawdzania mogło się coś zmienić\n    if (late[id]?.status === 'paid') return editV2(i, ok('Twoje rozliczenie jest już **zaakceptowane.**'));\n    if (check.stop || !late[id] || Object.values(late).some((o) => o.id !== id && o.txid === txid)) return editV2(i, fail(check.stop ?? 'Ten **TXID** był już użyty w innym rozliczeniu.'));\n    updateGuild(guildId, (x) => Object.assign(x.rozliczenia[id], { status: 'sent', txid, sentAt: Date.now(), check: { ok: Boolean(check.ok), note: check.note, at: Date.now() } }));\n")
    s = rep(s, "    return replyOk(i, `Zgłoszone! TXID ${code(`${txid.slice(0, 16)}…`)} - czeka na **akceptację włodarzy.**${logged ? '' : ' (Brak kanału logów rozliczeń - daj znać administracji.)'}`);", "    return editV2(i, ok(`Zgłoszone! TXID ${code(`${txid.slice(0, 16)}…`)} - czeka na **akceptację włodarzy.**${logged ? '' : ' (Brak kanału logów rozliczeń - daj znać administracji.)'}`));")
    s = rep(s, "      ['TXID', code(r.txid)],\n      ['Zgłoszono', ts(r.sentAt, 'f')],\n", "      ['TXID', code(r.txid)],\n      r.check ? ['Sieć LTC', `${r.check.ok ? emojis.like : emojis.alert} ${r.check.note}`] : null,\n      ['Zgłoszono', ts(r.sentAt, 'f')],\n")
    s = rep(s, "setCustomId(`rozl:accept:${r.guildId}:${r.id}`).setLabel('Akceptuj').setEmoji(emojis.like).setStyle(ButtonStyle.Success)],", "setCustomId(`rozl:accept:${r.guildId}:${r.id}`).setLabel('Akceptuj').setEmoji(emojis.like).setStyle(ButtonStyle.Success),\n      new ButtonBuilder().setCustomId(`dod:r:sprawdz:${r.id}`).setLabel('Sprawdź w sieci').setEmoji(emojis.search).setStyle(ButtonStyle.Secondary)],")

    # Klienci: klucz do przeniesienia rangi i priorytet od kwoty.
    s = rep(s, "const hasPriority = (g, userId) => (g.priorytety?.[userId]?.until ?? 0) > Date.now();", "const hasPriority = (g, userId) => (g.priorytety?.[userId]?.until ?? 0) > Date.now() || isVip(g, userId);")
    s = rep(s, "          selects: [new UserSelectMenuBuilder().setCustomId('klient:transfer:pick').setPlaceholder('Wybierz osobę z serwera.')],\n", "          selects: [new UserSelectMenuBuilder().setCustomId('klient:transfer:pick').setPlaceholder('Wybierz osobę z serwera.')],\n          buttons: [btn('dod:k:nowy', 'WYGENERUJ KLUCZ', emojis.lockClosed), btn('dod:k:mam', 'MAM KLUCZ', emojis.lockOpen)],\n")
    s = rep(s, "    .addSubcommand((s) => s.setName('captcha').setDescription('Captcha przy przejmowaniu ticketów')\n      .addBooleanOption((o) => o.setName('wlaczona')", "    .addSubcommand((s) => s.setName('vip').setDescription('Najlepsi klienci dostają priorytet w ticketach sami')\n      .addNumberOption((o) => o.setName('kwota').setDescription('Od jakiej sumy wymian w PLN (0 = wyłącz)').setRequired(true).setMinValue(0)))\n    .addSubcommand((s) => s.setName('captcha').setDescription('Captcha przy przejmowaniu ticketów')\n      .addBooleanOption((o) => o.setName('wlaczona')")
    s = rep(s, "      if (sub === 'captcha') gg.settings.claimCaptcha", "      if (sub === 'vip') gg.settings.vipAmount = i.options.getNumber('kwota');\n      if (sub === 'captcha') gg.settings.claimCaptcha")

    # Kanały z liczbami: kwota wymian, opinie, legit checki.
    s = rep(s, "      .addChannelOption((o) => o.setName('wymiany').setDescription('Kanał z liczbą wymian').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildText)))", "      .addChannelOption((o) => o.setName('wymiany').setDescription('Kanał z liczbą wymian').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('kwota').setDescription('Kanał z sumą wymian w PLN').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('opinie').setDescription('Kanał z liczbą opinii').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildText))\n      .addChannelOption((o) => o.setName('legitchecki').setDescription('Kanał z liczbą legit checków').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildText)))")
    s = rep(s, "['wymiany', 'exchanges']]) {", "['wymiany', 'exchanges'], ['kwota', 'amount'], ['opinie', 'reviews'], ['legitchecki', 'legits']]) {")
    s = rep(s, "    exchanges: g.counters.lc,\n  };", "    exchanges: g.counters.lc,\n    amount: Math.floor(totalVolume(g)), reviews: allOpinions(g).length, legits: g.counters.lc,\n  };")
    s = rep(s, "['Wymiany', chRef(s.statChannels?.exchanges)]]),", "['Wymiany', chRef(s.statChannels?.exchanges)],\n      ['Kwota wymian', chRef(s.statChannels?.amount)], ['Opinie', chRef(s.statChannels?.reviews)], ['Legit checki', chRef(s.statChannels?.legits)]]),")

    # /autolc w zrealizowanym tickecie dotyczy tylko jego; wszystkie naraz: /autolc-all.
    s = rep(s, "    const list = autoLcPending(g);\n", "    const here = i.commandName === 'autolc' ? ticketHere(i, g) : null;\n    const one = here?.vouchTemplate && !here.lcCountedAt ? here : null;\n    const list = one ? [one] : autoLcPending(g);\n")
    s = rep(s, "        line(emojis.timer, `**Tickety zrealizowane** ponad ${code('30 min')} temu, bez LC od klienta - zamknięte.`),", "        one ? line(emojis.folder, 'Ten ticket został **zamknięty.**') : line(emojis.timer, `**Tickety zrealizowane** ponad ${code('30 min')} temu, bez LC od klienta - zamknięte.`),")

    # Panele i odświeżanie.
    s = rep(s, "  exchanger: { name: 'Panel exchangera', view: (g) => panelExchangeraView(g) },\n};", """  exchanger: { name: 'Panel exchangera', view: (g) => panelExchangeraView(g) },
  zglos: { name: 'Zgłoś oszusta', view: (g) => reportPanelView(g) },
  admin: { name: 'Panel Admina', view: (g) => adminPanelView(g) },
  rozliczenia: { name: 'Rozliczenia', view: (g) => settlePanelView(g) },
  statystyki: { name: 'Statystyki na żywo', view: (g) => liveStatsView(g) },
  wymiany: { name: 'Wymiana', view: (g) => exchangePanelView(g) },
  dane: { name: 'Dodaj dane', view: (g) => dataPanelView(g) },
  propozycje: { name: 'Propozycje', view: (g) => suggestPanelView(g) },
  zaproszenia: { name: 'Zaproszenia', view: (g) => invitesPanelView(g) },
  powitania: { name: 'Witaj', view: (g) => textPanelView(g, 'powitania') },
  informacja: { name: 'Informacja', view: (g) => textPanelView(g, 'informacja') },
  regulaminex: { name: 'Regulamin exchangerów', view: (g) => textPanelView(g, 'regulaminex') },
};""")
    s = rep(s, "setName('type').setDescription('Typ panelu').setRequired(true)\n      .addChoices(...Object.entries(PANEL_TYPES).map(", "setName('type').setDescription('Typ panelu (wszystkie: /wyslij-panel)').setRequired(true)\n      .addChoices(...Object.entries(PANEL_TYPES).slice(0, 25).map(")
    s = rep(s, "  startDailyLcTimer(c);\n  refreshAllPanels", "  setInterval(() => tickTickets(c).catch((e) => console.error('Tickety:', e.message)), 30_000);\n  setInterval(() => tickLiveStats(c).catch((e) => console.error('Statystyki na żywo:', e.message)), 30_000);\n  startDailyLcTimer(c);\n  refreshAllPanels")

    s = rep(s, "roles.create({ name, color, hoist: true, reason: name })", "roles.create({ name, colors: { primaryColor: color }, hoist: true, reason: name })")

    # Testy oryginału: nowe przyciski i /blacklista.
    s = rep(s, "assert(['pomoc', 'oszust'].every((t) => btnIds(t).join() === 'ticket:close,ticket:priority,ticket:settings'), 'pomoc/oszust: bez Przejmij (Zamknij + Priorytet + Ustawienia)');", "assert(btnIds('pomoc').join() === 'ticket:close,ticket:priority,ticket:settings' && btnIds('oszust').join() === 'ticket:close,dod:o:dodaj,ticket:priority,ticket:settings', 'pomoc/oszust: bez Przejmij (Zamknij + Priorytet + Ustawienia)');")
    s = rep(s, "assert(['rozliczenie', 'blacklista', 'react',", "assert(['rozliczenie', 'react',")
    return s


def exchange_setup_only(s):
    """Bot niczego nie ustawia sam: kanały, role i kategorie tylko z /setup, bez szukania po nazwie i tworzenia rang."""
    by_name = r"byId \?\? (?:dg|discordGuild)\.channels\.cache\?\.find\?\.\([^\n]*\?\? null;"
    # Kanały.
    for fn in ('dailyLcChannel', 'dailyChannel', 'dailyExtendedChannel', 'rozliczeniaChannel'):
        a = s.index(f'async function {fn}(')
        b = s.index('\n}\n', a)
        s = s[:a] + sub(s[a:b], by_name, 'byId;') + s[b:]
    s = rep(s, '/** Kanał dziennych LC: z ustawień albo po nazwie („dzienne"). */', '/** Kanał dziennych LC z /setup kanaly dzienne. */')
    s = rep(s, '/** Kanał daily: z ustawień albo po nazwie („daily", bez „logi"). */', '/** Kanał daily z /setup kanaly daily. */')
    s = rep(s, '/** Kanał rozliczeń (lista kto zapłacił): z /setup kanaly rozliczenia, albo po nazwie („rozliczenia", bez „logi"). */', '/** Kanał rozliczeń (lista kto zapłacił) z /setup kanaly rozliczenia. */')
    s = rep(s, '/** Kanał „zmiany": z ustawień → po nazwie (bez „logi") → logi edycji rangi. */', '/** Kanał „zmiany" z /setup kanaly zmiany, a bez niego logi edycji rangi. */')
    s = sub(s, r"  const found = dg\.channels\.cache\?\.find\?\.\([^\n]*includes\('zmiany'\)[^\n]*\n  return found \?\? \(await logChannelFor\(dg, 'edycjiRangi'\)\);", "  return logChannelFor(dg, 'edycjiRangi');")
    s = rep(s, '/** Kanał urlopów dla wszystkich exchangerów: z ustawień albo po nazwie („urlopy", bez „logi"). */', '/** Kanał urlopów dla wszystkich exchangerów z /setup kanaly urlopy. */')
    s = sub(s, r"  const byId = id \? await discordGuild\.channels\.fetch\(id\)\.catch\(\(\) => null\) : null;\n  if \(byId\) return byId;\n  return discordGuild\.channels\.cache\?\.find\?\.\([^\n]*includes\('urlop'\)[^\n]*\n", "  return id ? await discordGuild.channels.fetch(id).catch(() => null) : null;\n")
    s = rep(s, '/** Kanał opinii: z ustawień, a gdy go nie ma (usunięty) - po nazwie („opinie", bez „logi"); zapamiętywany. */', '/** Kanał opinii z /setup kanaly opinie. */')
    s = sub(s, r"  const byId = id \? await dg\.channels\.fetch\(id\)\.catch\(\(\) => null\) : null;\n  if \(byId\) return byId;\n  const found = [^\n]*includes\('opini'\)[^\n]*\n[^\n]*opinieChannelId = found\.id[^\n]*\n  return found;\n", "  return id ? await dg.channels.fetch(id).catch(() => null) : null;\n")
    s = sub(s, r"// Słowa w nazwie kanału logów[^\n]*\nconst LOG_NAME_KEYS = \{.*?\n\};\n", '')
    s = rep(s, '/** Kanał logów danego rodzaju: z ustawień, a jeśli brak - szukany po nazwie (i zapamiętywany). */', '/** Kanał logów danego rodzaju z /setup logi. */')
    s = sub(s, r"  const id = g\.settings\.logChannels\[kind\];\n  if \(id\) \{\n.*?\n  return found \?\? null;\n", "  const id = g.settings.logChannels[kind];\n  return id ? await gObj.channels.fetch(id).catch(() => null) : null;\n")

    # Role.
    s = rep(s, '// Rola Właściciela: z /setup role wlasciciel, a gdy brak - po nazwie („właściciel" / „owner").', '// Rola Właściciela z /setup role wlasciciel.')
    s = sub(s, r"  return g\.settings\.ownerRoleId \?\? dg\.roles[^\n]*\n", "  return g.settings.ownerRoleId ?? null;\n")
    s = rep(s, '/** Zarząd i wyżej: rola Zarząd (z /setup albo po nazwie), Właściciel albo uprawnienie Administrator. */', '/** Zarząd i wyżej: rola Zarząd z /setup, Właściciel albo uprawnienie Administrator. */')
    s = sub(s, r"  const head = g\.settings\.headRoleId \?\? dg[^\n]*\n", "  const head = g.settings.headRoleId;\n")
    s = rep(s, "// Weryfikacja na przycisk: kliknięcie = rola Użytkownik (albo rola z /setup role zweryfikowany).\n", "// Weryfikacja na przycisk: kliknięcie = rola z /setup role zweryfikowany.\n")
    s = sub(s, r"function verifiedRoleId\(dg, g\) \{\n.*?\n\}\n", "const verifiedRoleId = (dg, g) => g.settings.verifiedRoleId ?? null;\n")
    s = sub(s, r'/\*\* Rola „Urlop": z ustawień[^\n]*\n/\*\* Rola z ustawień[^\n]*\nasync function ensureRole\(.*?\n\}\nconst vacationRole = [^\n]*\nconst suspendRole = [^\n]*\n', """/** Rola z /setup role (urlop, zawieszony, wyciszony, bypass…). Bot nie szuka jej po nazwie i sam jej nie tworzy. */
async function setRole(dg, field) {
  const id = guild(dg.id).settings[field];
  return id ? dg.roles.cache.get(id) ?? (await dg.roles.fetch(id).catch(() => null)) : null;
}
const vacationRole = (dg) => setRole(dg, 'urlopRoleId');
const suspendRole = (dg) => setRole(dg, 'zawieszonyRoleId');
""")
    s = rep(s, "Masz rolę **Urlop**, rola Exchangera wróci po urlopie.", "${role ? `Masz rolę <@&${role.id}>, r` : 'R'}ola Exchangera wróci po urlopie.")
    s = sub(s, r"// Rangi bypass \(bot tworzy je przy pierwszym użyciu\)([^\n]*)\nconst BYPASS_ROLES = [^\n]*\nasync function bypassRole\(.*?\n\}\n", lambda m: "// Rangi bypass z /setup role" + m[1] + "\nconst BYPASS_ROLES = { normaBypassRoleId: 'bypassnormy', ticketBypassRoleId: 'bypassticketow', captchaBypassRoleId: 'bypasscaptchy' };\nconst bypassRole = async (dg, field) => (await setRole(dg, field))?.id ?? null;\n")
    s = rep(s, "async function giveBypassRole(i, roleId, user) {\n  if (!roleId) return 'Nie mogę utworzyć rangi - bot potrzebuje uprawnienia „Zarządzanie rolami”.';\n", "async function giveBypassRole(i, roleId, user, field) {\n  if (!roleId) return `Najpierw wybierz rangę: \\`/setup role ${BYPASS_ROLES[field]}:@rola\\`.`;\n")
    s = sub(s, r"bypassRole\(i\.guild, '(\w+)'\);\n(\s+)const err = await giveBypassRole\(i, roleId, user\);", lambda m: f"bypassRole(i.guild, '{m[1]}');\n{m[2]}const err = await giveBypassRole(i, roleId, user, '{m[1]}');", 3)

    # Wyciszenie: ranga i kanały z /setup.
    s = rep(s, "// ─── /termmuter: ranga Wyciszony - bez pisania na chat, chat klient i propozycjach ─\n", "// ─── /termmuter: ranga z /setup role wyciszony - bez pisania na kanałach z /setup kanaly chat, chatklient, propozycje ─\n")
    s = sub(s, r"async function mutedRole\(dg\) \{\n.*?\n\}\n// Kanały, na których wyciszony[^\n]*\n", "const mutedRole = (dg) => setRole(dg, 'mutedRoleId');\n")
    s = sub(s, r"const muteByName = [^\n]*\n/\*\* Kanały wyciszenia po nazwie[^\n]*\n(async function muteChannels\(dg, g\) \{\n)[^\n]*\n", lambda m: "/** Kanały, na których wyciszony nie pisze: chat, chat klient i propozycje z /setup kanaly. */\n" + m[1] + "  const ids = [g.settings.chatChannelId, g.settings.clientChatChannelId, g.settings.propozycjeChannelId].filter(Boolean);\n  return (await allGuildChannels(dg)).filter((c) => ids.includes(c.id));\n")
    s = rep(s, " * bot sam ją nałożył (zapisane albo pasujące do starej reguły po nazwie) - ręcznych ustawień tej rangi nie rusza.", " * bot sam ją nałożył - ręcznych ustawień tej rangi nie rusza.")
    s = rep(s, "if (keepIds.includes(ch.id) || !(mine.has(ch.id) || muteByName(g, ch))) continue;", "if (keepIds.includes(ch.id) || !mine.has(ch.id)) continue;")
    s = rep(s, "fail('Nie mogę utworzyć rangi **Wyciszony** - bot potrzebuje „Zarządzanie rolami”.')", "fail('Najpierw wybierz rangę wyciszenia: `/setup role wyciszony:@rola` i kanały: `/setup kanaly chat:#kanał`.')")
    s = rep(s, "code('nie znalazłem kanałów chat / chat klient / propozycje')", "'kanały nie są ustawione - `/setup kanaly chat:#kanał chatklient:#kanał propozycje:#kanał`'")

    # Kategorie wymian.
    s = rep(s, "/** Kategoria ustawiona w /setup albo szukana po nazwie (np. „Kwoty +100 PLN”, „Przejęte!”). */\nconst autoCatRef = (id) => (id ? `<#${id}>` : '`po nazwie`');\n", '')
    s = s.replace('autoCatRef(', 'chRef(')
    s = sub(s, r"// Kategorie wymian po nazwie \(jak na Exchange\)[^\n]*\n// „Przejęte!”[^\n]*\n", "// Kategorie wymian z /setup kategorie: progi kwot, przejęte i zrealizowane. Kanał przenoszony bez zmiany uprawnień.\n")
    s = sub(s, r"/\*\* „Kwoty -50 PLN” = poniżej 50[^\n]*\n(function pickAmountCategory\(list, pln, settings = null\) \{\n  const exists = [^\n]*\n)  const set = ([^\n]*)\n  const byName = .*?\n  const cats = [^\n]*\n", lambda m: "/** Poniżej 50 PLN albo najwyższy próg, który kwota osiąga. */\n" + m[1] + "  const cats = " + m[2] + "\n")
    s = sub(s, r"const CLAIMED_CAT = [^\n]*\nconst REALIZED_CAT = [^\n]*\nconst pickCategory = [^\n]*\nconst findCategory = [^\n]*\n", "const existingCategory = async (dg, id) => (id && (await categoryList(dg)).some((c) => c.id === id) ? id : null);\n")
    s = rep(s, "findCategory(dg, CLAIMED_CAT, gg.settings.claimedCategoryId)", "existingCategory(dg, gg.settings.claimedCategoryId)")
    s = rep(s, "findCategory(i.guild, REALIZED_CAT, gg.settings.realizedCategoryId)", "existingCategory(i.guild, gg.settings.realizedCategoryId)")

    # Liczniki: tylko z kanałów wybranych w /setup.
    s = rep(s, "// Statystyki i licznik legit checków ZOSTAJĄ po zmianie bota: liczby z nazw kanałów są przejmowane\n", "// Statystyki i licznik legit checków ZOSTAJĄ po zmianie bota: liczby z nazw kanałów ustawionych w /setup są przejmowane\n")
    s = sub(s, r"  const nums = \(pred\) => all[^\n]*\n(  const sc = [^\n]*\n)  const lc = nums[^\n]*\n  const clients = nums[^\n]*\n", lambda m: m[1] + "  const nums = (...ids) => all.filter((c) => c.name && ids.includes(c.id)).map((c) => counterInName(c.name)).filter((n) => n != null);\n  const lc = nums(g.settings.lcChannelId, sc.exchanges);\n  const clients = nums(sc.clients);\n")

    # Backup: bota Vaultcord wybiera się w /setup backup.
    s = sub(s, r"/\*\* Szuka na serwerze bota Vaultcord[^\n]*\nasync function detectBackupBot\(.*?\n\}\n\n?", '')
    s = rep(s, "    await detectBackupBot(dg).catch(() => null);\n", '')
    s = rep(s, "      if (!g.settings.backupUrl && !g.settings.backupBotId) await detectBackupBot(i.guild);\n", '')
    s = rep(s, "      if (bot && !bot.bot) return replyFail(i, 'Wybierz **bota** Vaultcorda, nie osobę.');\n", "      if (bot && !bot.bot) return replyFail(i, 'Wybierz **bota** Vaultcorda, nie osobę.');\n      if (!bot && !link && i.options.getString('state') && !guild(i.guildId).settings.backupBotId) return replyFail(i, 'Razem ze `state` wybierz też bota: `/setup backup bot:@bot state:numer`.');\n")

    # Start: bez nicku, roli z kolorem i zmian uprawnień kanałów, dopóki ktoś tego nie włączy.
    s = sub(s, r"async function styleBot\(dg\) \{\n.*?\n(  const gradient = )", lambda m: "/** Rola z kolorem bota, stawiana tuż pod rolą bota. */\nasync function colorBot(dg, me) {\n" + m[1])
    s = sub(s, r"    if \(!role\) return console\.warn\(`Kolor bota [^\n]*\n", "    if (!role) throw new Error('nie mogę utworzyć roli');\n")
    s = rep(s, "// Nick bota i jego kolor (złoty jak na banerach): osobna rola tuż pod rolą bota.", "// Nick bota i jego kolor (włącza je /setup bot): osobna rola tuż pod rolą bota.")
    s = sub(s, r"  \{\n    const gm = guild\(dg\.id\);\n    if \(gm\.settings\.mutedRoleId\) \{\n.*?\n    \}\n  \}\n", '')

    # /setup: jedna tabela pól dla ustawiania, podglądu i czyszczenia.
    s = rep(s, "function setupView(g, section = 'all') {", snippet('exchange-setup.js') + "function setupView(g, section = 'all') {")
    s = rep(s, "      ['Urlop', roleRef(s.urlopRoleId)], ['Zawieszony', roleRef(s.zawieszonyRoleId)]]),", "      ['Urlop', roleRef(s.urlopRoleId)], ['Zawieszony', roleRef(s.zawieszonyRoleId)], ['Wyciszony', roleRef(s.mutedRoleId)],\n      ['Bypass normy', roleRef(s.normaBypassRoleId)], ['Bypass ticketów', roleRef(s.ticketBypassRoleId)], ['Bypass captchy', roleRef(s.captchaBypassRoleId)]]),")
    s = rep(s, "      ['Propozycje', chRef(s.propozycjeChannelId)]]),", "      ['Propozycje', chRef(s.propozycjeChannelId)], ['Chat', chRef(s.chatChannelId)], ['Chat klient', chRef(s.clientChatChannelId)]]),")
    s = rep(s, "      ['Odwołania', chRef(s.appealCategoryId)]]),", "      ['Odwołania', chRef(s.appealCategoryId)], ['Oszuści', chRef(s.scamCategoryId)]]),")
    s = rep(s, "      ['Anty link', code(s.antiLink.enabled ? 'włączony' : 'wyłączony')],\n", "      ['Wygląd bota', `nick ${code(s.botNick ? 'ustawiony' : 'bez zmian')} • kolor ${code(s.botColor ? 'włączony' : 'wyłączony')}`],\n      ['Anty link', code(s.antiLink.enabled ? 'włączony' : 'wyłączony')],\n")
    s = rep(s, "      .addRoleOption((o) => o.setName('zawieszony').setDescription('Rola na czas zawieszenia (3/3 warny)')))", """      .addRoleOption((o) => o.setName('zawieszony').setDescription('Rola na czas zawieszenia (3/3 warny)'))
      .addRoleOption((o) => o.setName('wyciszony').setDescription('Rola dla /termmuter'))
      .addRoleOption((o) => o.setName('bypassnormy').setDescription('Rola dla /norma bypass'))
      .addRoleOption((o) => o.setName('bypassticketow').setDescription('Rola dla /ticket bypass'))
      .addRoleOption((o) => o.setName('bypasscaptchy').setDescription('Rola dla /captcha-bypass')))""")
    s = rep(s, "      .addChannelOption((o) => o.setName('propozycje').setDescription('Kanał propozycji (każda wiadomość → panel z głosowaniem)').addChannelTypes(ChannelType.GuildText)))", """      .addChannelOption((o) => o.setName('propozycje').setDescription('Kanał propozycji (każda wiadomość → panel z głosowaniem)').addChannelTypes(ChannelType.GuildText))
      .addChannelOption((o) => o.setName('chat').setDescription('Główny chat (wyciszeni tu nie piszą)').addChannelTypes(ChannelType.GuildText))
      .addChannelOption((o) => o.setName('chatklient').setDescription('Chat klientów (wyciszeni tu nie piszą)').addChannelTypes(ChannelType.GuildText)))""")
    s = rep(s, "    .addSubcommand((s) => s.setName('pokaz').setDescription('Pokaż całą konfigurację'))\n", """    .addSubcommand((s) => s.setName('pokaz').setDescription('Pokaż całą konfigurację'))
    .addSubcommand((s) => s.setName('wyczysc').setDescription('Usuń ustawienie: jedno, całą grupę albo wszystkie')
      .addStringOption((o) => o.setName('co').setDescription('Co usunąć (zacznij pisać, np. logi)').setRequired(true).setAutocomplete(true)))
    .addSubcommand((s) => s.setName('bot').setDescription('Nick i kolor bota na tym serwerze')
      .addBooleanOption((o) => o.setName('nick').setDescription('Nick taki jak „nazwa” w config.json'))
      .addBooleanOption((o) => o.setName('kolor').setDescription('Kolorowy nick (bot utworzy sobie rolę z kolorem)')))
""")
    s = rep(s, "    if (sub === 'pokaz') return replyV2(i, setupView(guild(i.guildId)));\n", "    if (sub === 'pokaz') return replyV2(i, setupView(guild(i.guildId)));\n    if (sub === 'wyczysc') return clearSetup(i, i.options.getString('co'));\n    if (sub === 'bot') return setBotLook(i, i.options.getBoolean('nick'), i.options.getBoolean('kolor'));\n")
    s = sub(s, r"    const pick = \(gg, map, getter\) => \{\n.*?\n    \};\n", '')
    a = s.index("      if (sub === 'role') pick(gg, {")
    b = s.index("      if (sub === 'vip') gg.settings.vipAmount", a)
    s = s[:a] + "      for (const [opt, field] of SETUP_FIELDS[sub] ?? []) { const v = i.options.get(opt)?.value; if (v) setupStore(gg.settings, sub)[field] = v; }\n" + s[b:]
    s = sub(s, r"      if \(sub === 'statystyki'\) \{\n        for \(const \[opt, key\] of .*?\n      \}\n", '')
    s = rep(s, "      return await i.respond(BANNER_KEYS.filter(", "      if (i.commandName === 'setup' && i.options.getSubcommand() === 'wyczysc') return await i.respond(clearChoices(i.guild, guild(i.guildId), q)).catch(() => {});\n      return await i.respond(BANNER_KEYS.filter(")

    # Testy oryginału: wcześniej bot szukał kategorii po nazwie.
    s = rep(s, "      const got = [10, 49.99, 50, 99.99, 100, 199.99, 200, 499, 500, 9000].map((v) => pickAmountCategory(cats, v));", "      const byThreshold = { amountCatM50: 'm50', amountCat50: 'p50', amountCat100: 'p100', amountCat200: 'p200', amountCat500: 'p500' };\n      const got = [10, 49.99, 50, 99.99, 100, 199.99, 200, 499, 500, 9000].map((v) => pickAmountCategory(cats, v, byThreshold));")
    s = sub(s, r"      assert\(pickCategory\(cats, CLAIMED_CAT\)[^\n]*\n", '')
    s = rep(s, "      assert(pickAmountCategory([], 100) === null, 'bez kategorii kwot → zwykła kategoria wymian');", "      assert(pickAmountCategory([], 100) === null && pickAmountCategory(cats, 100) === null, 'bez /setup kategorie bot nie zgaduje kategorii po nazwie');")
    s = sub(s, r"      assert\(pickAmountCategory\(own, 150, \{ amountCat100: 'moja100' \}\)[^\n]*\n", "      assert(pickAmountCategory(own, 150, { amountCat100: 'moja100' }) === 'moja100' && pickAmountCategory(own, 250, { amountCat100: 'moja100' }) === 'moja100' && pickAmountCategory(own, 20, { amountCat100: 'moja100' }) === null && pickAmountCategory(own, 150, { amountCat100: 'usunieta' }) === null, '/setup kategorie: tylko ustawione i istniejące');\n")
    s = sub(s, r"      assert\(pickCategory\(own, CLAIMED_CAT, 'mojePrz'\)[^\n]*\n", '')
    s = rep(s, "await extraTest(); await moreTest();", "await extraTest(); await moreTest(); await setupTest();")
    s = rep(s, "\nfunction selfTest() {\n", '\n' + snippet('exchange-setup.test.js') + "\nfunction selfTest() {\n")
    return s


NAMES = {}  # paczka -> folder -> nazwy plików (trafiają też do paczki/<nazwa>.json, do formularza „Co przygotować”)


def folder_list(d, folder, info, names):
    """Pusty folder na grafiki klienta z listą nazw plików."""
    path = os.path.join(d, folder)
    shutil.rmtree(path, ignore_errors=True)
    os.makedirs(path)
    open(os.path.join(path, 'LISTA-NAZW.txt'), 'w').write(f'{info}\n\n' + '\n'.join(names) + '\n')
    NAMES.setdefault(os.path.basename(d), {})[folder] = [re.sub(r' {2,}', ' ', n) for n in names]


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

Bot sam niczego nie ustawia: nie szuka kanałów i ról po nazwie, nie tworzy rang i nie zmienia sobie nicku. Działa to, co wpiszesz w `/setup`.

1. `/setup role` - administracja, exchanger, zarząd, właściciel, klient, zweryfikowany, blacklista, urlop, zawieszony, wyciszony i rangi bypass.
2. `/setup kategorie` - pomoc, zarząd, middleman, rekrutacja, zgłoszenia oszustów, odwołania, kategorie kwot (poniżej 50, od 50, 100, 200, 500), przejęte i zrealizowane.
3. `/setup kanaly` - legit checki, opinie, blacklista, boosty, zaproszenia, rozliczenia, urlopy, zmiany, upomnienia, daily, dzienne LC, propozycje, oszuści, wezwania, chat i chat klientów.
4. `/setup logi` i `/setup statystyki` - kanały logów i liczniki w nazwach kanałów (osoby, klienci, wymiany, kwota, opinie, legit checki).
5. `/powitania ustaw` - powitania i pożegnania.
6. `/prowizje ustawienia` - wszystkie stawki i minima w jednym panelu. Pojedynczo: `/prowizje ustaw`, `/prowizje minimum`, `/prowizje-zmien`, wiele naraz: `/prowizje masowo`. Startowe stawki są przykładowe.
7. `/rangi-kwoty dodaj` albo `/rangi-kwoty wklej` - rangi klientów za wymienioną kwotę.
8. `/wyslij-panel` - wszystkie panele do wyboru z listy, od razu na wybrany kanał. Treść paneli Witaj, Informacja i Regulamin exchangerów zmienisz tam bez kodu. `/panel` działa tak samo dla 25 najczęstszych.
9. `/setup pokaz` - podgląd całej konfiguracji. `/setup wyczysc` usuwa jedno ustawienie, całą grupę albo wszystkie.
10. `/setup bot` - nick bota z pola `nazwa` i kolorowy nick, jeśli chcesz.

Dodatkowo:

- `/ochrona anty-nuke`, `/ochrona anty-raid`, `/ochrona wiek-konta` - ochrona serwera, na start wyłączona. Ustawia ją właściciel, a zaufane osoby i boty dodaje przez `/ochrona zaufany`. Alarmy: `/setup logi typ:ochrona` i DM do właściciela.
- `/ustawienia` - ochrona i funkcje ticketów włączane jednym kliknięciem.
- `/captcha` - krótka captcha przed przejęciem ticketu, `/captcha-bypass` zwalnia z niej wybraną osobę.
- `/ustaw-limit` i `/zarzadzaj` - limit, procent rozliczenia, warny i zawieszenie jednej osoby. Tickety ponad limit exchanger widzi dopiero po podniesieniu limitu.
- `/owner pierwszenstwo` - przez podane sekundy nową wymianę widzą tylko właściciele, potem bot woła exchangerów.
- Kod BLIK i PSC klient wpisuje w okienku, widzi go tylko exchanger z tego ticketu. Bot nie zapisuje kodów na dysku.
- `/auto-rozliczenia`, `/min-rozliczenia`, `/ustaw-rozliczenia-osoby` - rozliczenia co tydzień. Wpłatę LTC z TXID bot sprawdza w sieci, a zatwierdza ją właściciel.
- `/setup vip` - od jakiej kwoty klient ma priorytet.
- `/zweryfikuj-all` - rola po weryfikacji dla wszystkich, którzy jej nie mają.
- `/setup nasluch` - bot sprawdza co minutę adresy LTC i SOL z „Moich danych” klienta i exchangera i pisze w tickecie o wpłacie i wypłacie. Na start włączony.
- `/oszusci dodaj`, `/oszusci sprawdz`, `/dodaj-dowod` i panel „Sprawdź oszusta” - lista oszustów. Karty trafiają na kanał z `/setup kanaly oszusci`. Zgłoszenia przez ticket włącza `/setup kategorie oszusci`.
- `/wezwij` - woła klienta na ticket. `/wezwij-moderatora` - każdy może wezwać moderatora, raz na 5 minut. Kanał ustawia `/setup kanaly wezwania`.
- `/qr` (dla wszystkich) i przycisk „Kod QR” przy danych do płatności.
- `/setup backup` - link do Vaultcorda klienta. Bez niego panel Backup się nie wyśle.
- `/setup ping` - krótki ping nowej osoby po weryfikacji na wybranych kanałach.
- `/norma bypass`, `/ticket bypass`, `/captcha-bypass` i `/termmuter` nadają rangi, które wybierzesz w `/setup role`.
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
        # Opis paczki: komendy z listy funkcji muszą istnieć w bocie, a nazwy grafik idą do formularza dla klienta.
        meta_path = os.path.join(OUT, f'{name}.json')
        meta = json.load(open(meta_path))
        code = open(os.path.join(d, 'index.js')).read()
        missing = {c for c in re.findall(r'`/([\w-]+)', json.dumps(meta['grupy'], ensure_ascii=False)) if f"'{c}'" not in code}
        if missing:
            sys.exit(f'{name}.json: tych komend nie ma w bocie: {missing}')
        meta.update(NAMES[name])
        open(meta_path, 'w').write(json.dumps(meta, indent=2, ensure_ascii=False) + '\n')
        target = os.path.join(OUT, f'{name}.zip')
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
            for f in files:
                info = zipfile.ZipInfo(os.path.relpath(f, d), DATE)
                info.compress_type, info.external_attr = zipfile.ZIP_DEFLATED, 0o644 << 16
                z.writestr(info, open(f, 'rb').read())
        print(f'✅ {target}: {len(files)} plików, {os.path.getsize(target) // 1024} KB')
