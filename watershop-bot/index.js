// Watershop Bot: powitania, pożegnania i zaproszenia (Components V2), w stylu PLN Exchange.
// Zaproszenie liczy się tylko wtedy, gdy konto osoby, która weszła, ma więcej niż miesiąc (30 dni).
// Uruchomienie: npm install && node index.js      (sprawdzenie offline: node index.js --check)
import 'dotenv/config';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AttachmentBuilder,
  ChannelType,
  Client,
  ComponentType,
  ContainerBuilder,
  Events,
  GatewayIntentBits,
  MessageFlags,
  PermissionFlagsBits,
  REST,
  Routes,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
} from 'discord.js';


// ═══ KONFIGURACJA MARKI ════════════════════════════════════════════════

const brand = {
  name: 'Watershop',
  titleEmoji: '💧',
  vanityFallback: 'watershop',
};

// Emoji w panelach. Własne emoji wpisujesz jako '<:nazwa:id>' (bot musi być na serwerze z tym emoji).
// W tytułach (blok kodu) działają tylko zwykłe emoji.
const emojis = {
  hello: '👋',
  arrow: '➜',
  alert: '⚠️',
  rules: '📜',
  heart: '💙',
  drop: '💧',
  mail: '📩',
  search: '🔎',
  calendar: '📅',
  no: '❌',
  yes: '✅',
  door: '🚪',
  person: '👤',
};

// Pasek po lewej we wszystkich panelach — wodny niebieski.
const ACCENT = 0x2fa8ff;

// Minimalny wiek konta (w dniach), żeby zaproszenie się liczyło. Zmienisz: /zaproszenia-admin min-wiek.
const DEFAULT_MIN_ACCOUNT_DAYS = 30;
const DAY_MS = 86_400_000;


// ═══ BAZA DANYCH (data/serwery/<ID serwera>.json) ═══════════════════════

const __dirname = dirname(fileURLToPath(import.meta.url));
const guildsDir = join(__dirname, 'data', 'serwery');
const store = new Map();

const emptyInvites = () => ({ regular: 0, left: 0, fake: 0, bonus: 0 });
// Fałszywe (za młode konta) nie wchodzą do „regular”, więc nie są odejmowane drugi raz.
const inviteTotal = (s) => (s ? s.regular - s.left + s.bonus : 0);

function defaultGuild() {
  return {
    settings: {
      welcomeChannelId: null, leaveChannelId: null, invitesChannelId: null,
      rulesChannelId: null, rulesUrl: null, autoroleId: null,
      minAccountDays: DEFAULT_MIN_ACCOUNT_DAYS,
    },
    invites: {}, // userId -> { regular, left, fake, bonus }
    joins: {},   // memberId -> { inviterId, vanity, code, fake, left, at, accountAt }
  };
}

function guild(id) {
  if (store.has(id)) return store.get(id);
  const g = defaultGuild();
  const file = join(guildsDir, `${id}.json`);
  if (existsSync(file)) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      Object.assign(g.settings, saved.settings ?? {});
      g.invites = saved.invites ?? {};
      g.joins = saved.joins ?? {};
    } catch (e) {
      console.error(`⚠️ Baza: uszkodzony plik ${file} (${e.message}) — zostawiam go, zaczynam od pustej bazy w pamięci.`);
      g.readOnly = true;
    }
  }
  store.set(id, g);
  return g;
}

function saveGuild(id) {
  const g = store.get(id);
  if (!g || g.readOnly || process.argv.includes('--check')) return;
  mkdirSync(guildsDir, { recursive: true });
  const file = join(guildsDir, `${id}.json`);
  const tmp = `${file}.tmp`;
  const { readOnly, ...data } = g;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, file);
}

function updateGuild(id, fn) { const g = guild(id); fn(g); saveGuild(id); return g; }


// ═══ LOGIKA ZAPROSZEŃ ══════════════════════════════════════════════════

const accountAgeDays = (createdAt, now = Date.now()) => (now - createdAt) / DAY_MS;

/** Cofa to, co poprzednie wejście tej osoby dodało zapraszającemu (ponowne wejście nie nabija licznika). */
function undoJoin(g, memberId) {
  const old = g.joins[memberId];
  if (!old?.inviterId || old.inviterId === memberId) return;
  const st = g.invites[old.inviterId];
  if (!st) return;
  if (old.fake) st.fake = Math.max(0, st.fake - 1);
  else {
    st.regular = Math.max(0, st.regular - 1);
    if (old.left) st.left = Math.max(0, st.left - 1);
  }
}

