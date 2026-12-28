<?php
// Emails the contact letter. Needs PHP 7.4 or newer; no libraries.
declare(strict_types=1);

const SEND_TO   = 'info@lillypadplumbing.com';
// Must be an address on the domain this site is hosted on, or mail is likely to be junked.
const SEND_FROM = 'info@lillypadplumbing.com';
// Letters allowed from one connection each hour. Kept roomy because some hosts
// make many visitors look like one connection.
const PER_HOUR  = 20;

function answer(int $status, string $error = ''): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($error === '' ? ['ok' => true] : ['ok' => false, 'error' => $error]);
    exit;
}

// One line of text: control characters become spaces, so nothing can add mail headers.
function line(array $in, string $key, int $max): string
{
    $v = isset($in[$key]) && is_string($in[$key]) ? $in[$key] : '';
    if (preg_match('//u', $v) !== 1) return '';
    $v = trim((string) preg_replace('/[\p{C}\s]+/u', ' ', $v));
    return preg_match('/^.{0,' . $max . '}/us', $v, $m) ? $m[0] : '';
}

function block(array $in, string $key, int $max): string
{
    $v = isset($in[$key]) && is_string($in[$key]) ? $in[$key] : '';
    if (preg_match('//u', $v) !== 1) return '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    $v = trim((string) preg_replace('/[^\P{C}\n\t]/u', '', $v));
    return preg_match('/^.{0,' . $max . '}/us', $v, $m) ? $m[0] : '';
}

// Counts recent letters per connection. Only a scrambled form of the address is kept.
function allowed(string $ip): bool
{
    $file = sys_get_temp_dir() . '/lillypad-' . hash('sha256', __DIR__ . '|' . $ip);
    $h = @fopen($file, 'c+');
    if (!$h) return true; // never lose a real enquiry over a counter
    flock($h, LOCK_EX);
    $now = time();
    $times = array_filter(array_map('intval', explode(',', (string) stream_get_contents($h))), fn($t) => $t > $now - 3600);
    $ok = count($times) < PER_HOUR;
    if ($ok) $times[] = $now;
    ftruncate($h, 0);
    rewind($h);
    fwrite($h, implode(',', $times));
    fclose($h);
    return $ok;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    answer(405, 'This address only accepts the contact letter.');
}

// Only accept letters written on this site.
$origin = parse_url($_SERVER['HTTP_ORIGIN'] ?? '', PHP_URL_HOST);
$host = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
if (!$origin || strcasecmp($origin, (string) $host) !== 0) answer(403, 'Please send this from our website.');

$raw = (string) file_get_contents('php://input', false, null, 0, 20001);
if (strlen($raw) > 20000) answer(413, 'That letter is too long. Please shorten it.');
$in = json_decode($raw, true);
if (!is_array($in)) answer(400, 'That did not arrive properly. Please ring instead.');

// Spam checks: a hidden box people never see, and a minimum time to write.
$quick = !isset($in['seconds']) || !is_numeric($in['seconds']) || $in['seconds'] < 3;
if ($quick || line($in, 'leave_blank', 100) !== '') {
    answer(422, 'Our spam check stopped that one. Please ring or use WhatsApp.');
}

$name  = line($in, 'name', 80);
$place = line($in, 'place', 80);
$reach = line($in, 'reach', 120);
$more  = block($in, 'more', 3000);
$topic = trim((string) preg_replace('/[^a-z ]/i', '', line($in, 'topic', 40))) ?: 'something else';
if ($name === '' || $place === '' || $reach === '') answer(422, 'Fill in the gaps so we know who to ring back.');

$email = filter_var($reach, FILTER_VALIDATE_EMAIL);
$digits = strlen((string) preg_replace('/\D/', '', $reach));
if (!$email && $digits < 10) answer(422, 'Please check your phone number or email.');

if (!allowed($_SERVER['REMOTE_ADDR'] ?? '')) answer(429, 'You have sent a few already. Please ring instead.');

$body = "Name: $name\nLives in: $place\nNeeds help with: $topic\nReach them on: $reach\n"
      . ($more === '' ? '' : "\n$more\n")
      . "\n--\nSent from the contact letter on the Lillypad website.\n";

$headers = [
    'From' => 'Lillypad website <' . SEND_FROM . '>',
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'base64',
];
if ($email) $headers['Reply-To'] = $email;

$sent = @mail(SEND_TO, 'Website enquiry: ' . $topic, chunk_split(base64_encode($body)), $headers, '-f' . SEND_FROM);
if (!$sent) {
    error_log('Lillypad contact letter: mail() refused the message');
    answer(500, 'That did not send. Please ring instead, or try again in a minute.');
}
answer(200);
