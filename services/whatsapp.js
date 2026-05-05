const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    DisconnectReason, 
    fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const qrcode = require('qrcode');
const path = require('path');
const fs = require('fs');
const pino = require('pino');

class WhatsAppService {
    constructor() {
        this.sock = null;
        this.qrCode = null;
        this.status = 'DISCONNECTED'; // DISCONNECTED, INITIALIZING, QR_READY, CONNECTED, READY
        this.sessionPath = path.join(__dirname, '..', 'data', 'baileys_auth');
        this.logger = pino({ level: 'silent' });
        this._retryCount = 0;
        this._maxRetries = 3;
    }

    async initialize() {
        if (this.status === 'INITIALIZING' || this.status === 'READY') return;

        console.log('[WhatsApp] Initializing Baileys Bot...');
        this.status = 'INITIALIZING';
        this._retryCount = 0;

        try {
            await this._connect();
        } catch (err) {
            console.error('[WhatsApp] Initialization error:', err.message);
            this.status = 'DISCONNECTED';
            this.sock = null;
        }
    }

    async _connect() {
        // 1. Setup Auth
        if (!fs.existsSync(this.sessionPath)) {
            fs.mkdirSync(this.sessionPath, { recursive: true });
        }
        const { state, saveCreds } = await useMultiFileAuthState(this.sessionPath);

        // 2. Fetch Latest Version
        const { version } = await fetchLatestBaileysVersion();
        console.log(`[WhatsApp] Using WA v${version.join('.')}`);

        // 3. Create Socket
        this.sock = makeWASocket({
            version,
            printQRInTerminal: false,
            auth: state,
            logger: this.logger,
            browser: ['BC Investment Group', 'Chrome', '1.0.0']
        });

        // 4. Handle connection updates
        this.sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                console.log('[WhatsApp] QR Code received');
                this.status = 'QR_READY';
                try {
                    this.qrCode = await qrcode.toDataURL(qr);
                } catch (e) {
                    console.error('[WhatsApp] QR generation error:', e.message);
                }
            }

            if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const loggedOut = statusCode === DisconnectReason.loggedOut;
                console.log(`[WhatsApp] Connection closed (code: ${statusCode}, loggedOut: ${loggedOut})`);
                
                this.qrCode = null;

                if (loggedOut) {
                    // User logged out - clean up fully
                    this.status = 'DISCONNECTED';
                    this.sock = null;
                    // Clear session
                    if (fs.existsSync(this.sessionPath)) {
                        try { fs.rmSync(this.sessionPath, { recursive: true, force: true }); } catch (e) {}
                    }
                } else if (this._retryCount < this._maxRetries) {
                    // Retry connection (max 3 times)
                    this._retryCount++;
                    console.log(`[WhatsApp] Reconnecting... (attempt ${this._retryCount}/${this._maxRetries})`);
                    this.status = 'DISCONNECTED';
                    setTimeout(() => this._connect().catch(() => {}), 3000);
                } else {
                    console.log('[WhatsApp] Max retries reached. Stopping.');
                    this.status = 'DISCONNECTED';
                    this.sock = null;
                }
            } else if (connection === 'open') {
                console.log('[WhatsApp] Connected! Bot is ready.');
                this.status = 'READY';
                this.qrCode = null;
                this._retryCount = 0;
            }
        });

        // 5. Save Credentials
        this.sock.ev.on('creds.update', saveCreds);
    }

    getStatus() {
        return {
            status: this.status,
            qr: this.qrCode
        };
    }

    async disconnect() {
        if (this.sock) {
            try {
                await this.sock.logout();
            } catch (e) {}
            this.sock = null;
        }
        this.status = 'DISCONNECTED';
        this.qrCode = null;
        this._retryCount = this._maxRetries; // Prevent auto-reconnect
        
        // Clear session data
        if (fs.existsSync(this.sessionPath)) {
            try {
                fs.rmSync(this.sessionPath, { recursive: true, force: true });
            } catch (e) {}
        }
    }

    async sendInvoice(phone, text, pdfBuffer, filename) {
        if (this.status !== 'READY' || !this.sock) {
            throw new Error('WhatsApp Bot is not ready. Please link your account first.');
        }

        // Format JID: remove non-digits, add Malaysia code if starts with 0
        let jid = phone.replace(/\D/g, '');
        if (jid.startsWith('0')) {
            jid = '6' + jid;
        }
        if (!jid.endsWith('@s.whatsapp.net')) {
            jid += '@s.whatsapp.net';
        }

        console.log(`[WhatsApp] Sending invoice to ${jid}`);

        // Send greeting text
        await this.sock.sendMessage(jid, { text: text });

        // Send PDF document
        await this.sock.sendMessage(jid, { 
            document: pdfBuffer, 
            fileName: filename, 
            mimetype: 'application/pdf'
        });

        return true;
    }
}

module.exports = new WhatsAppService();
