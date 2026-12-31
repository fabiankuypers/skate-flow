<?php
/**
 * Bringt zwei Spieler zusammen (src/mehr/funk.ts): Räume mit zwei Plätzen, Austausch der Verbindungsdaten, und als Ausweichweg
 * kleine Binärpakete, wenn keine direkte Verbindung zustande kommt. Alles liegt kurz in Dateien außerhalb der Seite.
 * Namen werden nie gespeichert. Verbindungsdaten (mit IP-Adressen) löscht der Browser, sobald die Leitung steht oder die Seite zugeht;
 * sonst fallen sie nach zwei Minuten weg. Zum Begrenzen dient ein Schlüsselwert, der zehn Minuten gilt. Beides braucht einen Aufruf dieser
 * Datei, darum gehört dazu ein Zeitplan, der sie regelmäßig aufruft (ein einfaches GET genügt, die Antwort ist 405).
 * Wer in einem Raum ist, entscheidet nur diese Datei: Jeder Platz hat ein geheimes Zeichen, hier steht davon nur der Hash.
 */
declare(strict_types=1);
const KOERPER_MAX = 16384, RAEUME_MAX = 400, RAUM_S = 7200, STILL_S = 900, FREI_S = 100, SDP_S = 120;
const FENSTER_S = 600, NEU_JE_ADRESSE = 12, FEHL_JE_ADRESSE = 60, NEU_ALLE = 300, ADRESSEN_MAX = 4000;
const TAKT_JE_S = 7, TAKT_VORRAT = 30, POST_PAKETE = 24, PAKET_ZEICHEN = 344, FACH_PAKETE = 120, WEITER_MAX = 60000, WEITER_RAEUME = 20, WEITER_JE_ADRESSE = 3, PUTZ_S = 20;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
ini_set('display_errors', '0');

function ende(int $code, array $daten = []): never { http_response_code($code); echo json_encode((object) $daten, JSON_UNESCAPED_SLASHES); exit; }
set_exception_handler(static function (): void { http_response_code(500); echo '{}'; });

$ordner = getenv('SKATE_RAUM_ORDNER') ?: dirname(__DIR__) . '/_raum';
$jetzt = time();
if (is_dir($ordner)) putzen();

