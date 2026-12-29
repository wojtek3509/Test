#!/usr/bin/env python3
"""Porównuje gotowe paczki (zip) z pełnym kodem botów: komendy, podkomendy, opcje, uprawnienia, eventy, handlery,
przyciski, okienka, funkcje, zapis danych, zależności i pliki. Każda różnica musi być na liście ZAMIERZONE.

Użycie: python3 narzedzia/porownaj-paczki.py <folder z plnexchange/ i watershop-bot/>
"""
import json, os, re, shutil, subprocess, sys, tempfile, zipfile

SRC = os.path.abspath(sys.argv[1])
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'paczki')
CHECK = re.compile(r"^if \(process\.argv\.includes\('--check'\)\)", re.M)
DUMP = """if (process.argv.includes('--spis')) {
  const list = [...commands.values()].map((c) => JSON.parse(JSON.stringify(c.data.toJSON(), (k, v) => (typeof v === 'bigint' ? String(v) : v))));
  console.log('SPIS' + JSON.stringify(list));
  process.exit(0);
}
"""

# Różnice, które mają być (paczki są dla innych osób). Każda inna zatrzymuje skrypt.
GRAFIKI = r'(banery|emotki)/.*\.(png|jpe?g|gif|webp|gitkeep)'
# Exchange: kanały i role są tylko z /setup, więc nie ma szukania po nazwie ani tworzenia ról (tabela SETUP_FIELDS).
ZAMIERZONE = {
    'exchange': {'komendy': r'kwota-klienta stara-topka', 'funkcje': r'importOldTop|detectBackupBot|ensureRole|mutedRole|verifiedRoleId',
                 'handlery przycisków, list i okienek': r'kanaly', 'adresy API': r'https://vaultcord\.win/', 'pliki': GRAFIKI},
    'mcshop': {'pliki': GRAFIKI},
}


def commands_of(folder):
    """Komendy tak, jak bot rejestruje je w Discordzie."""
    file = os.path.join(folder, 'index.js')
    s = open(file).read()
    m = CHECK.search(s)
    dump = os.path.join(folder, 'spis.mjs')
    open(dump, 'w').write(s[:m.start()] + DUMP + s[m.start():])
    r = subprocess.run(['node', 'spis.mjs', '--spis'], cwd=folder, capture_output=True, text=True)
    os.remove(dump)
    line = next((x for x in r.stdout.splitlines() if x.startswith('SPIS')), None)
    if not line:
        sys.exit(f'Spis komend nie działa: {r.stdout[-500:]}{r.stderr[-1500:]}')
    return json.loads(line[4:])


def flat(cmd, path=()):
    """komenda → podkomendy i opcje z typem, wymaganiem, zakresem i wyborami (bez opisów)."""
    path = (*path, cmd['name'])
    keep = {k: cmd[k] for k in ('type', 'required', 'min_value', 'max_value', 'min_length', 'max_length', 'channel_types', 'autocomplete', 'default_member_permissions', 'dm_permission') if cmd.get(k) is not None}
    if 'choices' in cmd:
        keep['choices'] = [c['value'] for c in cmd['choices']]
    out = {' '.join(path): keep}
    for o in cmd.get('options') or []:
        out.update(flat(o, path))
    return out


def static(folder):
    s = open(os.path.join(folder, 'index.js')).read()
    live = s[:s.index('// ═══ SPRAWDZENIE OFFLINE')] + s[CHECK.search(s).start():]
    code = re.sub(r'^\s*//[^\n]*', '', live, flags=re.M)
    find = lambda pat: sorted(set(re.findall(pat, code)))
    pkg = json.load(open(os.path.join(folder, 'package.json')))
    files = []
    for root, dirs, names in os.walk(folder):
        dirs[:] = [x for x in dirs if x not in ('node_modules', 'data', '.git', '.claude')]
        files += [os.path.relpath(os.path.join(root, n), folder) for n in names]
    return {
        'eventy': find(r'\.(?:on|once)\((Events\.\w+)'),
        'intenty i partiale': find(r'\b((?:GatewayIntentBits|Partials)\.\w+)'),
        'handlery przycisków, list i okienek': find(r"\b(?:ns|action|kind|customId|typ|type|sub|id)\s*===\s*'([^']+)'") + find(r"\.startsWith\('([^']+)'\)") + find(r"case '([^']+)'"),
        'przyciski, listy i okienka': find(r"setCustomId\([`']([^`'$]+)"),
        'funkcje': find(r'\bfunction\*?\s+(\w+)') + find(r'^const (\w+) = (?:async )?\([^)]*\) =>') ,
        'timery': [f"{x} × {len(re.findall(re.escape(x), code))}" for x in find(r'(setInterval\([^;]{0,60})')],
        'ustawienia serwera': find(r'\bsettings\??\.(\w+)'),
        'pliki bazy': find(r"\['([\w-]+\.json)'"),
        'adresy API': find(r"(https://[\w.-]+/[\w/.-]*)"),
        'zależności': sorted(pkg['dependencies']),
        'skrypty npm': sorted(pkg.get('scripts', {})),
        'pliki': sorted(files),
    }