/**
 * Zapisuje wejście. found = { inviterId?, code?, vanity?, unknown? }.
 * Konto młodsze niż minAccountDays → zaproszenie „za młode konto” (nie liczy się).
 */
function applyJoin(g, memberId, found, accountCreatedAt, now = Date.now()) {
  undoJoin(g, memberId);
  const minDays = g.settings.minAccountDays ?? DEFAULT_MIN_ACCOUNT_DAYS;
  const fake = accountAgeDays(accountCreatedAt, now) < minDays;
  const inviterId = found.inviterId && found.inviterId !== memberId ? found.inviterId : null;
  g.joins[memberId] = {
    inviterId, vanity: Boolean(found.vanity), code: found.code ?? null,
    fake, left: false, at: now, accountAt: accountCreatedAt,
  };
  if (inviterId) {
    const st = (g.invites[inviterId] ??= emptyInvites());
    if (fake) st.fake++; else st.regular++;
  }
  return g.joins[memberId];
}

/** Wyjście: zaproszenie, które się liczyło, przechodzi do „wyszło”. */
function applyLeave(g, memberId) {
  const entry = g.joins[memberId];
  if (!entry || entry.left) return entry ?? null;
  entry.left = true;
  if (entry.inviterId && !entry.fake) (g.invites[entry.inviterId] ??= emptyInvites()).left++;
  return entry;
}

/** Ostatnie osoby zaproszone przez użytkownika. */
function invitedBy(g, inviterId, limit = 10) {
  return Object.entries(g.joins)
    .filter(([, e]) => e.inviterId === inviterId)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, limit);
}


// ═══ WIDOKI COMPONENTS V2 ══════════════════════════════════════════════

const V2 = MessageFlags.IsComponentsV2;
const V2_EPHEMERAL = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

const ts = (ms, fmt = 'R') => `<t:${Math.floor(ms / 1000)}:${fmt}>`;
const upper = (s) => String(s).toLocaleUpperCase('pl-PL');
const NAME = () => upper(brand.name);
const code = (v) => `\`${String(v ?? '-').replace(/`/g, 'ˋ')}\``;
const isUrl = (s) => typeof s === 'string' && /^https?:\/\/\S+$/i.test(s);
const chRef = (id) => (id ? `<#${id}>` : '`brak`');
const roleRef = (id) => (id ? `<@&${id}>` : '`brak`');
const daysPl = (n) => `${n} ${n === 1 ? 'dzień' : 'dni'}`;

// Styl:   ## ```💧 WATERSHOP × NOWA OSOBA```
//         > **➜ Etykieta:** `wartość`
//         -# 💧    WATERSHOP ・ 2026
const title = (text, emoji = brand.titleEmoji) => `## \`\`\`${emoji ? `${emoji} ` : ''}${NAME()} × ${upper(text)}\`\`\``;
const arrowRow = (label, value) => `> **${emojis.arrow} ${label}:** ${value}`;
const line = (emoji, text) => `> ${emoji} × ${text}`;
const footerText = () => `-# ${brand.titleEmoji}    ${NAME()} ・ ${new Date().getFullYear()}`;

