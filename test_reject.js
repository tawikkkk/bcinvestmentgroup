const http = require('http');
async function run() {
  const res = await fetch('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@invest.com', password: 'admin123' })
  });
  const data = await res.json();
  const token = data.token;
  
  const res2 = await fetch('http://localhost:3000/api/admin/transactions?status=pending', {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  const data2 = await res2.json();
  if (data2.transactions.length > 0) {
    const tx = data2.transactions[0];
    console.log('Rejecting tx:', tx.id);
    const res3 = await fetch('http://localhost:3000/api/admin/transactions/' + tx.id + '/reject', {
      method: 'PUT',
      headers: { 'Authorization': 'Bearer ' + token }
      // NOTE: NO BODY IS SENT
    });
    const txt3 = await res3.text();
    console.log('Reject result:', txt3);
  } else {
    console.log("No pending txs to reject.");
  }
}
run();
