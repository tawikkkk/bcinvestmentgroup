<?php
// API Proxy — Forwards requests to Node.js backend running on localhost:3000
$target = 'http://127.0.0.1:3000';

// Build the full URL
$path = isset($_GET['route']) ? '/' . $_GET['route'] : '/';
$query = $_SERVER['QUERY_STRING'];
// Remove our internal 'route' parameter from query string
$query = preg_replace('/(&?route=[^&]*)/', '', $query);
$query = ltrim($query, '&');
$url = $target . $path . ($query ? '?' . $query : '');

$method = $_SERVER['REQUEST_METHOD'];
$headers = [];

// Forward relevant headers
if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
    $headers[] = 'Authorization: ' . $_SERVER['HTTP_AUTHORIZATION'];
}
if (isset($_SERVER['CONTENT_TYPE'])) {
    $headers[] = 'Content-Type: ' . $_SERVER['CONTENT_TYPE'];
}

$ch = curl_init();
curl_setopt($ch, CURLOPT_URL, $url);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
curl_setopt($ch, CURLOPT_TIMEOUT, 30);
curl_setopt($ch, CURLOPT_HEADER, true);

if ($method === 'POST') {
    curl_setopt($ch, CURLOPT_POST, true);
    $input = file_get_contents('php://input');
    curl_setopt($ch, CURLOPT_POSTFIELDS, $input);
} elseif ($method === 'PUT') {
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, 'PUT');
    curl_setopt($ch, CURLOPT_POSTFIELDS, file_get_contents('php://input'));
} elseif ($method === 'DELETE') {
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, 'DELETE');
}

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);

if ($response === false) {
    http_response_code(502);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Backend unavailable', 'detail' => curl_error($ch)]);
    curl_close($ch);
    exit;
}

curl_close($ch);

$responseHeaders = substr($response, 0, $headerSize);
$body = substr($response, $headerSize);

// Forward content-type header
if (preg_match('/Content-Type:\s*(.+)/i', $responseHeaders, $matches)) {
    header('Content-Type: ' . trim($matches[1]));
}
// Forward Location header for redirects
if (preg_match('/Location:\s*(.+)/i', $responseHeaders, $matches)) {
    header('Location: ' . trim($matches[1]));
}

http_response_code($httpCode);
echo $body;
