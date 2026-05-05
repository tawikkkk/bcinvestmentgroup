const sqlite = require('better-sqlite3');
const db = new sqlite('database/bc_invest.db');

const testUserId = 1;

const query = `
SELECT u.id, u.name, 
       m.message AS last_message, 
       m.file_url AS last_file, 
       m.created_at AS last_time,
       m.sender_id AS last_sender_id
FROM users u
LEFT JOIN (
    SELECT receiver_id, sender_id, message, file_url, created_at,
           CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END as conversant_id
    FROM chat_messages
    WHERE sender_id = ? OR receiver_id = ?
    ORDER BY created_at DESC
) m ON u.id = m.conversant_id
WHERE u.role = 'admin' AND u.id != ?
GROUP BY u.id
ORDER BY m.created_at DESC NULLS LAST, u.name ASC
`;

try {
  const result = db.prepare(query).all(testUserId, testUserId, testUserId, testUserId);
  console.log(JSON.stringify(result, null, 2));
} catch (e) {
  console.error(e);
}
