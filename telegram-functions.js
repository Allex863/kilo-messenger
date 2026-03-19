// ===== TELEGRAM-LIKE ФУНКЦИИ =====

// Реакции
const availableReactions = ['👍', '👎', '❤️', '🔥', '🎉', '😂', '😮', '😢', '😡', '👏'];

// Инициализация реакций
function initReactions() {
  const reactionGrid = document.getElementById('reaction-grid');
  if (!reactionGrid) return;
  
  reactionGrid.innerHTML = '';
  availableReactions.forEach(emoji => {
    const item = document.createElement('div');
    item.className = 'reaction-item';
    item.textContent = emoji;
    item.addEventListener('click', () => sendReaction(emoji));
    reactionGrid.appendChild(item);
  });
}

// Отправка реакции
function sendReaction(emoji) {
  if (!currentChat || !selectedMessageId) return;
  
  socket.emit('addReaction', {
    chatId: currentChat.id,
    messageId: selectedMessageId,
    reaction: emoji
  });
  
  hideReactionPanel();
}

// Показать панель реакций
function showReactionPanel(messageId, event) {
  selectedMessageId = messageId;
  const panel = document.getElementById('reaction-panel');
  if (!panel) return;
  
  panel.style.display = 'block';
  panel.style.left = event.pageX + 'px';
  panel.style.top = (event.pageY - 150) + 'px';
}

// Скрыть панель реакций
function hideReactionPanel() {
  const panel = document.getElementById('reaction-panel');
  if (panel) panel.style.display = 'none';
  selectedMessageId = null;
}

// Пересылка сообщений
let messagesToForward = [];

function showForwardModal(messageIds) {
  messagesToForward = Array.isArray(messageIds) ? messageIds : [messageIds];
  const modal = document.getElementById('forward-modal');
  if (!modal) return;
  
  modal.classList.remove('hidden');
  renderForwardChatsList();
}

function renderForwardChatsList() {
  const container = document.getElementById('forward-chats-list');
  if (!container) return;
  
  container.innerHTML = '';
  
  chats.forEach(chat => {
    const chatItem = document.createElement('div');
    chatItem.className = 'chat-item';
    chatItem.dataset.chatId = chat.id;
    
    const isGroup = chat.type !== 'private';
    const name = isGroup ? chat.name : chat.participants.find(p => p !== currentUser.username);
    const user = users.find(u => u.username === name);
    const displayName = isGroup ? chat.name : user?.displayName || name;
    
    chatItem.innerHTML = `
      <div class="avatar-container">
        ${chat.avatar 
          ? `<img class="avatar" src="${chat.avatar}" alt="">`
          : `<div class="avatar-placeholder">${displayName.charAt(0).toUpperCase()}</div>`
        }
      </div>
      <div class="chat-item-content">
        <div class="chat-item-name">${escapeHtml(displayName)}</div>
      </div>
    `;
    
    chatItem.addEventListener('click', () => {
      chatItem.classList.toggle('selected');
    });
    
    container.appendChild(chatItem);
  });
}

function confirmForward() {
  const selectedChats = document.querySelectorAll('#forward-chats-list .chat-item.selected');
  if (selectedChats.length === 0) {
    alert('Выберите хотя бы один чат');
    return;
  }
  
  selectedChats.forEach(item => {
    const chatId = item.dataset.chatId;
    socket.emit('forwardMessages', {
      chatId,
      messageIds: messagesToForward,
      fromChatId: currentChat.id
    });
  });
  
  document.getElementById('forward-modal').classList.add('hidden');
  messagesToForward = [];
  showNotification('Переслано', `Сообщения пересланы в ${selectedChats.length} чат(ов)`);
}

// Поиск в чате
function showSearchInChat() {
  const modal = document.getElementById('search-modal');
  if (!modal) return;
  
  modal.classList.remove('hidden');
  document.getElementById('search-in-chat-input').focus();
}