/** Linia między częściami panelu: tytuł | treść | baner | stopka (kilka bloków tekstu pod rząd bez linii). */
function addSeparators(c) {
  const list = c.components ?? [];
  const group = (x, n) => {
    const t = x?.data?.type;
    if (t === ComponentType.Separator) return 'sep';
    if (n === 0 && t === ComponentType.TextDisplay && /^#{1,3} /.test(x.data.content ?? '')) return 'title';
    if (t === ComponentType.MediaGallery) return 'media';
    if (t === ComponentType.ActionRow) return 'actions';
    return 'text';
  };
  const out = [];
  list.forEach((x, n) => {
    const prevIdx = out.length - 1;
    if (prevIdx >= 0) {
      const prev = out[prevIdx];
      const pg = group(prev, prev === list[0] ? 0 : 1);
      const g = group(x, n);
      if (g !== 'sep' && pg !== 'sep' && g !== pg) out.push(new SeparatorBuilder().setDivider(true));
    }
    out.push(x);
  });
  list.splice(0, list.length, ...out);
}

/** Blok tekstu: string zostaje, [etykieta, wartość] → wiersz ze strzałką, null/false pomijane. */
function blockText(b) {
  if (b == null || b === false) return '';
  if (!Array.isArray(b)) return String(b);
  return b.filter((x) => x != null && x !== false && x !== '')
    .map((x) => (Array.isArray(x) ? arrowRow(x[0], x[1]) : x))
    .join('\n');
}

function panel({ title: t, emoji, blocks = [], g = null, banner = null }) {
  const c = new ContainerBuilder().setAccentColor(ACCENT);
  if (t) c.addTextDisplayComponents((x) => x.setContent(title(t, emoji)));
  for (const b of blocks) {
    const text = blockText(b);
    if (text) c.addTextDisplayComponents((x) => x.setContent(text));
  }
  if (banner) addBanner(c, g, banner);
  addSeparators(c);
  c.addSeparatorComponents((sp) => sp.setDivider(true));
  c.addTextDisplayComponents((x) => x.setContent(footerText()));
  return c;
}

const notice = (text) => new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents((t) => t.setContent(text));
const ok = (text) => notice(`### ${emojis.yes} × ${text}`);
const fail = (text) => notice(`### ${emojis.no} × ${text}`);


// ─── Banery (folder banery/ obok index.js) ─────────────────────────────
// Pliki: witamy.png, pozegnania.png, zaproszenia.png (też .jpg/.webp/.gif).

const bannerDir = join(__dirname, 'banery');
const BANNER_KEYS = ['witamy', 'pozegnania', 'zaproszenia'];
const BANNER_RE = /^(?:baner[-_ ]?)?(.+?)(?:\s*\(\d+\))?\.(jpe?g|png|webp|gif)$/i;
const simplify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

function findBannerFile(key) {
  let files;
  try { files = readdirSync(bannerDir); } catch { return null; }
  for (const f of files) {
    const m = BANNER_RE.exec(f);
    if (m && simplify(m[1]) === simplify(key)) {
      return { path: join(bannerDir, f), name: `${key}.${m[2].toLowerCase().replace('jpeg', 'jpg')}` };
    }
  }
  return null;
}

function addBanner(c, g, key) {
  const file = findBannerFile(key);
  if (file) c.addMediaGalleryComponents((gal) => gal.addItems((it) => it.setURL(`attachment://${file.name}`)));
  return c;
}

function bannerAttachments(components) {
  const json = JSON.stringify(components.map((c) => (typeof c.toJSON === 'function' ? c.toJSON() : c)));
  const names = new Set([...json.matchAll(/attachment:\/\/([\w.-]+)/g)].map((m) => m[1]));
  const out = [];
  for (const name of names) {
    const file = findBannerFile(name.replace(/\.[a-z]+$/i, ''));
    if (file) out.push(new AttachmentBuilder(file.path, { name: file.name }));
  }
  return out;
}

/** Wiadomość V2 z dołączonymi banerami. Ping idzie jako osobny tekst nad panelem (V2 nie ma pola content). */
function v2(components, { ephemeral = false, content, ...rest } = {}) {
  const list = [].concat(components);
  if (content) list.unshift(new TextDisplayBuilder().setContent(content));
  return { components: list, files: bannerAttachments(list), flags: ephemeral ? V2_EPHEMERAL : V2, ...rest };
}

function bannerReport() {
  const found = BANNER_KEYS.filter((k) => findBannerFile(k));
  return found.length ? `banery: ${found.join(', ')}` : 'brak banerów w folderze banery/ (panele bez obrazka)';
}


// ─── Powitanie / pożegnanie ────────────────────────────────────────────

function inviteInfo(g, member) {
  const entry = g.joins?.[member.id];
  if (!entry) return null;
  if (entry.vanity) return `-# ${emojis.search} × **Dołączyłeś** przez link **.gg/${member.guild.vanityURLCode ?? brand.vanityFallback}**`;
  if (entry.inviterId) {
    return `-# ${emojis.search} × **Zostałeś zaproszony** przez <@${entry.inviterId}>, który posiada **teraz** \`${inviteTotal(g.invites?.[entry.inviterId])}\` zaproszeń.`;
  }
  return null;
}

function welcomeView(member, g) {
  const s = g.settings;
  const rulesRef = s.rulesChannelId ? `<#${s.rulesChannelId}>` : (isUrl(s.rulesUrl) ? `[regulamin](${s.rulesUrl})` : null);
  return panel({
    title: 'Nowa osoba', emoji: '👋', g, banner: 'witamy',
    blocks: [
      [
        `> ${emojis.hello} × **Hejka ${member}!** Miło Cię widzieć na **${NAME()}**. Jest nam **mega miło**, że wpadłeś. Rozgość się!`,
        `> -# ${emojis.alert}  **Przypominamy** — __nieprzestrzeganie__ regulaminu może skończyć się __wyrzuceniem__ z serwera!`,
      ],
      inviteInfo(g, member),
      [
        `> ${emojis.rules}  × **Sprawdź nasz regulamin${rulesRef ? ` (${rulesRef})` : ''}**`,
        '> Zanim zaczniesz __zakupy__ — **obczaj dokładnie regulamin**',
        `> ${emojis.heart} × **Dzięki, że jesteś!** Zawitałeś do nas jako **\`${member.guild.memberCount}\` użytkownik!**`,
      ],
    ],
  });
}

function leaveView(member, g) {
  const entry = g.joins?.[member.id];
  return panel({
    title: 'Do zobaczenia', emoji: '🚪', g, banner: 'pozegnania',
    blocks: [[
      ['Użytkownik', `**${member.user.username}** opuścił(a) serwer`],
      entry?.inviterId ? ['Zaprosił', `<@${entry.inviterId}>`] : null,
      ['Zostało nas', code(member.guild.memberCount)],
    ]],
  });
}

/** Log na kanale zaproszeń: kto wszedł, czyj link, czy się liczy. */
function inviteJoinView(member, g, found) {
  const entry = g.joins[member.id];
  const minDays = g.settings.minAccountDays;
  const src = found.vanity
    ? `przez link **.gg/${member.guild.vanityURLCode ?? brand.vanityFallback}**`
    : entry?.inviterId
      ? `z zaproszenia od <@${entry.inviterId}>, który ma **teraz ${inviteTotal(g.invites[entry.inviterId])}** zaproszeń`
      : '*(nie udało się ustalić linku)*';
  const age = Math.floor(accountAgeDays(member.user.createdTimestamp));
  return panel({
    title: 'Zaproszenia', emoji: '📩', g, banner: 'zaproszenia',
    blocks: [
      line(emojis.mail, `${member} właśnie **zawitał/a** do nas ${src}.`),
      [
        ['Konto założone', `${ts(member.user.createdTimestamp, 'D')} (${daysPl(age)} temu)`],
        entry?.inviterId
          ? ['Zaproszenie', entry.fake ? `${emojis.no} **nie liczy się**` : `${emojis.yes} **liczy się**`]
          : null,
      ],
      entry?.inviterId && entry.fake
        ? `-# ${emojis.no} Konto ma mniej niż ${daysPl(minDays)} — zaproszenie się nie liczy.`
        : null,
    ],
  });
}

function invitesView(user, g) {
  const st = g.invites[user.id] ?? emptyInvites();
  const recent = invitedBy(g, user.id).map(([id, e]) => {
    const status = e.fake ? `${emojis.no} za młode konto` : e.left ? `${emojis.door} wyszedł/a` : `${emojis.yes} liczy się`;
    return `> <@${id}> — ${status} · ${ts(e.at)}`;
  });
  return panel({
    title: 'Zaproszenia', emoji: '📩', g,
    blocks: [
      line(emojis.mail, `${user} posiada **${inviteTotal(st)}** zaproszeń`),
      [
        ['Prawdziwe', code(st.regular)],
        ['Wyszło', code(st.left)],
        ['Za młode konta', code(st.fake)],
        ['Bonus', code(st.bonus)],
      ],
      recent.length ? [`**${emojis.person} Ostatnio zaproszeni:**`, ...recent] : null,
      `-# Liczą się tylko konta starsze niż ${daysPl(g.settings.minAccountDays)}.`,
    ],
  });
}

const TOP_LIMIT = 25;
function invitesRanking(g) {
  const medals = ['🥇', '🥈', '🥉'];
  const top = Object.entries(g.invites)
    .map(([id, s]) => [id, inviteTotal(s)])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_LIMIT);
  const list = top.length
    ? top.map(([id, n], idx) => `> **${medals[idx] ?? `${idx + 1}.`}** <@${id}> ${emojis.arrow} **${n}** zaproszeń`).join('\n')
    : '> *Brak danych.*';
  return panel({ title: 'Ranking zaproszeń', emoji: '🏆', g, blocks: [list] });
}