total = {}
for name, folder in [('exchange', 'plnexchange'), ('mcshop', 'watershop-bot')]:
    with tempfile.TemporaryDirectory() as tmp:
        a, b = os.path.join(tmp, 'oryginal'), os.path.join(tmp, 'paczka')
        shutil.copytree(os.path.join(SRC, folder), a, ignore=shutil.ignore_patterns('node_modules', 'data', '.git', 'config.json', '.env'))
        with zipfile.ZipFile(os.path.join(OUT, f'{name}.zip')) as z:
            z.extractall(b)
        subprocess.run(['npm', 'ci', '--omit=dev', '--no-fund', '--no-audit', '--silent'], cwd=b, check=True)
        os.symlink(os.path.join(b, 'node_modules'), os.path.join(a, 'node_modules'))
        ca, cb = commands_of(a), commands_of(b)
        fa, fb = {}, {}
        for c in ca: fa.update(flat(c))
        for c in cb: fb.update(flat(c))
        os.remove(os.path.join(a, 'node_modules'))
        problems, meant = [], []
        def report(kind, old, new):
            old, new = set(old), set(new)
            miss, extra = sorted(old - new), sorted(new - old)
            print(f'{kind}: {len(old & new)}/{len(old)}' + (f', nowe: {len(extra)}' if extra else ''))
            allowed = ZAMIERZONE[name].get(kind)
            for x in miss:
                (meant if allowed and re.fullmatch(allowed, x) else problems).append(f'{kind}: {x}')
            return extra
        print(f'\n═══ {name} ═══')
        report('komendy', [c['name'] for c in ca], [c['name'] for c in cb])
        subs = lambda cs: [f"{c['name']} {o['name']}" for c in cs for o in c.get('options') or [] if o['type'] in (1, 2)]
        extra = report('podkomendy', set(subs(ca)) - {x for x in subs(ca) if re.fullmatch(ZAMIERZONE[name].get('komendy', '$^'), x)}, subs(cb))
        if extra:
            print('   nowe:', ', '.join(f'/{x}' for x in extra))
        gone = [x for x in subs(ca) if x not in subs(cb)]
        meant += [f'podkomenda: /{x}' for x in gone if re.fullmatch(ZAMIERZONE[name].get('komendy', '$^'), x)]
        options = lambda f, cs: {k for k in f if k not in subs(cs) and ' ' in k}
        report('opcje komend', options(fa, ca), options(fb, cb))
        for k in fa:
            if k not in fb or fa[k] == fb[k]:
                continue
            ca2, cb2 = fa[k].get('choices') or [], fb[k].get('choices') or []
            if {**fa[k], 'choices': 0} == {**fb[k], 'choices': 0} and set(ca2) <= set(cb2):  # ten sam wybór, tylko z nowymi pozycjami
                print(f"   /{k}: wybory {len(ca2)}/{len(ca2)}, nowe: {', '.join(x for x in cb2 if x not in ca2)}")
            else:
                problems.append(f'inne ustawienia: /{k}: {fa[k]} → {fb[k]}')
        sa, sb = static(a), static(b)
        for kind in sa:
            report(kind, sa[kind], sb[kind])
        graphics = [x for x in meant if x.startswith('pliki: ')]
        print('usunięte celowo:', '; '.join([x for x in meant if x not in graphics] + ([f'grafiki i emotki: {len(graphics)} plików'] if graphics else [])))
        print('\n'.join(f'⚠️ {x}' for x in problems) or '✅ żadnych niezamierzonych braków')
        total[name] = len(problems)
sys.exit(1 if any(total.values()) else 0)
