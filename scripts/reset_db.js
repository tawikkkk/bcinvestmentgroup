const path = require('path');
const fs = require('fs');
const { initializeDatabase } = require('../database/init');

const dbPath = path.join(__dirname, '../data/investment.db');

console.log('⚠️  WARNING: This will delete all data in the database!');
console.log('Press Ctrl+C to cancel within 3 seconds...');

setTimeout(() => {
  try {
    if (fs.existsSync(dbPath)) {
      console.log('Deleting database file at:', dbPath);
      fs.unlinkSync(dbPath);
      console.log('✅ Database file deleted.');
    } else {
      console.log('ℹ️  Database file not found. Nothing to delete.');
    }

    console.log('Re-initializing database...');
    initializeDatabase();
    console.log('✅ Database reset complete.');
    console.log('Default admin: admin@bcinvestmentgroup.online / BCIG@125');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error resetting database:', err);
    process.exit(1);
  }
}, 3000);