function settingsView(g) {
  const s = g.settings;
  return panel({
    title: 'Ustawienia', emoji: '⚙️', g,
    blocks: [[
      ['Kanał powitań', chRef(s.welcomeChannelId)],
      ['Kanał pożegnań', chRef(s.leaveChannelId)],
      ['Kanał zaproszeń', chRef(s.invitesChannelId)],
      ['Regulamin', s.rulesChannelId ? chRef(s.rulesChannelId) : (isUrl(s.rulesUrl) ? `[link](${s.rulesUrl})` : '`brak`')],
      ['Autorola', roleRef(s.autoroleId)],
      ['Min. wiek konta', code(daysPl(s.minAccountDays))],
      ['Banery', code(BANNER_KEYS.filter((k) => findBannerFile(k)).join(', ') || 'brak')],
    ], '-# Podgląd powitania: `/powitania test`'],
  });
}


// ═══ KOMENDY SLASH ═════════════════════════════════════════════════════

const commands = new Map();
const command = (data, run) => commands.set(data.name, { data, run });
const replyV2 = (i, container, ephemeral = true) => i.reply(v2(container, { ephemeral }));

command(
  new SlashCommandBuilder()
    .setName('powitania')
    .setDescription('Powitania i pożegnania nowych osób')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((s) =>
      s.setName('ustaw').setDescription('Włącz powitania na kanale')
        .addChannelOption((o) => o.setName('channel').setDescription('Kanał powitań').addChannelTypes(ChannelType.GuildText).setRequired(true))
        .addChannelOption((o) => o.setName('goodbye').setDescription('Kanał pożegnań').addChannelTypes(ChannelType.GuildText))
        .addChannelOption((o) => o.setName('rules').setDescription('Kanał #regulamin (link w powitaniu)').addChannelTypes(ChannelType.GuildText))
        .addStringOption((o) => o.setName('rules-link').setDescription('Albo link do regulaminu'))
        .addRoleOption((o) => o.setName('autorole').setDescription('Rola nadawana nowym osobom')))
    .addSubcommand((s) => s.setName('test').setDescription('Podgląd powitania'))
    .addSubcommand((s) => s.setName('pokaz').setDescription('Aktualne ustawienia'))
    .addSubcommand((s) => s.setName('wylacz').setDescription('Wyłącz powitania i pożegnania')),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'test') {
      return i.reply(v2(welcomeView(i.member, guild(i.guildId)), { ephemeral: true, content: `${i.user}`, allowedMentions: { parse: [] } }));
    }
    if (sub === 'pokaz') return replyV2(i, settingsView(guild(i.guildId)));
    if (sub === 'wylacz') {
      const g = updateGuild(i.guildId, (x) => Object.assign(x.settings, { welcomeChannelId: null, leaveChannelId: null, autoroleId: null }));
      return replyV2(i, settingsView(g));
    }
    const rulesLink = i.options.getString('rules-link');
    if (rulesLink && !isUrl(rulesLink)) return replyV2(i, fail('Link do regulaminu musi zaczynać się od http(s)://'));
    const g = updateGuild(i.guildId, (x) => {
      x.settings.welcomeChannelId = i.options.getChannel('channel').id;
      const gb = i.options.getChannel('goodbye');
      if (gb) x.settings.leaveChannelId = gb.id;
      const rc = i.options.getChannel('rules');
      if (rc) x.settings.rulesChannelId = rc.id;
      if (rulesLink) x.settings.rulesUrl = rulesLink;
      const ar = i.options.getRole('autorole');
      if (ar) x.settings.autoroleId = ar.id;
    });
    return replyV2(i, settingsView(g));
  },
);

