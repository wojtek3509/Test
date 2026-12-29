#!/usr/bin/env bash
# Strona botów weryfikacji pod Twoją domeną z https (nginx + Let's Encrypt).
# Uruchom na VPS-ie, na którym działa nginx:
#   sudo bash weryfikacja-https.sh weryfikacja.tanieboty.xyz PORT
# PORT = port serwera TanieBoty z panelu (zakładka Network). Skrypt można uruchomić ponownie, klucz zostaje ten sam.
# Nie rusza innych stron w nginx. Gdy coś pójdzie nie tak, przywraca poprzedni plik.
set -euo pipefail

stop() { echo; echo "❌ $1"; exit 1; }
DOMENA="${1:-}"; PORT="${2:-}"; HOST="${3:-}"
[ "$(id -u)" = 0 ] || stop "Uruchom z sudo."
[[ "$DOMENA" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || stop "Podaj domenę małymi literami, np. weryfikacja.tanieboty.xyz"
[[ "$PORT" =~ ^[0-9]{2,5}$ ]] && [ "$PORT" -le 65535 ] || stop "Podaj port z panelu, np. 25565"
[[ -z "$HOST" || "$HOST" =~ ^[a-zA-Z0-9.-]+$ ]] || stop "Zły adres serwera bota."
command -v nginx >/dev/null || stop "Nie ma tu nginx. Uruchom skrypt na VPS-ie z panelem."
nginx -t >/dev/null 2>&1 || { nginx -t 2>&1 | tail -3 || true; stop "nginx ma już błąd w innej stronie (widać go wyżej). Najpierw go napraw, niczego nie zmieniłem."; }
getent ahosts "$DOMENA" >/dev/null || stop "Domena $DOMENA jeszcze nie działa. Dodaj w DNS rekord A na adres tego VPS-a (w Cloudflare szara chmurka, DNS only) i poczekaj kilka minut."

NGINX="${NGINX_DIR:-/etc/nginx}"
if [ -d "$NGINX/sites-available" ]; then PLIK="$NGINX/sites-available/$DOMENA"; LINK="$NGINX/sites-enabled/$DOMENA"; else PLIK="$NGINX/conf.d/$DOMENA.conf"; LINK=""; fi
if [ -f "$PLIK" ] && ! grep -q "TanieBoty: weryfikacja" "$PLIK"; then stop "Plik $PLIK już istnieje i należy do innej strony. Wybierz inną subdomenę."; fi

# Klucz zapisujemy od razu, żeby ponowne uruchomienie nie zmieniło go po wpisaniu do config.json.
KLUCZ_PLIK="$NGINX/tb-weryfikacja-$DOMENA.klucz"
[ -s "$KLUCZ_PLIK" ] || (umask 077; openssl rand -hex 32 > "$KLUCZ_PLIK")
KLUCZ="$(cat "$KLUCZ_PLIK")"
[[ "$KLUCZ" =~ ^[0-9a-f]{64}$ ]] || stop "Zły klucz w $KLUCZ_PLIK. Skasuj ten plik i uruchom skrypt jeszcze raz."

echo
echo "1) Otwórz w panelu config.json TanieBoty i dopisz tę część (przecinek po poprzedniej części):"
echo
cat <<TXT
  "weryfikacja": {
    "adres": "https://$DOMENA",
    "port": $PORT,
    "kluczProxy": "$KLUCZ",
    "token": "",
    "clientSecret": "",
    "proxycheckKey": "",
    "tylkoKlienci": false
  }
TXT
echo
echo "   Klucza nie wysyłaj nikomu. Zapisz plik i zrób Restart bota."
if [ -t 0 ]; then read -rp "2) Gdy bot już działa, naciśnij Enter... " _; fi

# Bot może być widoczny pod 127.0.0.1 albo pod adresem sieci tego VPS-a.
ADRES=""
for proba in 1 2 3 4 5 6; do
  for h in $HOST 127.0.0.1 $(hostname -I); do
    case "$h" in *:*) continue ;; esac
    if [ "$(curl -fsS --noproxy '*' --max-time 3 "http://$h:$PORT/zdrowie" 2>/dev/null || true)" = ok ]; then ADRES="$h"; break 2; fi
  done
  sleep "${PRZERWA:-5}"
done
[ -n "$ADRES" ] || stop "Bot nie odpowiada na porcie $PORT. Sprawdź config.json, konsolę bota (linia 🔐 Weryfikacja) i czy port jest z zakładki Network, a potem uruchom skrypt jeszcze raz."
echo "✅ Bot odpowiada pod $ADRES:$PORT"

if ! command -v certbot >/dev/null; then
  echo "Instaluję certbot..."
  apt-get update -qq && apt-get install -y -qq certbot >/dev/null || stop "Nie udało się zainstalować certbota."
fi

WEB=/var/www/tb-weryfikacja
mkdir -p "$WEB"
KOPIA="$(mktemp)"; BYL=""
if [ -f "$PLIK" ]; then cp -p "$PLIK" "$KOPIA"; BYL=1; fi
cofnij() {
  if [ -n "$BYL" ]; then cp -p "$KOPIA" "$PLIK"; else rm -f "$PLIK"; [ -z "$LINK" ] || rm -f "$LINK"; fi
  if nginx -t >/dev/null 2>&1; then przeladuj || true; fi
}
przeladuj() { systemctl reload nginx 2>/dev/null || nginx -s reload; }
V6=""; [ -f /proc/net/if_inet6 ] && V6=1

czesc80() {
  cat <<CONF
# TanieBoty: weryfikacja (utworzone przez weryfikacja-https.sh)
server {
    listen 80;
    ${V6:+listen [::]:80;}
    server_name $DOMENA;
    access_log off;
    location /.well-known/acme-challenge/ { root $WEB; }
    location / { return 301 https://$DOMENA\$request_uri; }
}
CONF
}
czesc443() {
  cat <<CONF
limit_req_zone \$binary_remote_addr zone=tb_weryfikacja:5m rate=10r/s;
server {
    listen 443 ssl http2;
    ${V6:+listen [::]:443 ssl http2;}
    server_name $DOMENA;
    server_tokens off;
    ssl_certificate /etc/letsencrypt/live/$DOMENA/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMENA/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_tickets off;

    # Adresów IP i kodów logowania nie zapisujemy w logach.
    access_log off;
    error_log /var/log/nginx/error.log crit;
    client_max_body_size 1k;
    limit_req zone=tb_weryfikacja burst=40 nodelay;
    limit_req_status 429;

    location / {
        proxy_pass http://$ADRES:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header Connection "";
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-TB-Klucz "$KLUCZ";
        proxy_connect_timeout 5s;
        proxy_read_timeout 60s;
    }
}
CONF
}
zapisz() { # plik czyta tylko root, bo jest w nim klucz
  (umask 077; cat > "$PLIK")
  [ -z "$LINK" ] || ln -sfn "$PLIK" "$LINK"
  if ! nginx -t >/dev/null 2>&1; then nginx -t 2>&1 | tail -5 || true; cofnij; stop "nginx odrzucił ustawienia, przywróciłem poprzednie."; fi
  przeladuj || { cofnij; stop "nginx się nie przeładował. Sprawdź: systemctl status nginx"; }
}

if [ ! -f "/etc/letsencrypt/live/$DOMENA/fullchain.pem" ]; then
  czesc80 | zapisz
  sleep 2 # nginx przeładowuje się w tle
  certbot certonly --webroot -w "$WEB" -d "$DOMENA" --non-interactive --agree-tos --register-unsafely-without-email --deploy-hook "systemctl reload nginx" \
    || { cofnij; stop "Certyfikat się nie udał. Najczęściej domena wskazuje na inny adres albo port 80 jest zamknięty (w Oracle: Security List)."; }
fi
{ czesc80; czesc443; } | zapisz
rm -f "$KOPIA"

sleep 1
if [ "$(curl -fsS --noproxy '*' --max-time 10 --resolve "$DOMENA:443:127.0.0.1" ${CURL_OPCJE:-} "https://$DOMENA/zdrowie" 2>/dev/null || true)" = ok ]; then
  echo; echo "✅ Gotowe: https://$DOMENA działa."
  echo "   Redirect do Developer Portal → OAuth2 → Redirects: https://$DOMENA/oauth/callback"
  echo "   General Information → Privacy Policy URL: https://$DOMENA/prywatnosc"
else
  stop "nginx działa, ale strona nie odpowiada przez https. Sprawdź: curl -I https://$DOMENA/zdrowie"
fi
