/* ============================================
   BC INVESTMENT GROUP — Admin Chat System
   ============================================ */

class AdminChat {
  constructor() {
    this.stream = null;
    this.admins = [];
    this.messages = [];
    this.currentChatUserId = null;
    this.unreadCounts = {}; // { userId: count }
    this.replyToMessageId = null;
    this.init();
  }

  get isOpen() {
    return !!document.getElementById('inline-chat-container');
  }

  toggle() {
    if (typeof navigateTo === 'function') {
      const isRoot = currentUser && parseInt(currentUser.id) === 1;
      if (isRoot) {
        // System Admin: Redirect to the chat tab
        if (typeof adminCurrentTab !== 'undefined') {
          adminCurrentTab = 'chat';
          renderAdminDashboard();
        }
      } else {
        // Sub-admin: Toggle chat tab
        if (typeof adminCurrentTab !== 'undefined') {
          adminCurrentTab = 'chat';
          renderAdminDashboard();
        }
      }
    }
  }

  init() {
    if (!currentUser || currentUser.role !== 'admin') return;

    this.connect();
    this.loadAdmins();
    this.setupEventListeners();
  }

  // --- Rendering UI natively inside a container ---
  mountInline(container) {
    try {
      if (!container) return;
      
      container.innerHTML = `
        <!-- LEFT PANE (Inbox) -->
        <div class="chat-pane chat-left-pane">
          <div class="chat-pane-header">
            <div style="flex:1;">Chats <svg style="float:right; width:20px; color:#8696a0;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></div>
          </div>
          <div class="chat-search-container">
            <input type="text" class="chat-search-input" placeholder="Search" onkeyup="window.adminChat.filterInbox(this.value)">
          </div>
          <div id="chat-admin-list" class="chat-messages" style="padding:0; flex:1; background:transparent;">
            <!-- Admin list injected here -->
          </div>
        </div>

        <!-- RIGHT PANE (Conversation) -->
        <div class="chat-pane chat-right-pane">
          <div class="chat-pane-header">
            <div class="chat-title" id="chat-active-name" style="flex:1;">
              <!-- Select an Admin... -->
            </div>
          </div>
          
          <div id="chat-messages" class="chat-messages">
            <div class="chat-empty-state">
              <svg viewBox="0 0 24 24" width="80" height="80" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" /><path d="M7 11.5L9.5 14L16 8" /></svg>
              <div style="font-size:18px; margin-bottom:8px;">WhatsApp for Mac</div>
              <div style="font-size:13px; max-width:80%;">Send and receive messages seamlessly.</div>
              <div class="wa-lock-footer">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>
                End-to-end encrypted
              </div>
            </div>
          </div>

          <div id="file-preview-container" class="file-preview-container"></div>
          <div id="reply-preview-container" class="reply-preview-container"></div>

          <div class="chat-input-area" id="chat-input-area" style="opacity:0; pointer-events:none; border-top:none;">
            <label for="chat-file" class="chat-attach-btn" title="Upload Image/File">
              📎
              <input type="file" id="chat-file" hidden onchange="window.adminChat.handleFileSelect(this)">
            </label>
            <input type="text" id="chat-input" placeholder="Type a message..." maxlength="1000">
            <button id="chat-send-btn" class="chat-send-btn" onclick="window.adminChat.sendMessage()">➤</button>
          </div>
        </div>
      `;

      this.renderInbox();
      if (this.currentChatUserId) {
        this.openChat(this.currentChatUserId, document.getElementById('chat-active-name').textContent);
      }
    } catch (e) {
      console.error('Mount failed:', e);
      if (container) container.innerHTML = `<div style="padding:20px; color:#ef4444;">⚠️ Load Error: ${e.message}</div>`;
    }
  }