command(
  new SlashCommandBuilder()
    .setName('zaproszenia')
    .setDescription('Twoje zaproszenia i ranking')
    .setDMPermission(false)
    .addSubcommand((s) => s.setName('sprawdz').setDescription('Ile osób zaprosił').addUserOption((o) => o.setName('user').setDescription('Kogo sprawdzić')))
    .addSubcommand((s) => s.setName('ranking').setDescription('Top 25 zapraszających')),
  async (i) => {
    const g = guild(i.guildId);
    if (i.options.getSubcommand() === 'ranking') return replyV2(i, invitesRanking(g), false);
    return replyV2(i, invitesView(i.options.getUser('user') ?? i.user, g));
  },
);

command(
  new SlashCommandBuilder()
    .setName('zaproszenia-admin')
    .setDescription('Zarządzanie zaproszeniami')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((s) => s.setName('kanal').setDescription('Kanał, na który idzie info, kto kogo zaprosił')
      .addChannelOption((o) => o.setName('channel').setDescription('Kanał zaproszeń (puste = wyłącz)').addChannelTypes(ChannelType.GuildText)))
    .addSubcommand((s) => s.setName('min-wiek').setDescription('Od ilu dni konta liczy się zaproszenie (domyślnie 30)')
      .addIntegerOption((o) => o.setName('dni').setDescription('Liczba dni').setMinValue(0).setMaxValue(365).setRequired(true)))
    .addSubcommand((s) => s.setName('bonus').setDescription('Dodaj albo odejmij bonusowe zaproszenia')
      .addUserOption((o) => o.setName('user').setDescription('Komu').setRequired(true))
      .addIntegerOption((o) => o.setName('amount').setDescription('Ile (ujemne = odejmij)').setRequired(true)))
    .addSubcommand((s) => s.setName('reset').setDescription('Wyzeruj zaproszenia')
      .addUserOption((o) => o.setName('user').setDescription('Komu (puste = wszystkim)'))),
  async (i) => {
    const sub = i.options.getSubcommand();
    if (sub === 'kanal') {
      const ch = i.options.getChannel('channel');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.invitesChannelId = ch?.id ?? null; })));
    }
    if (sub === 'min-wiek') {
      const dni = i.options.getInteger('dni');
      return replyV2(i, settingsView(updateGuild(i.guildId, (x) => { x.settings.minAccountDays = dni; })));
    }
    const user = i.options.getUser('user');
    if (sub === 'bonus') {
      const amount = i.options.getInteger('amount');
      return replyV2(i, invitesView(user, updateGuild(i.guildId, (x) => { (x.invites[user.id] ??= emptyInvites()).bonus += amount; })));
    }
    if (sub === 'reset') {
      updateGuild(i.guildId, (x) => { if (user) x.invites[user.id] = emptyInvites(); else x.invites = {}; });
      return replyV2(i, ok(user ? `Zaproszenia ${user} wyzerowane.` : 'Wszystkie zaproszenia wyzerowane.'));
    }
  },
);

