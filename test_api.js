const http = require('http');

async function run() {
  // 1. login as admin
  const res = await fetch('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@invest.com', password: 'admin123' })
  });
  const data = await res.json();
  const token = data.token;
  console.log('Login:', data.user ? 'success' : data);

  // 2. check pending transactions
  const res2 = await fetch('http://localhost:3000/api/admin/transactions?status=pending', {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  const data2 = await res2.json();
  console.log('Pending txs:', data2.transactions.length);

  if (data2.transactions.length > 0) {
    const tx = data2.transactions[0];
    console.log('Approving tx:', tx.id);
    const res3 = await fetch('http://localhost:3000/api/admin/transactions/' + tx.id + '/approve', {
      method: 'PUT',
      headers: { 'Authorization': 'Bearer ' + token }
    });
    const data3 = await res3.json();
    console.log('Approve result:', data3);
  }
}
run();