function searchInChat(query) {
  const results = document.getElementById('search-results');
  if (!results || !currentChat) return;
  
  results.innerHTML = '';
  
  const chatMessages = messages[currentChat.id] || [];
  const found = chatMessages.filter(m => 
    m.text && m.text.toLowerCase().includes(query.toLowerCase())
  );
  
  if (found.length === 0) {
    results.innerHTML = '<div class="empty-chats"><p>Ничего не найдено</p></div>';
    return;
  }
  
  found.forEach(msg => {
    const item = document.createElement('div');
    item.className = 'search-result-item';
    
    const highlightedText = msg.text.replace(
      new RegExp(query, 'gi'), 
      match => `<mark>${match}</mark>`
    );
    
    item.innerHTML = `
      <div class="search-result-text">${highlightedText}</div>
      <div class="search-result-meta">${formatMessageTime(new Date(msg.timestamp))}</div>
    `;
    
    item.addEventListener('click', () => {
      scrollToMessage(msg.id);
      document.getElementById('search-modal').classList.add('hidden');
    });
    
    results.appendChild(item);
  });
}

// Прокрутка к сообщению
function scrollToMessage(messageId) {
  const msgElement = document.querySelector(`[data-message-id="${messageId}"]`);
  if (msgElement) {
    msgElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    msgElement.style.animation = 'pulse 0.5s ease';
    setTimeout(() => {
      msgElement.style.animation = '';
    }, 500);
  }
}

// Удаление сообщений для всех
function deleteMessageForAll(messageId) {
  if (!currentChat) return;
  
  socket.emit('deleteMessage', {
    messageId,
    deleteForAll: true
  });
}

// Редактирование сообщения
function editMessage(messageId, newText) {
  if (!currentChat) return;
  
  socket.emit('editMessage', {
    messageId,
    text: newText
  });
}

// Закрепление сообщения
function pinMessage(messageId) {
  if (!currentChat) return;
  
  socket.emit('pinMessage', {
    chatId: currentChat.id,
    messageId
  });
}

// Выбор сообщений
let selectedMessages = [];

function toggleMessageSelection(messageId) {
  const index = selectedMessages.indexOf(messageId);
  if (index > -1) {
    selectedMessages.splice(index, 1);
  } else {
    selectedMessages.push(messageId);
  }
  
  renderMessages(messages[currentChat.id] || []);
  updateSelectionBar();
}

function updateSelectionBar() {
  // TODO: Добавить панель действий для выбранных сообщений
  if (selectedMessages.length > 0) {
    console.log('Выбрано сообщений:', selectedMessages.length);
  }
}

// Избранное (Saved Messages)
function openSavedMessages() {
  // Создаём специальный чат для избранных сообщений
  const savedChat = {
    id: 'saved',
    type: 'private',
    name: 'Избранное',
    participants: [currentUser.username],
    isSaved: true
  };
  
  openChat(savedChat);
}

// Просмотры сообщений
function updateMessageViews(messageId) {
  socket.emit('updateViews', {
    chatId: currentChat.id,
    messageId
  });
}

// Статистика канала
function showChannelStats(chatId) {
  socket.emit('getChannelStats', { chatId });
}

// Экспорт чата
function exportChat(chatId, format = 'json') {
  socket.emit('exportChat', { chatId, format });
}

// Очистка истории чата
function clearChatHistory(chatId, deleteForAll = false) {
  if (!confirm('Вы уверены, что хотите очистить историю чата?')) return;
  
  socket.emit('clearChat', {
    chatId,
    deleteForAll
  });
}

// Блокировка пользователя
function blockUser(username) {
  socket.emit('blockUser', { username });
  showNotification('Пользователь заблокирован', '@' + username);
}

// Разблокировка пользователя
function unblockUser(username) {
  socket.emit('unblockUser', { username });
}

// Уведомления для чата
function toggleChatNotifications(chatId, enabled) {
  socket.emit('toggleChatNotifications', { chatId, enabled });
}

// Архивация чата
function archiveChat(chatId) {
  socket.emit('archiveChat', { chatId });
}

// Закрепление чата
function pinChat(chatId) {
  socket.emit('pinChat', { chatId });
}

// Пометить как прочитанное
function markAsRead(chatId) {
  socket.emit('markAsRead', { chatId });
}

// Глобальные функции
window.initReactions = initReactions;
window.showReactionPanel = showReactionPanel;
window.hideReactionPanel = hideReactionPanel;
window.showForwardModal = showForwardModal;
window.confirmForward = confirmForward;
window.showSearchInChat = showSearchInChat;
window.searchInChat = searchInChat;
window.scrollToMessage = scrollToMessage;
window.deleteMessageForAll = deleteMessageForAll;
window.editMessage = editMessage;
window.pinMessage = pinMessage;
window.toggleMessageSelection = toggleMessageSelection;
window.openSavedMessages = openSavedMessages;
window.blockUser = blockUser;
window.unblockUser = unblockUser;
