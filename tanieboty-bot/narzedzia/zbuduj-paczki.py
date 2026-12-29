#!/usr/bin/env python3
"""Buduje paczki/exchange.zip i paczki/mcshop.zip z kodu botów, bez marki, ID i linków poprzednich klientów.

Użycie: python3 narzedzia/zbuduj-paczki.py <folder z exchange-bot/ i watershop-bot/>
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
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    console.error(`❌ Błąd w config.json: ${err.message}`);
    console.error('   Sprawdź, czy każda wartość jest w cudzysłowie "…" i czy między polami są przecinki.');
    process.exit(1);
  }
})();
const cfgText = (key, fallback) => String(clientConfig[key] ?? '').trim() || fallback;
const cfgList = (key, fallback) => (Array.isArray(clientConfig[key]) && clientConfig[key].length ? clientConfig[key] : fallback);
'''


def rep(s, a, b, n=1):
    if s.count(a) != n:
        sys.exit(f'Podmiana trafia {s.count(a)} razy zamiast {n}: {a[:90]!r}')
    return s.replace(a, b)


def sub(s, pat, b, n=1, flags=re.S):
    out, k = re.subn(pat, lambda m: b, s, flags=flags)
    if k != n:
        sys.exit(f'Wzorzec trafia {k} razy zamiast {n}: {pat[:90]!r}')
    return out


def plain_dashes(s):
    return s.replace('—', '-').replace('–', '-')


def exchange(d):
    p = os.path.join(d, 'index.js')
    s = open(p).read()
    s = rep(s, '// ═══ KONFIGURACJA ═', CONFIG.strip() + '\n\n// ═══ KONFIGURACJA ═')
    s = rep(s, "  name: 'CompV2 Exchange',\n  emoji: '💱',\n  tagline: 'Najszybszy i najbezpieczniejszy exchange na Discordzie',\n  footer: '💱 CompV2 Exchange • ⚡ Szybko • 🔒 Bezpiecznie • 🕐 24/7',",
            "  name: cfgText('nazwa', 'Exchange'),\n  emoji: cfgText('emoji', '💱'),\n  tagline: cfgText('haslo', 'Szybka i bezpieczna wymiana na Discordzie'),\n  get footer() { return `${this.emoji} ${this.name} • ⚡ Szybko • 🔒 Bezpiecznie`; },")
    s = s.replace('CompV2 Exchange', 'Exchange')
    s = sub(s, r"const configFile = [^\n]+\nconst fileConfig = [^\n]+", 'const fileConfig = clientConfig;')
    open(p, 'w').write(plain_dashes(s))


def mcshop(d):
    p = os.path.join(d, 'index.js')
    s = open(p).read()
    s = rep(s, '// ═══ KONFIGURACJA MARKI ═', CONFIG.strip() + '\n\n// ═══ KONFIGURACJA MARKI ═')
    s = rep(s, "  name: 'Water Shop™',\n  titleEmoji: '🌊',\n  vanityFallback: 'watershop',",
            "  name: cfgText('nazwa', 'Mój Sklep'),\n  titleEmoji: cfgText('emoji', '🛒'),\n  // Końcówka stałego linku serwera (.gg/…), np. do dropu za status.\n  vanityFallback: cfgText('link', 'twoj-link').replace(/^.*\\//, ''),")
    # Pełny dostęp dla wpisanej na stałe osoby: w paczce klienta nie może go być.
    s = sub(s, r"/\*\* Osoby z pełnym dostępem[^\n]*\nconst SUPER_IDS = [^\n]*\n", '')
    s = rep(s, "SUPER_IDS.has(member.id) || member.permissions", "member.permissions")
    s = rep(s, "SUPER_IDS.has(member.id) || member.guild", "member.guild")
    s = sub(s, r"  for \(const id of SUPER_IDS\)[^\n]*\n", '')
    s = sub(s, r"    \.\.\.\[\.\.\.SUPER_IDS\][^\n]*\n", '')
    # Emotki z cudzych serwerów.
    s = sub(s, r"const SERVER_EMOJI = \{.*?\n\};", 'const SERVER_EMOJI = {};')
    s = sub(s, r"const EXT_EMOJI = [^\n]*", "const EXT_EMOJI = { footer: brand.titleEmoji, ana: '💎' };")
    s = sub(s, r"  arrow: '<a:[^\n]*", "  arrow: cfgText('strzalka', '➜'), // przed wierszami, może być '<a:nazwa:id>'")
    s = sub(s, r"  tak: '<a:[^\n]*", "  tak: '✅',")
    s = sub(s, r"  nie: '<a:[^\n]*", "  nie: '❌',")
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
    # Marka w tekstach.
    s = rep(s, "'## ```🌊 ︲ WATER SHOP × REGULAMIN SPRZEDAWCÓW```'", "`## \\`\\`\\`${brand.titleEmoji} ︲ ${brand.name.toUpperCase()} × REGULAMIN SPRZEDAWCÓW\\`\\`\\``")
    s = rep(s, "︲ © 2026 Watɛr shop™`", "︲ © ${new Date().getFullYear()} ${brand.name}`")
    s = rep(s, " *(krowy płacą 100 zł)*", '')
    s = sub(s, r"  console\.log\('🧩 Wersja bota:[^\n]*", "  console.log('🧩 Bot MC Shop, wersja @WERSJA@');".replace('@WERSJA@', VERSION['mcshop']))
    s = re.sub(r" ?\(jak (?:w PLN Exchange|na plnexchange|na tanieboty)\)", '', s)
    s = rep(s, ' (jak „WARN WYSTAWIONY” na plnexchange)', '')
    # Testy: marka domyślna i brak linku na stałe.
    s = rep(s, "weryfikacjaView(g, VERIFY_LINKS['1389316452305211444'])", "weryfikacjaView(g, 'https://example.com/weryfikacja')")
    s = sub(s, r"  \{\n    const link = VERIFY_LINKS\[.*?\n  \}\n", """  {
    const has = (v, t) => JSON.stringify(v.toJSON()).includes(t);
    assert(has(weryfikacjaView(g, 'https://example.com/w'), 'https://example.com/w') && has(weryfikacjaView(g, null), 'weryf:go'), 'weryfikacja: link albo przycisk');
  }
