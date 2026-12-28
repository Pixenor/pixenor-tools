<?php
/*
 * Finds the video file behind a public Facebook video link, for "Video to audio" on tools.pixenor.com.
 * GET ?url=<facebook link>  ->  {"video": "https://….fbcdn.net/….mp4"} or {"error": "private" | "link" | "busy" | "failed"}
 *
 * It opens Facebook's own embed player signed out, so it only finds videos that are public and that the owner
 * lets other sites embed. The visitor's browser then reads the file from Facebook directly; no video passes through here.
 */

const MAX_PER_MINUTE = 10;

function reply(int $status, array $data): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

/** Only https Facebook addresses may be opened from this server. */
function is_facebook(string $url): bool
{
    $p = parse_url($url);
    if (!$p || strtolower($p['scheme'] ?? '') !== 'https' || isset($p['port']) || isset($p['user'])) return false;
    return preg_match('/^((www|m|web|mbasic)\.)?facebook\.com$|^(www\.)?fb\.watch$/i', $p['host'] ?? '') === 1;
}

/** Opens one address without following redirects. */
function fetch(string $url): array
{
    $ch = curl_init($url);
    $location = null;
    $body = '';
    curl_setopt_array($ch, [
        CURLOPT_PROTOCOLS_STR => 'https',
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_USERAGENT => 'PixenorTools/1.0 (+https://tools.pixenor.com)',
        CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$location) {
            if (stripos($line, 'location:') === 0) $location = trim(substr($line, 9));
            return strlen($line);
        },
        CURLOPT_WRITEFUNCTION => function ($ch, $part) use (&$body) {
            $body .= $part;
            return strlen($body) > 5_000_000 ? 0 : strlen($part);
        },
    ]);
    curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return [$status, $location, $body];
}

/** Follows short links (share/v, share/r, fb.watch) to the video's own address. */
function resolve(string $url): string
{
    for ($i = 0; $i < 5; $i++) {
        $p = parse_url($url);
        $path = $p['path'] ?? '/';
        // fb.watch links need a sign-in even for public videos; the Share link of the same video does not.
        if (preg_match('#^/(login|checkpoint)#', $path)) reply(422, ['error' => str_ends_with($p['host'], 'fb.watch') ? 'link' : 'private']);
        parse_str($p['query'] ?? '', $q);
        if (preg_match('#^/reel/(\d+)#', $path, $m)) return "https://www.facebook.com/reel/$m[1]/";
        if (preg_match('#/videos/(?:[^/]+/)*(\d{6,})/?$#', $path, $m)) return "https://www.facebook.com/watch/?v=$m[1]";
        if (preg_match('#^/(watch|video\.php)#', $path) && ctype_digit($q['v'] ?? '')) return "https://www.facebook.com/watch/?v=$q[v]";

        [, $next] = fetch($url);
        if ($next !== null && str_starts_with($next, '/')) $next = "https://$p[host]$next";
        if ($next === null || !is_facebook($next)) reply(422, ['error' => 'link']);
        $url = $next;
    }
    reply(422, ['error' => 'link']);
}

/** A small per-visitor limit, so the address can't be used to flood Facebook. */
function limit(): void
{
    $file = sys_get_temp_dir() . '/pixenor-fb-' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . intdiv(time(), 60));
    $f = @fopen($file, 'c+');
    if (!$f) return;
    flock($f, LOCK_EX);
    $n = (int) stream_get_contents($f) + 1;
    rewind($f);
    fwrite($f, (string) $n);
    fclose($f);
    if ($n === 1) {
        foreach (glob(sys_get_temp_dir() . '/pixenor-fb-*') ?: [] as $old) if (@filemtime($old) < time() - 300) @unlink($old);
    }
    if ($n > MAX_PER_MINUTE) reply(429, ['error' => 'busy']);
}

if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') reply(403, ['error' => 'failed']);
$url = is_string($_GET['url'] ?? null) ? trim($_GET['url']) : '';
if (strlen($url) > 2000 || !is_facebook($url)) reply(400, ['error' => 'link']);
limit();

$video = resolve($url);
[$status, , $html] = fetch('https://www.facebook.com/plugins/video.php?href=' . rawurlencode($video));
if ($status !== 200) reply(502, ['error' => 'failed']);

// The small version has the same sound, so prefer it.
foreach (['sd_src', 'hd_src'] as $key) {
    if (!preg_match('/"' . $key . '":("(?:[^"\\\\]|\\\\.)+")/', $html, $m)) continue;
    $src = json_decode($m[1]);
    if (is_string($src) && preg_match('#^https://[a-z0-9.-]+\.fbcdn\.net/#', $src)) reply(200, ['video' => $src]);
}
reply(422, ['error' => 'private']);
