require('dotenv').config();
const nodemailer = require('nodemailer');

async function main() {
  console.log('--- SMTP Diagnosis Tool ---');
  console.log(`Host: ${process.env.SMTP_HOST}`);
  console.log(`Port: ${process.env.SMTP_PORT}`);
  console.log(`User: ${process.env.SMTP_USER}`);
  console.log(`Secure: ${process.env.SMTP_SECURE}`);
  console.log('---------------------------');

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    // Add debug logs
    debug: true,
    logger: true,
  });

  try {
    console.log('Attempting connection...');
    await transporter.verify();
    console.log('✅ SUCCESS: SMTP server is ready to take our messages!');
  } catch (err) {
    console.error('❌ ERROR: Authentication or connection failed.');
    console.error(`Error Code: ${err.code}`);
    console.error(`Message: ${err.message}`);
    
    if (err.message.includes('535')) {
      console.log('\nTIP: Error 535 means the PASSWORD or USERNAME is incorrect.');
      console.log('Check your .env file and verify the password in Hostinger panel.');
    }
  }
}

main();