  connect() {
    if (this.stream) this.stream.close();

    this.stream = new EventSource(`/api/admin/chat/stream?token=${authToken}`);

    this.stream.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'delete') {
        this.messages = this.messages.filter(m => m.id !== data.id);
        if (this.isOpen) this.renderMessages();
      } else if (data.type === 'star') {
        const msg = this.messages.find(m => m.id === data.id);
        if (msg) {
          msg.is_starred = data.is_starred;
          if (this.isOpen) this.renderMessages();
        }
      } else if (data.type === 'pin') {
        const msg = this.messages.find(m => m.id === data.id);
        if (msg) {
          msg.is_pinned = data.is_pinned;
          if (this.isOpen) this.renderMessages();
        }
      } else if (data.type === 'reaction') {
        const msg = this.messages.find(m => m.id === data.messageId);
        if (msg) {
          msg.reactions = data.reactions;
          if (this.isOpen) this.renderMessages();
        }
      } else if (data.id) {
        this.addMessage(data);
      }
    };

    this.stream.onerror = () => {
      console.warn('Chat stream disconnected. Retrying in 5s...');
      this.stream.close();
      setTimeout(() => this.connect(), 5000);
    };
  }

  async loadAdmins() {
    try {
      const data = await api('/admin/chat/admins');
      this.admins = data.admins;
      if (this.isOpen) this.renderInbox();
    } catch (err) {
      console.error('Failed to load admins:', err);
    }
  }

  async openChat(userId, userName) {
    this.currentChatUserId = userId;
    
    // Clear unread count for this user
    this.unreadCounts[userId] = 0;
    this.updateGlobalBadge();
    
    // Re-render inbox to clear badges/highlight selection
    if (this.isOpen) {
      this.renderInbox();
      document.getElementById('chat-active-name').textContent = userName;
      const inputArea = document.getElementById('chat-input-area');
      inputArea.style.opacity = '1';
      inputArea.style.pointerEvents = 'auto';
    }
    
    try {
      const data = await api(`/admin/chat/history?with=${userId}`);
      this.messages = data.messages;
      if (this.isOpen) {
        this.renderMessages();
        setTimeout(() => document.getElementById('chat-input')?.focus(), 100);
      }
    } catch (err) {
      console.error('Failed to load history:', err);
    }
  }

  filterInbox(query) {
    const q = query.toLowerCase();
    const items = document.querySelectorAll('.inbox-item');
    items.forEach(item => {
      const name = item.getAttribute('data-name');
      if (name && name.toLowerCase().includes(q)) {
        item.style.display = 'flex';
      } else {
        item.style.display = 'none';
      }
    });
  }

  formatWhatsAppTime(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const isToday = date.getDate() === now.getDate() && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth() && date.getFullYear() === yesterday.getFullYear();
    
    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (isYesterday) {
      return 'Yesterday';
    } else if (now - date < 7 * 24 * 60 * 60 * 1000) {
      return date.toLocaleDateString([], { weekday: 'long' });
    } else {
      return date.toLocaleDateString([], { year: '2-digit', month: '2-digit', day: '2-digit' });
    }
  }


  addMessage(msg) {
    if (this.messages.find(m => m.id === msg.id)) return; // Prevent duplicate injection
    
    const isMe = msg.sender_id === currentUser.id;
    const relatedUserId = isMe ? parseInt(msg.receiver_id) : parseInt(msg.sender_id);

    // If chat is open with this user, render it
    if (this.currentChatUserId === relatedUserId) {
      this.messages.push(msg);
      this.renderMessages();
      if (!this.isOpen && !isMe) {
        showToast(`New message from ${msg.sender_name}`, 'info');
      }
    } else {
      // Chat is not open, bump unread count
      if (!isMe) {
        this.unreadCounts[relatedUserId] = (this.unreadCounts[relatedUserId] || 0) + 1;
        this.updateGlobalBadge();
        
        if (this.isOpen && !this.currentChatUserId) {
          this.renderInbox(); // Update inbox badge naturally
        } else if (!this.isOpen) {
          showToast(`New message from ${msg.sender_name}`, 'info');
        }
      }
    }
  }

  updateGlobalBadge() {
    const totalUnread = Object.values(this.unreadCounts).reduce((a, b) => a + b, 0);
    const badge = document.getElementById('chat-badge');
    if (badge) {
      if (totalUnread > 0) {
        badge.textContent = totalUnread;
        badge.classList.add('active');
        badge.style.borderColor = 'transparent';
      } else {
        badge.classList.remove('active');
      }
    }
  }

  async sendMessage() {
    if (!this.currentChatUserId) return;

    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    const fileInput = document.getElementById('chat-file');
    const file = fileInput && fileInput.files ? fileInput.files[0] : null;

    if (!text && !file) return;

    const sendBtn = document.getElementById('chat-send-btn');
    if (sendBtn) sendBtn.disabled = true;

    try {
      let fileData = null;
      if (file) {
        fileData = await this.toBase64(file);
      }

      // Optimistic instant clear
      input.value = '';
      if (fileInput) fileInput.value = '';
      this.clearFilePreview();
      const parentId = this.replyToMessageId;
      this.cancelReply();

      const data = await api('/admin/chat/send', {
        method: 'POST',
        body: {
          receiverId: this.currentChatUserId,
          message: text,
          fileData: fileData,
          fileName: file ? file.name : null,
          fileType: file ? file.type : null,
          parentId: parentId
        }
      });

      // Force UI push immediately
      this.addMessage(data);

    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (sendBtn) sendBtn.disabled = false;
      setTimeout(() => input?.focus(), 50);
    }
  }

  toBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
    });
  }

  renderInbox() {
    const list = document.getElementById('chat-admin-list');
    if (!list) return;

    if (this.admins.length === 0) {
      list.innerHTML = `<div style="padding:20px; text-align:center; color:#94a3b8; font-size:13px;">No other admins found.</div>`;
      return;
    }

    list.innerHTML = this.admins.map(admin => {
      const unread = this.unreadCounts[admin.id] || 0;
      const unreadBadge = unread > 0 ? `<div class="inbox-badge">${unread}</div>` : '';
      const initial = admin.name ? admin.name.charAt(0).toUpperCase() : '?';

      const isActive = this.currentChatUserId === admin.id ? 'active' : '';
      
      let previewSnippet = '';
      if (admin.last_message) {
        previewSnippet = admin.last_sender_id === currentUser.id ? `✓ ${admin.last_message}` : admin.last_message;
      } else if (admin.last_file) {
        previewSnippet = admin.last_sender_id === currentUser.id ? `✓ 📷 Photo` : `📷 Photo`;
      }
      
      const timeStr = this.formatWhatsAppTime(admin.last_time);

      return `
        <div class="inbox-item ${isActive}" onclick="adminChat.openChat(${admin.id}, '${escapeHtml(admin.name)}')" data-name="${escapeHtml(admin.name)}">
          <div class="inbox-avatar" style="background: linear-gradient(135deg, hsl(${admin.id * 50 % 360}, 70%, 60%) 0%, hsl(${admin.id * 50 % 360}, 50%, 40%) 100%); display:flex; align-items:center; justify-content:center; color:white; font-size:20px; font-weight:600;">${initial}</div>
          <div class="inbox-info">
            <div class="inbox-header-row">
              <div class="inbox-name">${escapeHtml(admin.name)}</div>
              <div class="inbox-time">${timeStr}</div>
            </div>
            <div class="inbox-preview-row">
              <div class="inbox-preview-text">${escapeHtml(previewSnippet)}</div>
              ${unreadBadge}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  handleFileSelect(input) {
    const file = input.files[0];
    if (!file) {
      this.clearFilePreview();
      return;
    }

    const preview = document.getElementById('file-preview-container');
    if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        preview.innerHTML = `
          <div class="file-preview-item">
            <img src="${url}" alt="preview">
            <button onclick="adminChat.clearFilePreview()">✕</button>
          </div>
        `;
    } else {
        preview.innerHTML = `
          <div class="file-preview-item">
            <div class="file-icon-box">📄</div>
            <div class="file-name-box">${file.name}</div>
            <button onclick="adminChat.clearFilePreview()">✕</button>
          </div>
        `;
    }
    preview.classList.add('active');
  }

  clearFilePreview() {
    const preview = document.getElementById('file-preview-container');
    preview.innerHTML = '';
    preview.classList.remove('active');
    document.getElementById('chat-file').value = '';
  }

  renderMessages() {
    const container = document.getElementById('chat-messages');
    if (!container) return;

    container.innerHTML = this.messages.map(msg => {
      const isMe = msg.sender_id === currentUser.id;
      const isImage = msg.file_type && msg.file_type.startsWith('image/');
      const time = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const isStarred = msg.is_starred === 1;

      return `
        <div class="message-group ${isMe ? 'mine' : 'theirs'}">
          <div class="message-sender">${isMe ? 'You' : escapeHtml(msg.sender_name)}</div>
          <div class="message-bubble" data-id="${msg.id}">
            <div class="message-action-btn" onclick="window.adminChat.openMessageMenu(event, ${msg.id})">
              <svg viewBox="0 0 19 20" width="19" height="20" class=""><path fill="currentColor" d="M3.8 6.7l5.7 5.7 5.7-5.7 1.6 1.6-7.3 7.2-7.3-7.2 1.6-1.6z"></path></svg>
            </div>
            
            ${msg.is_pinned ? `<div class="message-pin-indicator"><svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg> Pinned</div>` : ''}

            ${msg.parent_message_id ? `
              <div class="message-reply-link" onclick="window.adminChat.jumpToMessage(${msg.parent_message_id})">
                <div class="reply-line"></div>
                <div class="reply-content">
                  <div class="reply-name">${msg.parent_sender_id === currentUser.id ? 'You' : 'Admin'}</div>
                  <div class="reply-text">${escapeHtml(msg.parent_text || 'Attachment')}</div>
                </div>
              </div>
            ` : ''}

            ${msg.file_url ? `
              <div class="message-attachment">
                ${isImage ? `
                  <img src="${msg.file_url}" onerror="this.onerror=null; this.outerHTML='<div style=\\'padding:20px; background:rgba(255,255,255,0.05); color:#8696a0; border-radius:8px; font-size:12px; text-align:center;\\'>⚠️ Attachment Missing</div>'" onclick="openModal('Image Preview', '<div style=\\'text-align:center;\\'><img src=\\'${msg.file_url}\\' style=\\'max-width:100%; max-height:70vh; border-radius:8px;\\'></div>')" title="Click to preview">
                ` : `
                  <a href="${msg.file_url}" target="_blank" class="file-download">
                    <span>📄</span>
                    <div class="file-info">
                      <div class="file-name">${escapeHtml(msg.file_name || 'Attached File')}</div>
                      <div class="file-action">Click to download</div>
                    </div>
                  </a>
                `}
              </div>
            ` : ''}
            ${msg.message ? `<div class="message-text">${escapeHtml(msg.message)}</div>` : ''}
            
            ${msg.reactions && msg.reactions.length > 0 ? `
              <div class="message-reactions">
                ${[...new Set(msg.reactions.map(r => r.reaction_type))].map(type => `
                  <div class="reaction-badge" title="${msg.reactions.filter(r => r.reaction_type === type).map(r => r.user_name).join(', ')}">
                    ${type === 'heart' ? '❤️' : type} <span>${msg.reactions.filter(r => r.reaction_type === type).length}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <div class="message-time">
              ${isStarred ? '<svg viewBox="0 0 24 24" width="12" height="12" style="margin-right:4px;"><path fill="#eab308" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>' : ''}
              ${time}
            </div>
          </div>
        </div>
      `;
    }).join('');

    this.scrollToBottom();
  }

  scrollToBottom() {
    const container = document.getElementById('chat-messages');
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }

  setupEventListeners() {
    document.addEventListener('click', (e) => {
      const menu = document.getElementById('chat-context-menu');
      if (menu && menu.classList.contains('active')) {
        menu.classList.remove('active');
        setTimeout(() => menu.style.display = 'none', 100);
      }
    });
  }

  openMessageMenu(event, msgId) {
    try {
      event.stopPropagation();
      let menu = document.getElementById('chat-context-menu');
      if (!menu) {
        menu = document.createElement('div');
        menu.id = 'chat-context-menu';
        menu.className = 'wa-context-menu';
        document.body.appendChild(menu);
      }
      
      // Fill HTML
      const msg = this.messages.find(m => m.id === msgId);
      const isStarred = msg && msg.is_starred === 1;
      const isPinned = msg && msg.is_pinned === 1;

      menu.innerHTML = `
        <div class="wa-menu-item" onclick="window.adminChat.toggleReaction(${msgId}, 'heart')">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg> Heart
        </div>
        <div class="wa-menu-item" onclick="window.adminChat.setReply(${msgId})">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg> Reply
        </div>
        <div class="wa-menu-item" onclick="window.adminChat.toggleStar(${msgId})">
          <svg viewBox="0 0 24 24"><path fill="${isStarred ? '#eab308' : 'currentColor'}" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg> ${isStarred ? 'Unstar' : 'Star'}
        </div>
        <div class="wa-menu-item" onclick="window.adminChat.togglePin(${msgId})">
          <svg viewBox="0 0 24 24"><path fill="${isPinned ? '#ef4444' : 'currentColor'}" d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg> ${isPinned ? 'Unpin' : 'Pin'}
        </div>
        <div class="wa-menu-item" onclick="window.adminChat.copyMessage(${msgId})">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg> Copy
        </div>
        <div class="wa-menu-item" onclick="window.adminChat.showInfo(${msgId})">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg> Info
        </div>
        <div class="wa-menu-sep"></div>
        <div class="wa-menu-item" style="color:#ef4444;" onclick="window.adminChat.deleteMessage(${msgId})">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg> Delete
        </div>
        <div class="wa-menu-sep"></div>
        <div class="wa-menu-item" onclick="showToast('Select coming soon', 'info')">
          <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg> Select messages
        </div>
      `;

      // Position menu visually correctly
      const rect = event.currentTarget.getBoundingClientRect();
      menu.style.display = 'flex';
      
      let top = rect.bottom + 5;
      let right = window.innerWidth - rect.right;
      
      // Anti-clipping upward offset
      if (top + 400 > window.innerHeight) {
        top = rect.top - 400;
      }

      menu.style.top = top + 'px';
      menu.style.right = right + 'px';
      menu.style.left = 'auto';

      // Defer adding active class to allow layout to settle, enabling CSS transition
      setTimeout(() => menu.classList.add('active'), 10);
    }
  }

  copyMessage(id) {
    const msg = this.messages.find(m => m.id === id);
    if (!msg || !msg.message) {
      showToast('Nothing to copy', 'error');
      return;
    }
    navigator.clipboard.writeText(msg.message).then(() => {
      showToast('Copied to clipboard', 'success');
    }).catch(err => {
      showToast('Failed to copy', 'error');
    });
  }

  async deleteMessage(id) {
    if (!confirm('Delete message?')) return;
    try {
      await api(`/admin/chat/message/${id}`, { method: 'DELETE' });
      
      // Optimistic internal delete
      this.messages = this.messages.filter(m => m.id !== id);
      if (this.isOpen) this.renderMessages();
      showToast('Message deleted', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  setReply(id) {
    const msg = this.messages.find(m => m.id === id);
    if (!msg) return;
    
    this.replyToMessageId = id;
    const preview = document.getElementById('reply-preview-container');
    if (preview) {
      preview.innerHTML = `
        <div class="reply-preview">
          <div class="reply-line"></div>
          <div class="reply-body">
            <div class="reply-name">${msg.sender_id === currentUser.id ? 'You' : 'Admin'}</div>
            <div class="reply-text">${escapeHtml(msg.message || 'Attachment')}</div>
          </div>
          <button class="reply-cancel" onclick="window.adminChat.cancelReply()">✕</button>
        </div>
      `;
      preview.classList.add('active');
    }
    document.getElementById('chat-input')?.focus();
  }

  cancelReply() {
    this.replyToMessageId = null;
    const preview = document.getElementById('reply-preview-container');
    if (preview) {
      preview.innerHTML = '';
      preview.classList.remove('active');
    }
  }

  jumpToMessage(id) {
    const el = document.querySelector(`.message-bubble[data-id="${id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('highlight-pulse');
      setTimeout(() => el.classList.remove('highlight-pulse'), 2000);
    }
  }

  async toggleStar(id) {
    try {
      const data = await api(`/admin/chat/star/${id}`, { method: 'POST' });
      const msg = this.messages.find(m => m.id === id);
      if (msg) {
        msg.is_starred = data.is_starred;
        this.renderMessages();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async togglePin(id) {
    try {
      const data = await api(`/admin/chat/pin/${id}`, { method: 'POST' });
      const msg = this.messages.find(m => m.id === id);
      if (msg) {
        msg.is_pinned = data.is_pinned;
        this.renderMessages();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async toggleReaction(id, type) {
    try {
      const data = await api(`/admin/chat/react/${id}`, {
        method: 'POST',
        body: { type }
      });
      // Local update
      const msg = this.messages.find(m => m.id === id);
      if (msg) msg.reactions = data.reactions;
      if (this.isOpen) this.renderMessages();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  showInfo(id) {
    const msg = this.messages.find(m => m.id === id);
    if (!msg) return;

    const fullTime = new Date(msg.created_at).toLocaleString('en-MY', { 
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true 
    });

    openModal('Message Info', `
      <div style="padding: var(--space-md) 0;">
        <div class="card mb-md" style="background: rgba(255,255,255,0.03);">
          <div style="padding: 12px; border-bottom: 1px solid var(--border-color); font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px;">Preview</div>
          <div style="padding: 16px;">
            <div style="font-size: 14px; color: var(--text-primary); margin-bottom: 4px;">${escapeHtml(msg.message || 'Attachment')}</div>
            <div style="font-size: 10px; color: var(--text-muted);">${fullTime}</div>
          </div>
        </div>

        <div style="display: grid; gap: 12px;">
           <div style="display: flex; justify-content: space-between; font-size: 13px;">
              <span style="color: var(--text-muted);">Sender</span>
              <span style="color: var(--text-primary); font-weight: 600;">${escapeHtml(msg.sender_name)} (${msg.sender_role.toUpperCase()})</span>
           </div>
           <div style="display: flex; justify-content: space-between; font-size: 13px;">
              <span style="color: var(--text-muted);">Status</span>
              <span style="color: var(--accent-success);">Delivered</span>
           </div>
           <div style="display: flex; justify-content: space-between; font-size: 13px;">
              <span style="color: var(--text-muted);">Message ID</span>
              <span style="color: var(--text-primary);">#${msg.id}</span>
           </div>
           ${msg.parent_message_id ? `
             <div style="display: flex; justify-content: space-between; font-size: 13px;">
                <span style="color: var(--text-muted);">Replied To</span>
                <span style="color: var(--accent-primary);">#${msg.parent_message_id}</span>
             </div>
           ` : ''}
        </div>
      </div>
      <button class="btn btn-primary btn-block mt-lg" onclick="closeModal()">Close</button>
    `);
  }
}

// Initialization Logic
function startAdminChatLoop() {
  if (typeof currentUser !== 'undefined' && currentUser !== null) {
    if (currentUser.role === 'admin' && !adminChat) {
      try {
        adminChat = new AdminChat();
      } catch (err) {
        console.error('AdminChat init failed:', err);
      }
    } else if (currentUser.role !== 'admin' && adminChat) {
      if (adminChat.stream) adminChat.stream.close();
      adminChat = null;
    }
  }
  
  // Quick poll initially, then slow down
  setTimeout(startAdminChatLoop, adminChat ? 5000 : 200);
}

startAdminChatLoop();