async function handleInteraction(i) {
  if (!i.isChatInputCommand() || !i.inGuild()) return;
  const cmd = commands.get(i.commandName);
  if (!cmd) return;
  try {
    await cmd.run(i);
  } catch (err) {
    console.error(`/${i.commandName}:`, err);
    const payload = v2(fail(`Coś poszło nie tak: ${String(err?.message ?? err).slice(0, 300)}`), { ephemeral: true });
    if (i.replied || i.deferred) await i.followUp(payload).catch(() => {});
    else await i.reply(payload).catch(() => {});
  }
}


// ═══ CACHE ZAPROSZEŃ ═══════════════════════════════════════════════════

const inviteCache = new Map();
const vanityCache = new Map();

async function cacheInvites(dg) {
  const invites = await dg.invites.fetch().catch(() => null);
  if (!invites) return null;
  inviteCache.set(dg.id, new Map(invites.map((inv) => [inv.code, { uses: inv.uses ?? 0, inviterId: inv.inviter?.id ?? null }])));
  if (dg.vanityURLCode) {
    const v = await dg.fetchVanityData().catch(() => null);
    if (v) vanityCache.set(dg.id, v.uses);
  }
  return invites;
}

async function findUsedInvite(dg) {
  const before = inviteCache.get(dg.id) ?? new Map();
  const vanityBefore = vanityCache.get(dg.id);
  const invites = await cacheInvites(dg);
  if (!invites) return { unknown: true };
  const used = invites.find((inv) => (inv.uses ?? 0) > (before.get(inv.code)?.uses ?? 0));
  if (used) return { inviterId: used.inviter?.id ?? null, code: used.code };
  // Link jednorazowy znika po użyciu — bierzemy autora z pamięci.
  const gone = [...before.keys()].filter((c) => !invites.has(c));
  if (gone.length === 1) return { code: gone[0], inviterId: before.get(gone[0])?.inviterId ?? null };
  if (vanityBefore != null && (vanityCache.get(dg.id) ?? 0) > vanityBefore) return { vanity: true };
  return { unknown: true };
}


// ═══ ZDARZENIA ══════════════════════════════════════════════════════════

// Discord potrafi wysłać to samo wejście dwa razy — drugie ignorujemy.
const recentJoins = new Map();
function isRepeatedJoin(member) {
  const key = `${member.guild.id}:${member.id}`;
  const last = recentJoins.get(key);
  const now = Date.now();
  recentJoins.set(key, now);
  for (const [k, at] of recentJoins) if (now - at > 120_000) recentJoins.delete(k);
  return last !== undefined && now - last < 120_000;
}

async function sendTo(dg, channelId, payload, what) {
  if (!channelId) return;
  const ch = await dg.channels.fetch(channelId).catch(() => null);
  if (!ch) return console.warn(`${what}: kanał ${channelId} nie istnieje albo bot go nie widzi.`);
  await ch.send(payload).catch((e) => console.error(`${what} nie wysłane:`, e.message));
}

