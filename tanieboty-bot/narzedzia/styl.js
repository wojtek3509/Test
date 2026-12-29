// ═══ WYGLĄD PANELI ═════════════════════════════════════════════════════
// Każda wiadomość bota dostaje wspólny wygląd tuż przed wysłaniem do Discorda:
//   na kanale           → duży nagłówek w ramce,
//   tylko dla Ciebie    → mały nagłówek w ramce,
//   linie między częściami (nagłówek | treść | menu i przyciski | baner | stopka) i stopka „© rok nazwa × panel”.
// config.json: "czcionka": "zwykla" wyłącza ozdobne litery w nagłówkach.
const SMALL_CAPS = {
  A: 'ᴀ', B: 'ʙ', C: 'ᴄ', D: 'ᴅ', E: 'ᴇ', F: 'ꜰ', G: 'ɢ', H: 'ʜ', I: 'ɪ', J: 'ᴊ', K: 'ᴋ', L: 'ʟ', M: 'ᴍ', N: 'ɴ', O: 'ᴏ', P: 'ᴘ', Q: 'ǫ', R: 'ʀ', S: 's',
  T: 'ᴛ', U: 'ᴜ', V: 'ᴠ', W: 'ᴡ', X: 'x', Y: 'ʏ', Z: 'ᴢ', Ł: 'ᴌ', Ó: 'ó', Ś: 'ś', Ć: 'ć', Ź: 'ź', Ż: 'ż', Ń: 'ń', Ą: 'ą', Ę: 'ę',
};
const PLAIN_TITLES = cfgText('czcionka', 'ozdobna').toLowerCase().startsWith('zwyk');
const fancyText = (s) => (PLAIN_TITLES ? s : [...s.toLocaleUpperCase('pl-PL')].map((ch) => SMALL_CAPS[ch] ?? ch).join(''));
const TITLE_LINE = /^(#{1,3} )?(\*\*)?```([^`\n]+)```(\*\*)?(?:\n+|$)/;
const LEADING_EMOJI = /^((?:\p{Regional_Indicator}{2}|[\p{Extended_Pictographic}\p{Emoji_Presentation}][\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]*))?\s*[︲・|]?\s*(.*)$/u;
const FOOTER_LINE = /^-# .*(?:・ \d{4}|© \d{4}[^\n]*)$/;
const ROW_SIGN = /^((?:> )?(?:### |-# )?)(<a?:\w+:\d+>|[^\s\w*`_<#@[\](){}.,:;'"„”!?/\\+=-]{1,12}) × /gmu;
const SHORT_NAMES = /(?<!\p{L})(?:kyc|qr|lc|dm|id|blik|psc|vcc|ltc|btc|eth|usdt|usdc|trx|xmr|txid|mc|smp)(?!\p{L})/gu;
const panelNames = new Map(); // nagłówek ozdobny → zwykły tekst (do stopki)

/** „💱 EXCHANGE × KONKURS” → emoji, tekst nagłówka i nazwa panelu do stopki. */
function parseTitle(inner) {
  const [, emoji, raw] = LEADING_EMOJI.exec(inner.trim());
  const text = panelNames.get(raw) ?? raw;
  const fancy = fancyText(text);
  if (panelNames.size < 5000) panelNames.set(fancy, text);
  const panel = text.split(' × ').slice(1).join(' × ').toLocaleLowerCase('pl-PL').replace(SHORT_NAMES, (x) => x.toUpperCase());
  return { head: `${emoji ? `${emoji} ︲ ` : ''}${fancy}`, panel: panel && panel[0].toLocaleUpperCase('pl-PL') + panel.slice(1) };
}
/** „## NAZWA × BLIK 📱” (nagłówek bez ramki) → taki sam zapis, jak w pozostałych panelach. */
function boxPlainTitle(content) {
  const m = /^(#{1,2} )([^`\n]+)(\n|$)/.exec(content);
  if (!m || !m[2].toLocaleUpperCase('pl-PL').startsWith(`${brand.name.toLocaleUpperCase('pl-PL')} × `)) return content;
  const [, text, , emoji] = /^(.*?)( (<a?:\w+:\d+>|[^\s\w]+))?$/u.exec(m[2]);
  return `${m[1]}\`\`\`${emoji && !emoji.startsWith('<') ? `${emoji} ` : ''}${text}\`\`\`${m[3]}${content.slice(m[0].length)}`;
}
const titleBox = (head, prefix) => `${prefix}\`\`\`${head}\`\`\``;
const NOTICE_NAMES = [[() => [emojis.yes, emojis.like, '✅', '👍'], '✅', 'Gotowe'], [() => [emojis.no, '❌', '🚫'], '❌', 'Błąd']];
const styleLine = (divider) => ({ type: 14, divider, spacing: 1 });
const styleCount = (list) => list.reduce((n, x) => n + 1 + styleCount(x.components ?? []) + (x.accessory ? 1 : 0), 0);
const styleChars = (list) => list.reduce((n, x) => n + (x.type === 10 ? x.content.length : 0) + styleChars(x.components ?? []), 0);

/** Jeden panel (kontener) w docelowym wyglądzie. size: '# ' na kanale, '## ' w logach, '' tylko dla jednej osoby. */
function styleContainer(box, size) {
  const small = size === '';
  let list = (box.components ?? []).map((x) => ({ ...x }));
  const texts = (x) => (x.type === 10 ? [x] : x.type === 9 ? (x.components = x.components.map((t) => ({ ...t }))) : []);
  let panel = '';

  // Nagłówek (też obok avatara). Tekst w tym samym polu, co nagłówek, idzie pod linię.
  const head = list.length ? texts(list[0])[0] : null;
  if (head) head.content = boxPlainTitle(head.content);
  const m = head && TITLE_LINE.exec(head.content);
  let titled = Boolean(m);
  if (m) {
    const t = parseTitle(m[3]);
    panel = t.panel;
    const rest = head.content.slice(m[0].length).trim();
    head.content = titleBox(t.head, size);
    if (rest) {
      if (list[0].type === 9) list[0].components.splice(1, 0, { type: 10, content: rest });
      else list.splice(1, 0, { type: 10, content: rest });
    }
  } else if (small && head && list[0].type === 10 && /^(### |> )/.test(head.content)) {
    // Krótka odpowiedź (gotowe / błąd) bez nagłówka.
    const [, emoji, name] = NOTICE_NAMES.find(([signs]) => signs().some((s) => s && head.content.replace(/^(### |> )/, '').startsWith(s))) ?? [null, 'ℹ️', 'Informacja'];
    const t = parseTitle(`${emoji} ${brand.name} × ${name}`);
    panel = t.panel;
    titled = true;
    list.unshift({ type: 10, content: titleBox(t.head, size) });
  }

  list.forEach((x, n) => texts(x).forEach((t, k) => {
    if (titled && n === 0 && k === 0) return;
    const extra = TITLE_LINE.exec(t.content); // kolejne nagłówki w tym samym panelu
    if (extra) t.content = `${titleBox(parseTitle(extra[3]).head, small ? '' : (extra[1] ?? ''))}\n${t.content.slice(extra[0].length)}`.trim();
    t.content = t.content.replace(ROW_SIGN, '$1$2 ︲ ');
  }));

  // Stopka: „💱 © 2026 Nazwa × Panel” (dopisek panelu, np. data, zostaje).
  const last = list.at(-1);
  if (last?.type === 10 && FOOTER_LINE.test(last.content)) {
    if (!last.content.includes('©')) last.content = `-# ${brand.titleEmoji} © ${new Date().getFullYear()} ${brand.name}`;
    if (panel && !last.content.includes(' × ')) last.content = last.content.replace(/^(-# .*?© \d{4} [^・]*?)(?= ・|$)/, `$1 × ${panel}`);
  } else if (titled) list.push({ type: 10, content: `-# ${brand.titleEmoji} © ${new Date().getFullYear()} ${brand.name}${panel ? ` × ${panel}` : ''}` });

  // Linie: jedna między różnymi częściami, odstęp bez linii między blokami tekstu.
  const kind = (x, n, all) => (x.type === 14 ? 'sep' : n === 0 && titled ? 'title' : x === all.at(-1) && titled ? 'footer' : x.type === 1 ? 'actions' : x.type === 12 ? 'media' : x.type === 13 ? 'file' : 'text');
  const kinds = new Map(list.map((x, n) => [x, kind(x, n, list)]));
  let room = 38 - styleCount(list.filter((x) => x.type !== 14));
  const out = [];
  let line = null; // linia postawiona przez autora panelu
  for (const x of list) {
    if (kinds.get(x) === 'sep') { line = x; continue; }
    const prev = out.at(-1);
    if (prev) {
      const same = kinds.get(prev) === kinds.get(x);
      const sep = !same ? styleLine(true) : line ? styleLine(line.divider !== false) : kinds.get(x) === 'text' ? styleLine(false) : null;
      if (sep && room > 0 && (sep.divider || room > 6)) { out.push(sep); room--; }
    }
    out.push(x);
    line = null;
  }
  return { ...box, components: out };
}
/** Wszystkie panele wiadomości; gdyby po zmianach przekroczyły limit Discorda (4000 znaków), zostają bez zmian. */
function styleComponents(components, size) {
  const styled = components.map((x) => (x?.type === 17 ? styleContainer(x, size) : x));
  return styleChars(styled) > 4000 || styleCount(styled) > 40 ? components : styled;
}

// Odpowiedzi widoczne tylko dla jednej osoby: zapamiętujemy interakcję, bo późniejsza edycja nie mówi, że jest prywatna.
const privateReplies = new Map();
function markPrivate(token, on = true) {
  if (!on) return void privateReplies.delete(token);
  if (privateReplies.size > 500) for (const [t, at] of privateReplies) if (Date.now() - at > 16 * 60_000) privateReplies.delete(t);
  privateReplies.set(token, Date.now());
}
function styleRequest(options) {
  const { body, fullRoute = '', method } = options;
  if (!body || typeof body !== 'object') return options;
  const callback = /^\/interactions\/\d+\/([^/?]+)\/callback/.exec(fullRoute);
  if (callback) {
    const flagged = Boolean((body.data?.flags ?? 0) & 64);
    if (body.type === 4 || body.type === 5) markPrivate(callback[1], flagged);
    if (!Array.isArray(body.data?.components) || (body.type !== 4 && body.type !== 7)) return options;
    return { ...options, body: { ...body, data: { ...body.data, components: styleComponents(body.data.components, privateReplies.has(callback[1]) ? '' : '# ') } } };
  }
  if (!Array.isArray(body.components)) return options;
  const hook = /^\/webhooks\/\d+\/([^/?]+)/.exec(fullRoute);
  const channel = /^\/channels\/(\d+)\/messages/.exec(fullRoute);
  if (!hook && !channel) return options;
  const isPrivate = hook && (method === 'POST' ? Boolean((body.flags ?? 0) & 64) : privateReplies.has(hook[1]));
  return { ...options, body: { ...body, components: styleComponents(body.components, isPrivate ? '' : channel && isLogChannel(channel[1]) ? '## ' : '# ') } };
}
function styleRequests(rest) {
  const send = rest.request.bind(rest);
  rest.request = (options) => {
    let styled = options;
    try { styled = styleRequest(options); } catch (e) { console.error('Wygląd panelu:', e.message); }
    return send(styled);
  };
}