// --- Wer darf fragen ---------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); ende(405); }
// Nur die eigene Seite. Für Prüfungen setzt der Prüfserver SKATE_HERKUNFT; von außen lässt sich das nicht setzen.
$herkunft = getenv('SKATE_HERKUNFT') ?: 'https://skate.fabiankuypers.com';
if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $herkunft) ende(403);
if (!in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin'], true)) ende(403);
if (!preg_match('#^application/json(;|$)#i', $_SERVER['CONTENT_TYPE'] ?? '')) ende(415);
$text = file_get_contents('php://input', false, null, 0, KOERPER_MAX + 1);
if ($text === false || $text === '') ende(400);
if (strlen($text) > KOERPER_MAX) ende(413);
$f = json_decode($text, true, 6);
if (!is_array($f) || array_is_list($f)) ende(400);

// --- Eingaben: Typ, Länge, Muster, sonst nichts ------------------------------------------------
function wort(array $f, string $name, string $muster): string {
    $w = $f[$name] ?? null;
    if (!is_string($w) || !preg_match($muster, $w)) ende(400);
    return $w;
}
function zahl(array $f, string $name, int $max): int {
    $w = $f[$name] ?? null;
    if (!is_int($w) || $w < 0 || $w > $max) ende(400);
    return $w;
}
const CODE = '/^[a-z2-7]{16}$/D', ZEICHEN = '/^[0-9a-f]{32}$/D', KARTE = '/^[a-zA-Z]{2,16}$/D';
/** Verbindungsdaten eines Spielers: einzelne Felder, nie freier Text. Der Browser baut daraus die Beschreibung neu (src/mehr/sdp.ts). */
function draht(array $f): array {
    $d = $f['draht'] ?? null;
    if (!is_array($d)) ende(400);
    $aus = [
        'art' => wort($d, 'art', '/^(ruf|antwort)$/D'),
        'nr' => zahl($d, 'nr', 0x7fffffff),
        'ufrag' => wort($d, 'ufrag', '#^[A-Za-z0-9+/]{4,64}$#D'),
        'pwd' => wort($d, 'pwd', '#^[A-Za-z0-9+/]{22,128}$#D'),
        'finger' => wort($d, 'finger', '/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/D'),
        'wege' => [],
    ];
    $wege = $d['wege'] ?? null;
    if (!is_array($wege) || !array_is_list($wege) || count($wege) > 16) ende(400);
    foreach ($wege as $w) {
        if (!is_string($w) || !preg_match('/^udp \d{1,10} ([0-9a-fA-F:.]{3,45}|[0-9a-f-]{36}\.local) \d{1,5} (host|srflx|prflx|relay)$/D', $w)) ende(400);
        $aus['wege'][] = $w;
    }
    return $aus;
}

// --- Ablage ------------------------------------------------------------------------------------
if (!is_dir($ordner) && !@mkdir($ordner, 0700, true) && !is_dir($ordner)) ende(500);
zusperren();
function zusperren(): void {
    global $ordner;
    if (!is_file("$ordner/.htaccess") && file_put_contents("$ordner/.htaccess", "Require all denied\n") === false) ende(500);
}
/** Alle zwanzig Sekunden, bei jeder Art von Aufruf: Altes löschen, aus stillen Räumen die Verbindungsdaten nehmen. */
function putzen(): void {
    global $ordner, $jetzt;
    if ($jetzt - (int) @filemtime("$ordner/putz") < PUTZ_S) return;
    @touch("$ordner/putz");
    zusperren();
    if (is_file("$ordner/takt.json") && $jetzt - (int) @filemtime("$ordner/takt.json") >= FENSTER_S) @unlink("$ordner/takt.json");
    foreach (glob("$ordner/w-*") ?: [] as $d) if ($jetzt - (int) @filemtime($d) > 30) @unlink($d);
    if (!glob("$ordner/w-*")) @unlink("$ordner/salz");
    foreach (glob("$ordner/r-*.json") ?: [] as $d) {
        $um = (int) @filemtime($d);
        if ($jetzt - $um > STILL_S) { @unlink($d); continue; }
        if ($jetzt - $um <= SDP_S) continue;
        $leer = false;
        gesperrt($d, false, static function (?array $r) use (&$leer): ?array {
            if (!$r || !isset($r['platz'])) return null;
            foreach ([0, 1] as $i) if (($r['platz'][$i]['draht'] ?? null) || ($r['platz'][$i]['fach'] ?? [])) { $r['platz'][$i]['draht'] = null; $r['platz'][$i]['fach'] = []; $leer = true; }
            return $leer ? $r : null;
        });
        // Das Alter bleibt, sonst lebte der Raum davon länger.
        if ($leer) @touch($d, $um);
    }
}
/** Datei lesen, ändern, schreiben, solange sie gesperrt ist. $tu bekommt den Inhalt und gibt den neuen zurück (null = unverändert lassen). */
function gesperrt(string $datei, bool $anlegen, callable $tu): bool {
    $h = @fopen($datei, $anlegen ? 'c+' : 'r+');
    if (!$h) return false;
    if (!flock($h, LOCK_EX)) { fclose($h); return false; }
    $roh = stream_get_contents($h);
    $alt = $roh ? json_decode($roh, true) : null;
    $neu = $tu(is_array($alt) ? $alt : null);
    if ($neu !== null) {
        $s = json_encode($neu, JSON_UNESCAPED_SLASHES);
        rewind($h); ftruncate($h, 0); fwrite($h, $s); fflush($h);
    }
    flock($h, LOCK_UN); fclose($h);
    return true;
}
const CF = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22', '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32'];
function im_netz(string $ip, string $netz): bool {
    [$a, $b] = explode('/', $netz); $p = inet_pton($ip); $n = inet_pton($a); $b = (int) $b;
    if ($p === false || strlen($p) !== strlen($n)) return false;
    $ganz = intdiv($b, 8); $rest = $b % 8;
    if (strncmp($p, $n, $ganz) !== 0) return false;
    return $rest === 0 || ((ord($p[$ganz]) ^ ord($n[$ganz])) >> (8 - $rest)) === 0;
}
/** Die Adresse des Anrufers als Schlüsselwert. Dem Kopf von Cloudflare wird nur geglaubt, wenn die Anfrage wirklich von dort kommt. */
function wer(string $salz, int $netz = 7): string {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if (filter_var($ip, FILTER_VALIDATE_IP) === false) $ip = '0.0.0.0';
    $cf = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '';
    if (is_string($cf) && filter_var($cf, FILTER_VALIDATE_IP) !== false) foreach (CF as $n) if (im_netz($ip, $n)) { $ip = $cf; break; }
    $p = inet_pton($ip);
    // Bei IPv6 hat ein Anschluss oft ein ganzes /56-Netz.
    return substr(hash_hmac('sha256', strlen($p) === 16 ? substr($p, 0, $netz) : $p, $salz), 0, 24);
}
/** Zählt einen neuen Raum oder einen Fehlversuch. false = zu oft. Salz und Zähler werden nach zehn Minuten weggeworfen. */
function erlaubt(string $was): bool {
    global $ordner, $jetzt;
    $gut = false;
    gesperrt("$ordner/takt.json", true, function (?array $t) use ($was, $jetzt, &$gut): array {
        if (!$t || $jetzt - ($t['ab'] ?? 0) >= FENSTER_S || $jetzt < $t['ab']) $t = ['ab' => $jetzt, 'salz' => bin2hex(random_bytes(16)), 'alle' => 0, 'wer' => []];
        // Je Anschluss, und bei IPv6 zusätzlich je /48-Netz mit der vierfachen Grenze: Mancher Anbieter gibt einem Kunden so viel.
        $gut = true;
        foreach (array_unique([1 => wer($t['salz']), 4 => wer($t['salz'], 6)]) as $mal => $w) {
            $z = $t['wer'][$w] ?? ['neu' => 0, 'fehl' => 0];
            $z[$was]++;
            if ($z['neu'] > $mal * NEU_JE_ADRESSE || $z['fehl'] > $mal * FEHL_JE_ADRESSE) $gut = false;
            if (isset($t['wer'][$w]) || count($t['wer']) < ADRESSEN_MAX) $t['wer'][$w] = $z; else $gut = false;
        }
        // Nur erlaubte Räume zählen in die Gesamtgrenze.
        if ($gut && $was === 'neu') $gut = ++$t['alle'] <= NEU_ALLE;
        return $t;
    });
    return $gut;
}
function aufraeumen(): int {
    global $ordner, $jetzt;
    $n = 0;
    foreach (glob("$ordner/r-*.json") ?: [] as $d) { if ($jetzt - (int) @filemtime($d) > STILL_S) @unlink($d); else $n++; }
    return $n;
}
$pfad = static fn (string $code): string => "$ordner/r-" . hash('sha256', $code) . '.json';
$platz = static fn (string $zeichen, int $jetzt): array => ['z' => hash('sha256', $zeichen), 'da' => $jetzt, 'takt' => TAKT_VORRAT, 'um' => microtime(true), 'fach' => [], 'n' => 0, 'draht' => null, 'um_draht' => 0];
/** Eine Antwort für alles, was nicht passt: falscher Code, abgelaufen, voll, falsches Zeichen. */
$nichts = static function (): never { ende(erlaubt('fehl') ? 404 : 429); };

// --- Die sechs Fragen --------------------------------------------------------------------------
$tun = wort($f, 'tun', '/^(neu|bei|draht|hol|tausch|weg)$/D');

if ($tun === 'neu') {
    $karte = wort($f, 'karte', KARTE);
    if (!erlaubt('neu')) ende(429);
    if (aufraeumen() >= RAEUME_MAX) ende(503);
    $abc = 'abcdefghijklmnopqrstuvwxyz234567';
    $code = '';
    foreach (str_split(random_bytes(16)) as $b) $code .= $abc[ord($b) & 31]; // 80 Bit
    $zeichen = bin2hex(random_bytes(16));
    if (!gesperrt($pfad($code), true, static fn (): array => ['seit' => $jetzt, 'karte' => $karte, 'weiter' => 0, 'platz' => [$platz($zeichen, $jetzt), null]])) ende(500);
    ende(200, ['code' => $code, 'zeichen' => $zeichen, 'platz' => 0]);
}

$code = wort($f, 'code', CODE);
$datei = $pfad($code);

if ($tun === 'bei') {
    $aus = null;
    gesperrt($datei, false, function (?array $r) use ($jetzt, $platz, &$aus): ?array {
        if (!$r || $jetzt - $r['seit'] > RAUM_S) return null;
        // Ein Platz ist frei, wenn ihn niemand hat oder sein Besitzer lange still ist.
        foreach ([1, 0] as $i) if ($r['platz'][$i] === null || $jetzt - $r['platz'][$i]['da'] > FREI_S) {
            $zeichen = bin2hex(random_bytes(16));
            $r['platz'][$i] = $platz($zeichen, $jetzt);
            $aus = ['zeichen' => $zeichen, 'platz' => $i, 'karte' => $r['karte']];
            return $r;
        }
        return null;
    });
    if (!$aus) $nichts();
    ende(200, $aus);
}

$zeichen = wort($f, 'zeichen', ZEICHEN);
$daten = null; $pakete = []; $ab = 0; $karte = null;
if ($tun === 'draht') $daten = draht($f);
if ($tun === 'hol' && isset($f['karte'])) $karte = wort($f, 'karte', KARTE);
if ($tun === 'tausch') {
    $ab = zahl($f, 'ab', 0x7fffffff);
    $pakete = $f['p'] ?? null;
    if (!is_array($pakete) || !array_is_list($pakete) || count($pakete) > POST_PAKETE) ende(400);
    foreach ($pakete as $p) if (!is_string($p) || strlen($p) > PAKET_ZEICHEN || !preg_match('#^[A-Za-z0-9+/]+={0,2}$#D', $p)) ende(400);
}
/** Der Ausweichweg kostet den Webspace am meisten: höchstens zwanzig Räume zugleich und drei je Anschluss. Gefragt wird erst, wenn das Zeichen stimmt. */
function weiterFrei(string $code): bool {
    global $ordner, $jetzt;
    $name = hash('sha256', $code);
    $meine = glob("$ordner/w-$name-*") ?: [];
    if ($meine && $jetzt - (int) @filemtime($meine[0]) <= 10) return true;
    $salz = '';
    gesperrt("$ordner/salz", true, static function (?array $s) use (&$salz): ?array { $salz = $s['s'] ?? bin2hex(random_bytes(16)); return $s ? null : ['s' => $salz]; });
    $wer = wer($salz); $n = $von = 0;
    foreach (glob("$ordner/w-*") ?: [] as $d) {
        if ($jetzt - (int) @filemtime($d) > 30) { @unlink($d); continue; }
        if (in_array($d, $meine, true)) continue;
        $n++;
        if (str_ends_with($d, "-$wer")) $von++;
    }
    if ($n >= WEITER_RAEUME || $von >= WEITER_JE_ADRESSE) return false;
    return @touch($meine[0] ?? "$ordner/w-$name-$wer");
}
$fertig = $tun === 'hol' && ($f['fertig'] ?? null) === true;
$aus = null; $zuOft = $besetzt = false;
gesperrt($datei, false, function (?array $r) use ($tun, $code, $zeichen, $daten, $pakete, $ab, $karte, $fertig, $jetzt, &$aus, &$zuOft, &$besetzt): ?array {
    if (!$r || $jetzt - $r['seit'] > RAUM_S) return null;
    $hash = hash('sha256', $zeichen); $i = -1;
    foreach ([0, 1] as $k) if ($r['platz'][$k] !== null && hash_equals($r['platz'][$k]['z'], $hash)) $i = $k;
    if ($i < 0) return null;
    $ich = &$r['platz'][$i]; $er = &$r['platz'][1 - $i];
    $um = microtime(true);
    $ich['takt'] = min(TAKT_VORRAT, $ich['takt'] + max(0, $um - $ich['um']) * TAKT_JE_S) - 1;
    $ich['um'] = $um;
    if ($ich['takt'] < 0) { $ich['takt'] = 0; $zuOft = true; return $r; }
    if ($tun === 'weg') { $ich['da'] = 0; $ich['draht'] = null; $ich['fach'] = []; $aus = []; return $r; }
    $ich['da'] = $jetzt;
    // Verbindungsdaten enthalten die Adressen der Spieler: nach zwei Minuten weg, auch wenn niemand sie abgeholt hat.
    foreach ([&$ich, &$er] as &$p) if ($p && $p['draht'] && $jetzt - $p['um_draht'] > SDP_S) $p['draht'] = null;
    unset($p);
    if ($tun === 'draht') { $ich['draht'] = $daten; $ich['um_draht'] = $jetzt; $aus = []; return $r; }
    $da = $er !== null && $jetzt - $er['da'] <= FREI_S;
    if ($tun === 'hol') {
        if ($fertig) $ich['draht'] = null;
        if ($karte !== null && $i === 0) $r['karte'] = $karte;
        // Die Daten bleiben bis zum Ablauf liegen: Geht eine Antwort verloren, hilft die nächste. Der Browser erkennt Bekanntes an der Nummer.
        $aus = ['da' => $da, 'still' => $er ? min(9999, $jetzt - $er['da']) : 9999, 'karte' => $r['karte'], 'wer' => $er ? substr($er['z'], 0, 8) : '', 'draht' => $er['draht'] ?? null];
        return $r;
    }
    // Ausweichweg: eigene Pakete ins eigene Fach, die des anderen ab der zuletzt gesehenen Nummer zurück.
    if (!weiterFrei($code)) { $besetzt = true; return $r; }
    $r['weiter'] += count($pakete);
    if ($r['weiter'] > WEITER_MAX) { $zuOft = true; return $r; }
    foreach ($pakete as $p) $ich['fach'][] = [++$ich['n'], $p];
    if (count($ich['fach']) > FACH_PAKETE) $ich['fach'] = array_slice($ich['fach'], -FACH_PAKETE);
    $post = []; $bis = $ab;
    if ($er) {
        if ($ab > $er['n']) $bis = 0; // der andere Platz ist neu besetzt
        $er['fach'] = array_values(array_filter($er['fach'], static fn (array $e): bool => $e[0] > $bis));
        foreach ($er['fach'] as [$n, $p]) { $post[] = $p; $bis = $n; }
    }
    $aus = ['da' => $da, 'still' => $er ? min(9999, $jetzt - $er['da']) : 9999, 'p' => $post, 'bis' => $bis];
    return $r;
});
if ($zuOft) ende(429);
if ($besetzt) ende(503);
if ($aus === null) $nichts();
ende(200, $aus);