async function onMemberAdd(member) {
  if (member.user.bot || isRepeatedJoin(member)) return;
  const found = await findUsedInvite(member.guild);
  const g = updateGuild(member.guild.id, (x) => applyJoin(x, member.id, found, member.user.createdTimestamp));
  const entry = g.joins[member.id];
  console.log(`➕ ${member.user.tag}: ${found.vanity ? 'vanity' : entry.inviterId ? `zaprosił ${entry.inviterId}${entry.fake ? ' (za młode konto — nie liczy się)' : ''}` : 'nieznane zaproszenie'}`);

  if (g.settings.autoroleId) await member.roles.add(g.settings.autoroleId, 'Autorola').catch((e) => console.error('Autorola:', e.message));
  await sendTo(member.guild, g.settings.welcomeChannelId,
    v2(welcomeView(member, g), { content: `<@${member.id}>`, allowedMentions: { users: [member.id] } }), 'Powitanie');
  await sendTo(member.guild, g.settings.invitesChannelId,
    v2(inviteJoinView(member, g, found), { allowedMentions: { parse: [] } }), 'Info o zaproszeniu');
}

async function onMemberRemove(member) {
  if (member.user.bot) return;
  const g = updateGuild(member.guild.id, (x) => applyLeave(x, member.id));
  await sendTo(member.guild, g.settings.leaveChannelId, v2(leaveView(member, g), { allowedMentions: { parse: [] } }), 'Pożegnanie');
}


// ═══ START ══════════════════════════════════════════════════════════════

const inviteUrl = (id) => `https://discord.com/oauth2/authorize?client_id=${id}&permissions=8&scope=bot+applications.commands`;

async function onReady(c) {
  console.log(`✅ Zalogowano jako ${c.user.tag}`);
  console.log(`🔗 Link zaproszenia bota: ${inviteUrl(c.user.id)}`);
  console.log(`🏠 Serwery: ${c.guilds.cache.map((x) => `${x.name} (${x.id})`).join(', ') || 'brak — zaproś bota linkiem powyżej'}`);
  console.log(`🖼️ ${bannerReport()}`);
  for (const dg of c.guilds.cache.values()) {
    if (!(await cacheInvites(dg))) console.warn(`⚠️ ${dg.name}: bot nie ma uprawnienia „Zarządzanie serwerem” — nie policzy zaproszeń.`);
  }
  const body = [...commands.values()].map((cmd) => cmd.data.toJSON());
  const rest = new REST().setToken(DISCORD_TOKEN);
  try {
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(c.user.id, GUILD_ID), { body });
      console.log(`✅ ${body.length} komend zarejestrowanych na serwerze ${GUILD_ID}`);
    } else {
      await rest.put(Routes.applicationCommands(c.user.id), { body });
      console.log(`✅ ${body.length} komend zarejestrowanych globalnie (mogą pojawić się z opóźnieniem do godziny)`);
    }
  } catch (err) {
    console.error('Rejestracja komend nie powiodła się:', err.message);
  }
}

function start() {
  process.on('unhandledRejection', (e) => console.error('Nieobsłużony błąd:', e?.message ?? e));
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildInvites],
  });
  client.once(Events.ClientReady, onReady);
  client.on(Events.InteractionCreate, handleInteraction);
  client.on(Events.GuildMemberAdd, (m) => onMemberAdd(m).catch(console.error));
  client.on(Events.GuildMemberRemove, (m) => onMemberRemove(m).catch(console.error));
  client.on(Events.InviteCreate, (inv) => inviteCache.get(inv.guild?.id)?.set(inv.code, { uses: inv.uses ?? 0, inviterId: inv.inviter?.id ?? null }));
  client.on(Events.InviteDelete, (inv) => {
    // Nie kasujemy od razu: jednorazowy link znika w chwili wejścia, a autor jest potrzebny w findUsedInvite.
    setTimeout(() => inviteCache.get(inv.guild?.id)?.delete(inv.code), 10_000);
  });
  client.on(Events.GuildCreate, (dg) => cacheInvites(dg).catch(() => {}));
  client.login(DISCORD_TOKEN).catch((err) => {
    if (err?.code === 4014 || /disallowed intents/i.test(String(err?.message))) {
      console.error('❌ Włącz „Server Members Intent” w Developer Portal → Bot. Bez tego powitania i zaproszenia nie działają.');
    } else console.error('❌ Logowanie nie powiodło się:', err.message);
    process.exit(1);
  });
}


// ═══ SPRAWDZENIE OFFLINE (node index.js --check) ═══════════════════════

