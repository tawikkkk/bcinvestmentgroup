// GhostNumber Logic
const regionFormats = {
    'MY': { prefix: '+60', length: 9, pattern: 'XX-XXXX XXXX' },
    'US': { prefix: '+1', length: 10, pattern: '(XXX) XXX-XXXX' }
};

let currentNumber = '';
let currentRegion = 'MY';
let timeLeft = 600; // 10 minutes
let timerInterval;

// DOM Elements
const numberDisplay = document.getElementById('number-addr');
const regionSelect = document.getElementById('domain-select');
const timerText = document.getElementById('timer-text');
const timerProgress = document.getElementById('timer-progress');
const copyBtn = document.getElementById('copy-btn');
const refreshBtn = document.getElementById('refresh-btn');
const forceRefresh = document.getElementById('force-refresh');
const inboxContainer = document.getElementById('inbox-container');
const toast = document.getElementById('toast');

// --- Core Functions ---

function generateRandomNumber() {
    const config = regionFormats[currentRegion];
    let num = '';
    for (let i = 0; i < config.length; i++) {
        num += Math.floor(Math.random() * 10);
    }
    
    // Format based on region
    if (currentRegion === 'MY') {
        currentNumber = `+60 ${num.slice(0, 2)}-${num.slice(2, 6)} ${num.slice(6)}`;
    } else {
        currentNumber = `+1 (${num.slice(0, 3)}) ${num.slice(3, 6)}-${num.slice(6)}`;
    }
    
    numberDisplay.textContent = currentNumber;
    resetTimer();
    clearInbox();
}

function resetTimer() {
    clearInterval(timerInterval);
    timeLeft = 600;
    updateTimerUI();
    
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerUI();
        if (timeLeft <= 0) {
            generateRandomNumber();
        }
    }, 1000);
}

function updateTimerUI() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    timerText.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    const percentage = (timeLeft / 600) * 100;
    timerProgress.style.width = `${percentage}%`;
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}

async function copyToClipboard() {
    try {
        await navigator.clipboard.writeText(currentNumber);
        showToast('Number Copied!');
    } catch (err) {
        showToast('Failed to copy');
    }
}

function clearInbox() {
    inboxContainer.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">📥</div>
            <p>Waiting for verification code...</p>
        </div>
    `;
}

// --- Simulation Logic ---

const mockSMS = [
    { from: 'Google', subject: 'G-110293 is your Google verification code.' },
    { from: 'WhatsApp', subject: 'Your WhatsApp code: 827-110' },
    { from: 'Facebook', subject: '281902 is your Facebook security code.' },
    { from: 'Telegram', subject: 'Telegram code: 88201' },
    { from: 'Microsoft', subject: 'Microsoft account security code: 4429' },
    { from: 'Hostinger', subject: 'Your login code for bcinvestmentgroup.online is: 771029' }
];

function simulateIncomingSMS() {
    const msg = mockSMS[Math.floor(Math.random() * mockSMS.length)];
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    const div = document.createElement('div');
    div.className = 'inbox-item';
    div.style.animation = 'slideIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
    
    div.innerHTML = `
        <style>
            .inbox-item {
                background: rgba(255, 255, 255, 0.03);
                border: 1px solid rgba(255, 255, 255, 0.05);
                border-radius: 12px;
                padding: 16px;
                cursor: pointer;
                transition: transform 0.2s ease, background 0.2s ease;
            }
            .inbox-item:hover {
                background: rgba(255, 255, 255, 0.06);
                transform: scale(1.02);
            }
            .inbox-item-header {
                display: flex;
                justify-content: space-between;
                margin-bottom: 8px;
            }
            .inbox-from {
                font-size: 0.8rem;
                font-weight: 800;
                color: #10b981;
                text-transform: uppercase;
                letter-spacing: 1px;
            }
            .inbox-time {
                font-size: 0.7rem;
                color: #9499c3;
            }
            .inbox-subject {
                font-size: 1rem;
                font-weight: 600;
                color: #ffffff;
                line-height: 1.4;
            }
            @keyframes slideIn {
                from { opacity: 0; transform: translateX(-30px); }
                to { opacity: 1; transform: translateX(0); }
            }
        </style>
        <div class="inbox-item-header">
            <span class="inbox-from">${msg.from}</span>
            <span class="inbox-time">${time}</span>
        </div>
        <div class="inbox-subject">${msg.subject}</div>
    `;
    
    // Remove empty state if first message
    const empty = inboxContainer.querySelector('.empty-state');
    if (empty) empty.remove();
    
    inboxContainer.prepend(div);
}

// --- Event Listeners ---

regionSelect.addEventListener('change', (e) => {
    currentRegion = e.target.value;
    generateRandomNumber();
    showToast(`Switched to ${currentRegion === 'MY' ? 'Malaysia' : 'USA'}`);
});

copyBtn.addEventListener('click', copyToClipboard);

refreshBtn.addEventListener('click', () => {
    generateRandomNumber();
    showToast('New Number Generated');
});

forceRefresh.addEventListener('click', () => {
    simulateIncomingSMS();
    showToast('Code requested...');
});

// Init
window.addEventListener('DOMContentLoaded', () => {
    generateRandomNumber();
    
    // Random incoming SMS after 8 seconds
    setTimeout(simulateIncomingSMS, 8000);
});