""")
    s = rep(s, "DROP_STATUS_RE.test('sklep .gg/watershop') && DROP_STATUS_RE.test('discord.gg/WaterShop') && !DROP_STATUS_RE.test('gg/watershopx')",
            "DROP_STATUS_RE.test(`sklep .gg/${brand.vanityFallback}`) && DROP_STATUS_RE.test(`discord.gg/${brand.vanityFallback.toUpperCase()}`) && !DROP_STATUS_RE.test(`.gg/${brand.vanityFallback}x`)")
    s = s.replace("isTakEmoji({ id: '1436422962680168622', name: 'watershopCHECKMARK' })", "isTakEmoji({ name: 'sklepCHECKMARK' })")
    s = s.replace("id: '1479587846221463754', name: 'watershopNIE'", "name: 'sklepNIE'")
    s = s.replace(" && nv.includes('<:gg:1540157490115776652>') && nv.includes('Minestar_Logo')", '')
    s = rep(s, """ && ss.includes('"name":"gg"') && ss.includes('Minestar_Logo_V2_ac79ccf6d3') && /"label":"STRYCHAMC LIFESTEAL","value":"strychamc-lifesteal","emoji"/.test(ss) && ss.includes('"name":"pyk"') && ss.includes('"name":"DONUT"')""", " && ss.includes('STRYCHAMC LIFESTEAL')")
    s = s.replace("🌊 ・ Water Shop™", '🛒 ・ Mój Sklep').replace('Water Shop™', 'Mój Sklep').replace('WATER SHOP', 'SKLEP').replace('watershop', 'sklep').replace('WaterShop', 'sklep').replace('Watershop', 'Sklep')
    s = sub(s, r"const configFile = [^\n]+\nconst fileConfig = [^\n]+", 'const fileConfig = clientConfig;')
    open(p, 'w').write(plain_dashes(s))
    shutil.rmtree(os.path.join(d, 'banery'))
    os.makedirs(os.path.join(d, 'banery'))
    for f in os.listdir(os.path.join(d, 'emotki')):
        os.rename(os.path.join(d, 'emotki', f), os.path.join(d, 'emotki', f.replace('watershop', 'sklep')))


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
| `emoji` | emoji w tytułach (zwykłe, np. 💎) |
'''
README_END = '''
## Dane i aktualizacje

Baza bota jest w folderze `data/`. Aktualizacja podmienia `index.js`, a `config.json` i `data/` zostawia. Zmiany zrobione ręcznie w `index.js` przepadną przy aktualizacji, dlatego ustawiaj bota komendami i w `config.json`.
'''
READMES = {
    'exchange': '# Bot Exchange\n' + README_COMMON + "| `haslo` | zdanie pod nazwą w panelu |\n" + '''
## Pierwsze kroki na serwerze

1. `/setup kategoria: staff: logi:` - kategoria ticketów, rola obsługi i kanał logów.
2. `/panel` - wysyła panel ticketów.
3. `/kurs ustaw od: do: prowizja:` - Twoje prowizje, `/kurs minimum` - najniższa prowizja.
4. `/prowizje` - panel z listą prowizji.
5. `/powitania ustaw` - powitania i pożegnania.
''' + README_END,
    'mcshop': '# Bot MC Shop\n' + README_COMMON + '''| `link` | końcówka Twojego stałego linku `.gg/…`, potrzebna do dropu za status |
| `strzalka` | znak przed wierszami, może być własne emoji `<a:nazwa:id>` |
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

## Banery

Wrzuć obrazki do folderu `banery/`: witamy, zaproszenia, konkurs, czy-legit, cenniki, kalkulator, regulamin, weryfikacja, tickety, sprzedaj, metody, kolo-fortuny, drop, nagrody (`.png`, `.jpg` albo `.gif`). Bez pliku panel wysyła się bez obrazka.
''' + README_END,
}
VERSION = {k: json.load(open(os.path.join(OUT, f'{k}.json')))['wersja'] for k in ('exchange', 'mcshop')}
# Nic z tych rzeczy nie może trafić do klientów.
FORBIDDEN = re.compile(r'water ?shop|watɛr|SUPER_IDS|plnexchange|pln exchange|CompV2|tanieboty\.xyz|[—–]', re.I)
# ID użyte tylko w testach (zmyślone), nie wskazują na żaden prawdziwy serwer.
TEST_IDS = {'123456789012345678', '1478121224277197005'}

for name, folder, fn in [('exchange', 'exchange-bot', exchange), ('mcshop', 'watershop-bot', mcshop)]:
    with tempfile.TemporaryDirectory() as tmp:
        d = os.path.join(tmp, name)
        shutil.copytree(os.path.join(SRC, folder), d, ignore=shutil.ignore_patterns('node_modules', 'data', 'config.json', '.env', 'package-lock.json'))
        fn(d)
        pkg = json.load(open(os.path.join(d, 'package.json')))
        pkg.update(name=f'bot-{name}', version=VERSION[name], description=f'Bot {name}', private=True)
        pkg.pop('license', None)
        if 'discord-html-transcripts' in pkg['dependencies']:
            pkg['dependencies']['discord-html-transcripts'] = '3.2.0'  # 3.3.0 jest zepsute
        pkg['overrides'] = {'undici': '^6.29.2', 'ws': '^8.23.4'}
        json.dump(pkg, open(os.path.join(d, 'package.json'), 'w'), indent=2, ensure_ascii=False)
        open(os.path.join(d, 'README.md'), 'w').write(READMES[name])
        for extra in ('config.example.json', '.env.example', '.gitignore'):
            if os.path.exists(os.path.join(d, extra)):
                os.remove(os.path.join(d, extra))
        subprocess.run(['npm', 'install', '--omit=dev', '--no-fund'], cwd=d, check=True)
        subprocess.run(['npm', 'audit', '--omit=dev'], cwd=d)
        subprocess.run(['node', 'index.js', '--check'], cwd=d, check=True)
        files = []
        for root, dirs, names in os.walk(d):
            dirs[:] = sorted(x for x in dirs if x not in ('node_modules', 'data'))
            files += [os.path.join(root, n) for n in sorted(names)]
        for f in files:
            if FORBIDDEN.search(os.path.basename(f)):
                sys.exit(f'Zakazana nazwa pliku: {f}')
            if f.endswith(('.js', '.json', '.md')) and not f.endswith('package-lock.json'):
                text = open(f).read()
                bad = FORBIDDEN.search(text)
                ids = set(re.findall(r'(?<!\d)\d{17,20}(?!\d)', text)) - TEST_IDS
                if bad or ids:
                    sys.exit(f'{os.path.basename(f)}: zostało {bad and bad[0]} {ids}')
        target = os.path.join(OUT, f'{name}.zip')
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
            for f in files:
                info = zipfile.ZipInfo(os.path.relpath(f, d), DATE)
                info.compress_type, info.external_attr = zipfile.ZIP_DEFLATED, 0o644 << 16
                z.writestr(info, open(f, 'rb').read())
        print(f'✅ {target}: {len(files)} plików, {os.path.getsize(target) // 1024} KB')
