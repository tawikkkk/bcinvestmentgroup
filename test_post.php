<?php
$data = json_encode(['email' => 'admin@bcinvestmentgroup.online', 'password' => 'BCIG@125']);
$ch = curl_init('http://127.0.0.1:3000/api/auth/login');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, $data);
curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
$res = curl_exec($ch);
if($res === false) echo 'Error: ' . curl_error($ch);
else echo 'Success: ' . $res;
curl_close($ch);
