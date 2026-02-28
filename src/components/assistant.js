/**
 * CarOS — Assistant IA
 */

import { icon } from '../constants/icons.js';
import { escHtml } from '../services/utils.js';

export function render(container) {
  container.innerHTML = `
    <div class="flex flex-col h-full max-h-[calc(100vh-8rem)]">
      <!-- Header -->
      <div class="page-header flex-shrink-0">
        <h1 class="page-title">Assistant IA</h1>
        <button id="btn-clear-chat" class="btn-secondary text-xs">
          Effacer
        </button>
      </div>

      <!-- Messages -->
      <div id="chat-messages" class="flex-1 overflow-y-auto space-y-4 mb-4">
        <div class="flex gap-3">
          <div class="w-8 h-8 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center flex-shrink-0">
            ${icon('message-circle', 16)}
          </div>
          <div class="card flex-1">
            <p class="text-sm">Bonjour ! Je suis l'assistant CarOS. Comment puis-je vous aider ?</p>
          </div>
        </div>
      </div>

      <!-- Input -->
      <div class="flex-shrink-0 flex gap-2">
        <input type="text" id="chat-input" class="input flex-1"
               placeholder="Posez votre question..." />
        <button id="btn-send" class="btn-primary">
          ${icon('send', 16)}
        </button>
      </div>
    </div>
  `;
}

export function init() {
  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('btn-send');
  const clearBtn = document.getElementById('btn-clear-chat');

  if (sendBtn && input) {
    const send = () => {
      const text = input.value.trim();
      if (!text) return;
      appendMessage('user', text);
      input.value = '';
      // TODO: Send to AI backend and display response
      appendMessage('assistant', 'Cette fonctionnalité sera bientôt disponible.');
    };

    sendBtn.addEventListener('click', send);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      const msgs = document.getElementById('chat-messages');
      if (msgs) msgs.innerHTML = '';
    });
  }
}

function appendMessage(role, text) {
  const msgs = document.getElementById('chat-messages');
  if (!msgs) return;

  const isUser = role === 'user';
  const bubble = document.createElement('div');
  bubble.className = 'flex gap-3';
  bubble.innerHTML = `
    <div class="w-8 h-8 ${isUser ? 'bg-gray-200 text-gray-600' : 'bg-brand-100 text-brand-700'}
                rounded-full flex items-center justify-center flex-shrink-0">
      ${icon(isUser ? 'users' : 'message-circle', 16)}
    </div>
    <div class="card flex-1">
      <p class="text-sm">${escHtml(text)}</p>
    </div>
  `;
  msgs.appendChild(bubble);
  msgs.scrollTop = msgs.scrollHeight;
}