function selfTest() {
  const assert = (cond, msg) => { if (!cond) { console.error(`❌ ${msg}`); process.exit(1); } };
  const now = Date.now();
  const g = defaultGuild();
  const old = now - 400 * DAY_MS;
  const young = now - 5 * DAY_MS;

  applyJoin(g, 'a', { inviterId: 'X' }, old, now);
  assert(inviteTotal(g.invites.X) === 1, 'stare konto liczy się');
  applyJoin(g, 'b', { inviterId: 'X' }, young, now);
  assert(inviteTotal(g.invites.X) === 1 && g.invites.X.fake === 1, 'konto 5 dni nie liczy się');
  applyJoin(g, 'c', { inviterId: 'X' }, now - 29 * DAY_MS, now);
  assert(inviteTotal(g.invites.X) === 1, 'konto 29 dni nie liczy się');
  applyJoin(g, 'd', { inviterId: 'X' }, now - 31 * DAY_MS, now);
  assert(inviteTotal(g.invites.X) === 2, 'konto 31 dni liczy się');
  applyLeave(g, 'a');
  assert(inviteTotal(g.invites.X) === 1, 'wyjście odejmuje');
  applyLeave(g, 'a');
  assert(inviteTotal(g.invites.X) === 1, 'podwójne wyjście nie odejmuje drugi raz');
  applyLeave(g, 'b');
  assert(inviteTotal(g.invites.X) === 1 && g.invites.X.left === 1, 'wyjście za młodego konta nic nie zmienia');
  applyJoin(g, 'a', { inviterId: 'X' }, old, now);
  assert(inviteTotal(g.invites.X) === 2 && g.invites.X.regular === 2 && g.invites.X.left === 0, 'powrót nie nabija licznika');
  for (let n = 0; n < 5; n++) { applyLeave(g, 'd'); applyJoin(g, 'd', { inviterId: 'X' }, old, now); }
  assert(inviteTotal(g.invites.X) === 2, 'wychodzenie i wchodzenie w kółko nie nabija licznika');
  applyJoin(g, 'a', { inviterId: 'Y' }, old, now);
  assert(inviteTotal(g.invites.X) === 1 && inviteTotal(g.invites.Y) === 1, 'powrót z innego linku przenosi zaproszenie');
  applyJoin(g, 'self', { inviterId: 'self' }, old, now);
  assert(!g.invites.self, 'własny link się nie liczy');
  g.settings.minAccountDays = 0;
  applyJoin(g, 'e', { inviterId: 'Z' }, now - DAY_MS, now);
  assert(inviteTotal(g.invites.Z) === 1, 'min-wiek 0 = liczy się każde konto');
  g.settings.minAccountDays = 30;

  // Panele: walidacja w discord.js i limit 4000 znaków.
  const fakeGuild = { id: '1', memberCount: 123, vanityURLCode: null };
  const fakeUser = { id: 'b', username: 'tester', tag: 'tester', createdTimestamp: young, toString: () => '<@b>' };
  const member = { id: 'b', user: fakeUser, guild: fakeGuild, toString: () => '<@b>' };
  const views = [
    welcomeView(member, g), leaveView(member, g), inviteJoinView(member, g, { inviterId: 'X' }),
    invitesView(fakeUser, g), invitesRanking(g), settingsView(g), ok('test'), fail('test'),
  ];
  for (const v of views) {
    const json = v.toJSON();
    const chars = JSON.stringify(json).match(/"content":"((?:[^"\\]|\\.)*)"/g)?.join('').length ?? 0;
    assert(chars <= 4000, `panel w limicie 4000 znaków (${chars})`);
  }
  for (const cmd of commands.values()) cmd.data.toJSON();
  console.log(`✅ Logika zaproszeń, ${views.length} paneli i ${commands.size} komend przeszło sprawdzenie. ${bannerReport()}.`);
}

if (process.argv.includes('--check')) { selfTest(); process.exit(0); }

const configFile = join(__dirname, 'config.json');
const fileConfig = existsSync(configFile) ? JSON.parse(readFileSync(configFile, 'utf8')) : {};
const DISCORD_TOKEN = process.env.DISCORD_TOKEN || fileConfig.token;
const GUILD_ID = process.env.GUILD_ID || fileConfig.guildId;
if (!DISCORD_TOKEN || DISCORD_TOKEN === 'TUTAJ_WKLEJ_TOKEN') {
  console.error('Brak tokena. Wpisz go w config.json w polu "token" (albo ustaw DISCORD_TOKEN w .env).');
  process.exit(1);
}

start();
