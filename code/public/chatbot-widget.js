/**
 * Multi-Brand Chatbot Widget
 * Standalone JavaScript widget for embedding on any website
 *
 * Usage:
 * <script>
 *   (function() {
 *     var chatWidget = document.createElement('script');
 *     chatWidget.src = 'https://your-domain.com/chatbot-widget.js';
 *     chatWidget.setAttribute('data-brand-id', 'brand-uuid');
 *     chatWidget.setAttribute('data-brand-token', 'embed-token');
 *     chatWidget.setAttribute('data-widget-color', '#0070f3');
 *     chatWidget.setAttribute('data-widget-position', 'bottom-right');
 *     document.head.appendChild(chatWidget);
 *   })();
 * </script>
 */

(function () {
  'use strict';

  // Get configuration from script tag attributes
  const scriptTag = document.currentScript || findWidgetScript();

  if (!scriptTag) {
    console.error('[Chatbot Widget] Could not find widget script tag');
    return;
  }

  // Configuration from data attributes
  const CONFIG = {
    brandId: scriptTag.getAttribute('data-brand-id'),
    brandToken: scriptTag.getAttribute('data-brand-token'),
    widgetColor: scriptTag.getAttribute('data-widget-color') || '#0070f3',
    widgetPosition: scriptTag.getAttribute('data-widget-position') || 'bottom-right',
    // API URL should be where the widget script is hosted (the dashboard domain)
    apiBaseUrl: scriptTag.getAttribute('data-api-url') || new URL(scriptTag.src).origin
  };

  // Validate required config
  if (!CONFIG.brandToken) {
    console.error('[Chatbot Widget] Missing data-brand-token attribute');
    return;
  }

  // State
  let isOpen = false;
  let sessionId = getOrCreateSessionId();
  let conversationHistory = loadConversationHistory();
  let isLoading = false;

  // Initialize
  init();

  function findWidgetScript() {
    const scripts = document.querySelectorAll('script[data-brand-token]');
    return scripts.length > 0 ? scripts[scripts.length - 1] : null;
  }

  function init() {
    // Create widget elements
    createStyles();
    createBubble();
    createChatWindow();

    // Event listeners
    document.getElementById('chatbot-bubble').addEventListener('click', toggleChat);
    document.getElementById('chatbot-close').addEventListener('click', toggleChat);
    document.getElementById('chatbot-minimize').addEventListener('click', toggleChat);
    document.getElementById('chatbot-send').addEventListener('click', sendMessage);
    document.getElementById('chatbot-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    // Restore conversation history
    if (conversationHistory.length > 0) {
      conversationHistory.forEach(msg => {
        addMessageToUI(msg.content, msg.role === 'user' ? 'user' : 'bot', false);
      });
    } else {
      // Add welcome message
      addMessage('Hi! How can I help you today?', 'bot');
    }

    console.log('[Chatbot Widget] Initialized successfully');
  }

  function createStyles() {
    const style = document.createElement('style');
    const position = CONFIG.widgetPosition;
    const color = CONFIG.widgetColor;

    style.textContent = `
      #chatbot-bubble {
        position: fixed;
        ${position.includes('right') ? 'right: 20px;' : 'left: 20px;'}
        ${position.includes('top') ? 'top: 20px;' : 'bottom: 20px;'}
        width: 60px;
        height: 60px;
        background: ${color};
        border-radius: 50%;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9998;
        transition: transform 0.2s, box-shadow 0.2s;
      }

      #chatbot-bubble:hover {
        transform: scale(1.05);
        box-shadow: 0 6px 16px rgba(0,0,0,0.2);
      }

      #chatbot-bubble svg {
        width: 28px;
        height: 28px;
        color: white;
      }

      #chatbot-window {
        position: fixed;
        ${position.includes('right') ? 'right: 20px;' : 'left: 20px;'}
        ${position.includes('top') ? 'top: 20px;' : 'bottom: 90px;'}
        width: 380px;
        max-width: calc(100vw - 40px);
        height: 600px;
        max-height: calc(100vh - 120px);
        background: white;
        border-radius: 16px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.12);
        display: none;
        flex-direction: column;
        z-index: 9999;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }

      #chatbot-window.open {
        display: flex;
      }

      #chatbot-header {
        background: ${color};
        color: white;
        padding: 16px 20px;
        border-radius: 16px 16px 0 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      #chatbot-header h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
      }

      #chatbot-header-actions {
        display: flex;
        gap: 8px;
      }

      #chatbot-minimize,
      #chatbot-close {
        background: none;
        border: none;
        color: white;
        cursor: pointer;
        padding: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0.8;
        transition: opacity 0.2s;
      }

      #chatbot-minimize:hover,
      #chatbot-close:hover {
        opacity: 1;
      }

      #chatbot-minimize svg,
      #chatbot-close svg {
        width: 20px;
        height: 20px;
      }

      #chatbot-messages {
        flex: 1;
        overflow-y: auto;
        padding: 20px;
        background: #f9fafb;
      }

      .chatbot-message {
        margin-bottom: 16px;
        display: flex;
        gap: 8px;
      }

      .chatbot-message.user {
        flex-direction: row-reverse;
      }

      .chatbot-message-content {
        max-width: 75%;
        padding: 10px 14px;
        border-radius: 12px;
        font-size: 14px;
        line-height: 1.5;
        word-wrap: break-word;
      }

      .chatbot-message.bot .chatbot-message-content {
        background: white;
        color: #1f2937;
        border: 1px solid #e5e7eb;
      }

      .chatbot-message.user .chatbot-message-content {
        background: ${color};
        color: white;
      }

      .chatbot-typing {
        display: inline-block;
        padding: 10px 14px;
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 12px;
      }

      .chatbot-typing span {
        height: 8px;
        width: 8px;
        background: #9ca3af;
        border-radius: 50%;
        display: inline-block;
        margin-right: 4px;
        animation: typing 1.4s infinite;
      }

      .chatbot-typing span:nth-child(2) {
        animation-delay: 0.2s;
      }

      .chatbot-typing span:nth-child(3) {
        animation-delay: 0.4s;
      }

      @keyframes typing {
        0%, 60%, 100% { transform: translateY(0); }
        30% { transform: translateY(-8px); }
      }

      #chatbot-input-container {
        padding: 16px;
        border-top: 1px solid #e5e7eb;
        background: white;
        border-radius: 0 0 16px 16px;
        display: flex;
        gap: 8px;
      }

      #chatbot-input {
        flex: 1;
        border: 1px solid #d1d5db;
        border-radius: 8px;
        padding: 10px 12px;
        font-size: 14px;
        font-family: inherit;
        outline: none;
        resize: none;
        max-height: 100px;
      }

      #chatbot-input:focus {
        border-color: ${color};
      }

      #chatbot-send {
        background: ${color};
        color: white;
        border: none;
        border-radius: 8px;
        padding: 10px 16px;
        cursor: pointer;
        font-weight: 500;
        font-size: 14px;
        transition: opacity 0.2s;
      }

      #chatbot-send:hover {
        opacity: 0.9;
      }

      #chatbot-send:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      @media (max-width: 480px) {
        #chatbot-window {
          width: calc(100vw - 40px);
          height: calc(100vh - 120px);
        }
      }
    `;
    document.head.appendChild(style);
  }

  function createBubble() {
    const bubble = document.createElement('div');
    bubble.id = 'chatbot-bubble';
    bubble.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
      </svg>
    `;
    document.body.appendChild(bubble);
  }

  function createChatWindow() {
    const window = document.createElement('div');
    window.id = 'chatbot-window';
    window.innerHTML = `
      <div id="chatbot-header">
        <h3>Chat Support</h3>
        <div id="chatbot-header-actions">
          <button id="chatbot-minimize" title="Minimize">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4" />
            </svg>
          </button>
          <button id="chatbot-close" title="Close">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
      <div id="chatbot-messages"></div>
      <div id="chatbot-input-container">
        <textarea
          id="chatbot-input"
          placeholder="Type your message..."
          rows="1"
        ></textarea>
        <button id="chatbot-send">Send</button>
      </div>
    `;
    document.body.appendChild(window);
  }

  function toggleChat() {
    isOpen = !isOpen;
    const window = document.getElementById('chatbot-window');

    if (isOpen) {
      window.classList.add('open');
      document.getElementById('chatbot-input').focus();
    } else {
      window.classList.remove('open');
    }
  }

  function addMessage(text, sender = 'bot') {
    // Add to history
    conversationHistory.push({
      role: sender === 'user' ? 'user' : 'assistant',
      content: text,
    });
    saveConversationHistory();

    // Add to UI
    addMessageToUI(text, sender, true);
  }

  function addMessageToUI(text, sender, scroll = true) {
    const messagesContainer = document.getElementById('chatbot-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `chatbot-message ${sender}`;

    const contentDiv = document.createElement('div');
    contentDiv.className = 'chatbot-message-content';
    contentDiv.textContent = escapeHtml(text);

    messageDiv.appendChild(contentDiv);
    messagesContainer.appendChild(messageDiv);

    // Scroll to bottom
    if (scroll) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function showTyping() {
    const messagesContainer = document.getElementById('chatbot-messages');
    const typingDiv = document.createElement('div');
    typingDiv.id = 'chatbot-typing-indicator';
    typingDiv.className = 'chatbot-message bot';
    typingDiv.innerHTML = `
      <div class="chatbot-typing">
        <span></span>
        <span></span>
        <span></span>
      </div>
    `;
    messagesContainer.appendChild(typingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function hideTyping() {
    const typing = document.getElementById('chatbot-typing-indicator');
    if (typing) typing.remove();
  }

  async function sendMessage() {
    const input = document.getElementById('chatbot-input');
    const message = input.value.trim();

    if (!message || isLoading) return;

    // Add user message
    addMessage(message, 'user');
    input.value = '';

    // Show typing indicator
    showTyping();
    isLoading = true;
    document.getElementById('chatbot-send').disabled = true;

    try {
      const response = await fetch(`${CONFIG.apiBaseUrl}/api/chatbot/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          brandToken: CONFIG.brandToken,
          brandId: CONFIG.brandId,
          message: message,
          sessionId: sessionId,
          conversationHistory: conversationHistory.slice(-10), // Last 10 messages
          metadata: {
            page: window.location.href,
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString(),
          },
        }),
      });

      const result = await response.json();

      hideTyping();

      if (result.success && result.data.reply) {
        addMessage(result.data.reply, 'bot');
      } else {
        addMessage('Sorry, I encountered an error. Please try again.', 'bot');
        console.error('[Chatbot Widget] Error:', result.error);
      }
    } catch (error) {
      hideTyping();
      addMessage('Sorry, I\'m having trouble connecting. Please try again later.', 'bot');
      console.error('[Chatbot Widget] Network error:', error);
    } finally {
      isLoading = false;
      document.getElementById('chatbot-send').disabled = false;
      input.focus();
    }
  }

  function getOrCreateSessionId() {
    let sessionId = localStorage.getItem('chatbot_session_id');
    if (!sessionId) {
      sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('chatbot_session_id', sessionId);
    }
    return sessionId;
  }

  function saveConversationHistory() {
    try {
      localStorage.setItem('chatbot_history', JSON.stringify(conversationHistory));
    } catch (e) {
      console.error('[Chatbot Widget] Failed to save conversation history:', e);
    }
  }

  function loadConversationHistory() {
    try {
      const saved = localStorage.getItem('chatbot_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('[Chatbot Widget] Failed to load conversation history:', e);
      return [];
    }
  }
})();
