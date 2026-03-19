// ===== Kilo Messenger - Полный клон Telegram =====

// ===== ИНИЦИАЛИЗАЦИЯ =====
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  initDOMElements();
  initSocket();
  initEventListeners();
  renderStickers();
  renderEmojis();
  
  // Проверяем сохранённую сессию
  restoreSession();
}

// Восстановление сессии из localStorage
function restoreSession() {
  const savedSession = localStorage.getItem('kiloSession');
  if (savedSession) {
    try {
      const sessionData = JSON.parse(savedSession);
      if (sessionData.username && sessionData.token) {
        // Пытаемся восстановить сессию
        socket.emit('restoreSession', {
          username: sessionData.username,
          token: sessionData.token
        });
      }
    } catch (e) {
      console.error('Ошибка восстановления сессии:', e);
      localStorage.removeItem('kiloSession');
    }
  }
}

// Генерация токена сессии
function generateSessionToken() {
  return 'session_' + Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15) + 
         Date.now().toString(36);
}

// Глобальные переменные
let socket;
let currentUser = null;
let currentChat = null;
let users = [];
let chats = [];
let messages = {};
let selectedFile = null;
let currentCallId = null;
let localStream = null;
let peerConnection = null;
let isRecording = false;
let audioRecorder = null;
let audioChunks = [];
let replyToMessage = null;
let editingMessageId = null;
let typingTimeout = null;

// Для видеозвонков
let availableCameras = [];
let currentCameraId = null;
let isVideoEnabled = true;
let isAudioEnabled = true;

// WebRTC конфигурация
const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// Пак стикеров
const stickerPack = ['😀', '😂', '😍', '🥰', '😎', '🤔', '😢', '😡', '👍', '👎', '👏', '🙌', '🔥', '❤️', '💔', '✨', '🎉', '🎁', '🍕', '🍔', '☕', '🍺', '🚀', '💻', '📱', '💰', '🏆', '💪', '🧠', '👀', '💯', '✅'];

// Популярные эмодзи
const emojiPack = ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐', '😕', '😟', '🙁', '☹️', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿', '💀', '☠️', '💩', '🤡', '👹', '👺', '👻', '👽', '👾', '🤖'];

// DOM элементы
let authScreen, messengerScreen;
let authTabs, loginForm, registerForm;
let loginUsername, loginPassword, loginError, rememberMe;
let registerUsername, registerDisplayName, registerPassword, registerConfirmPassword, registerError, usernameCheckResult;
let menuBtn, myProfileBtn, myAvatar, myAvatarPlaceholder, myDisplayName, myUsername, newChatBtn;
let searchInput, chatTabs, chatsList;
let backBtn, chatHeader, chatAvatar, chatAvatarPlaceholder, chatDisplayName, chatStatus;
let chatHeaderActions, searchInChatBtn, callAudioBtn, chatMenuBtn;
let pinnedMessage, messagesContainer, messagesList, emptyChat, typingIndicator;
let messageInputContainer, attachBtn, fileInput, emojiBtn, stickerBtn, messageInput, micBtn, sendBtn;
let replyPreview, cancelReplyBtn, filePreview, filePreviewImage, filePreviewIcon, filePreviewName, filePreviewSize, removeFileBtn;
let profileModal, closeProfileModal, editAvatar, editAvatarPlaceholder, editUsername, editDisplayName, editBio, changeAvatarBtn, avatarInput, saveProfileBtn, logoutBtn;
let newChatModal, closeNewChatModal, newChatTabs, privateChatForm, groupChatForm, channelChatForm;
let newChatUsername, createPrivateChatBtn, groupName, groupDescription, groupParticipants, createGroupBtn, channelName, channelDescription, createChannelBtn;
let selectParticipantsModal, closeSelectParticipantsModal, searchParticipants, allUsersList, confirmParticipantsBtn;
let chatAvatarModal, closeChatAvatarModal, chatAvatarPreview, chatAvatarPreviewPlaceholder, chatAvatarInput, selectChatAvatarBtn, saveChatAvatarBtn, removeChatAvatarBtn;
let chatAvatarContainer, changeChatAvatarBtn;
let settingsModal, closeSettingsModal, darkThemeToggle, notificationsToggle, showOnlineToggle, blockedUsersBtn;
let stickerPanel, stickerGrid, closeStickerBtn;
let emojiPanel, emojiGrid;
let contextMenu;
let callModal, callAvatar, callAvatarPlaceholder, callStatus, callParticipantName, callTypeLabel, callVideos, localVideo, remoteVideo, muteBtn, speakerBtn, endCallBtn;
let incomingCallModal, incomingCallAvatar, incomingCallAvatarPlaceholder, incomingCallName, acceptCallBtn, rejectCallBtn;
let notificationsContainer;

// Для выбора участников
let selectedParticipants = [];

function initDOMElements() {
  authScreen = document.getElementById('auth-screen');
  messengerScreen = document.getElementById('messenger-screen');
  
  authTabs = document.querySelectorAll('.auth-tab');
  loginForm = document.getElementById('login-form');
  registerForm = document.getElementById('register-form');
  
  loginUsername = document.getElementById('login-username');
  loginPassword = document.getElementById('login-password');
  loginError = document.getElementById('login-error');
  rememberMe = document.getElementById('remember-me');
  
  registerUsername = document.getElementById('register-username');
  registerDisplayName = document.getElementById('register-display-name');
  registerPassword = document.getElementById('register-password');
  registerConfirmPassword = document.getElementById('register-confirm-password');
  registerError = document.getElementById('register-error');
  usernameCheckResult = document.getElementById('username-check-result');
  
  menuBtn = document.getElementById('menu-btn');
  myProfileBtn = document.getElementById('my-profile-btn');
  myAvatar = document.getElementById('my-avatar');
  myAvatarPlaceholder = document.getElementById('my-avatar-placeholder');
  myDisplayName = document.getElementById('my-display-name');
  myUsername = document.getElementById('my-username');
  newChatBtn = document.getElementById('new-chat-btn');
  
  searchInput = document.getElementById('search-input');
  chatTabs = document.querySelectorAll('.chat-tab');
  chatsList = document.getElementById('chats-list');
  
  backBtn = document.getElementById('back-btn');
  chatAvatar = document.getElementById('chat-avatar');
  chatAvatarPlaceholder = document.getElementById('chat-avatar-placeholder');
  chatDisplayName = document.getElementById('chat-display-name');
  chatStatus = document.getElementById('chat-status');
  chatAvatarContainer = document.getElementById('chat-avatar-container');
  changeChatAvatarBtn = document.getElementById('change-chat-avatar-btn');

  searchInChatBtn = document.getElementById('search-in-chat-btn');
  callAudioBtn = document.getElementById('call-audio-btn');
  chatMenuBtn = document.getElementById('chat-menu-btn');
  
  pinnedMessage = document.getElementById('pinned-message');
  messagesContainer = document.getElementById('messages-container');
  messagesList = document.getElementById('messages-list');
  emptyChat = document.getElementById('empty-chat');
  typingIndicator = document.getElementById('typing-indicator');
  
  messageInputContainer = document.getElementById('message-input-container');
  attachBtn = document.getElementById('attach-btn');
  fileInput = document.getElementById('file-input');
  emojiBtn = document.getElementById('emoji-btn');
  stickerBtn = document.getElementById('sticker-btn');
  messageInput = document.getElementById('message-input');
  micBtn = document.getElementById('mic-btn');
  sendBtn = document.getElementById('send-btn');
  
  replyPreview = document.getElementById('reply-preview');
  cancelReplyBtn = document.getElementById('cancel-reply-btn');
  filePreview = document.getElementById('file-preview');
  filePreviewImage = document.getElementById('file-preview-image');
  filePreviewIcon = document.getElementById('file-preview-icon');
  filePreviewName = document.getElementById('file-preview-name');
  filePreviewSize = document.getElementById('file-preview-size');
  removeFileBtn = document.getElementById('remove-file-btn');
  
  profileModal = document.getElementById('profile-modal');
  closeProfileModal = document.getElementById('close-profile-modal');
  editAvatar = document.getElementById('edit-avatar');
  editAvatarPlaceholder = document.getElementById('edit-avatar-placeholder');
  editUsername = document.getElementById('edit-username');
  editDisplayName = document.getElementById('edit-display-name');
  editBio = document.getElementById('edit-bio');
  changeAvatarBtn = document.getElementById('change-avatar-btn');
  avatarInput = document.getElementById('avatar-input');
  saveProfileBtn = document.getElementById('save-profile-btn');
  logoutBtn = document.getElementById('logout-btn');
  
  newChatModal = document.getElementById('new-chat-modal');
  closeNewChatModal = document.getElementById('close-new-chat-modal');
  newChatTabs = document.querySelectorAll('.new-chat-tab');
  privateChatForm = document.getElementById('private-chat-form');
  groupChatForm = document.getElementById('group-chat-form');
  channelChatForm = document.getElementById('channel-chat-form');
  
  newChatUsername = document.getElementById('new-chat-username');
  createPrivateChatBtn = document.getElementById('create-private-chat-btn');
  groupName = document.getElementById('group-name');
  groupDescription = document.getElementById('group-description');
  groupParticipants = document.getElementById('group-participants');
  createGroupBtn = document.getElementById('create-group-btn');
  channelName = document.getElementById('channel-name');
  channelDescription = document.getElementById('channel-description');
  createChannelBtn = document.getElementById('create-channel-btn');

  // Модальное окно выбора участников
  selectParticipantsModal = document.getElementById('select-participants-modal');
  closeSelectParticipantsModal = document.getElementById('close-select-participants-modal');
  searchParticipants = document.getElementById('search-participants');
  allUsersList = document.getElementById('all-users-list');
  confirmParticipantsBtn = document.getElementById('confirm-participants-btn');

  // Модальное окно аватара чата
  chatAvatarModal = document.getElementById('chat-avatar-modal');
  closeChatAvatarModal = document.getElementById('close-chat-avatar-modal');
  chatAvatarPreview = document.getElementById('chat-avatar-preview');
  chatAvatarPreviewPlaceholder = document.getElementById('chat-avatar-preview-placeholder');
  chatAvatarInput = document.getElementById('chat-avatar-input');
  selectChatAvatarBtn = document.getElementById('select-chat-avatar-btn');
  saveChatAvatarBtn = document.getElementById('save-chat-avatar-btn');
  removeChatAvatarBtn = document.getElementById('remove-chat-avatar-btn');

  settingsModal = document.getElementById('settings-modal');
  closeSettingsModal = document.getElementById('close-settings-modal');
  darkThemeToggle = document.getElementById('dark-theme-toggle');
  notificationsToggle = document.getElementById('notifications-toggle');
  showOnlineToggle = document.getElementById('show-online-toggle');
  blockedUsersBtn = document.getElementById('blocked-users-btn');
  devicesBtn = document.getElementById('devices-btn');
  devicesModal = document.getElementById('devices-modal');
  closeDevicesModal = document.getElementById('close-devices-modal');
  devicesList = document.getElementById('devices-list');

  stickerPanel = document.getElementById('sticker-panel');
  stickerGrid = document.getElementById('sticker-grid');
  closeStickerBtn = document.getElementById('close-sticker-btn');
  
  emojiPanel = document.getElementById('emoji-panel');
  emojiGrid = document.getElementById('emoji-grid');
  
  contextMenu = document.getElementById('context-menu');
  
  callModal = document.getElementById('call-modal');
  callAvatar = document.getElementById('call-avatar');
  callAvatarPlaceholder = document.getElementById('call-avatar-placeholder');
  callStatus = document.getElementById('call-status');
  callParticipantName = document.getElementById('call-participant-name');
  callTypeLabel = document.getElementById('call-type-label');
  callVideos = document.getElementById('call-videos');
  localVideo = document.getElementById('local-video');
  remoteVideo = document.getElementById('remote-video');
  muteBtn = document.getElementById('mute-btn');
  speakerBtn = document.getElementById('speaker-btn');
  endCallBtn = document.getElementById('end-call-btn');
  
  incomingCallModal = document.getElementById('incoming-call-modal');
  incomingCallAvatar = document.getElementById('incoming-call-avatar');
  incomingCallAvatarPlaceholder = document.getElementById('incoming-call-avatar-placeholder');
  incomingCallName = document.getElementById('incoming-call-name');
  acceptCallBtn = document.getElementById('accept-call-btn');
  rejectCallBtn = document.getElementById('reject-call-btn');
  
  notificationsContainer = document.getElementById('notifications-container');

}

function initSocket() {
  socket = io('http://localhost:3001', {
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000
  });

  socket.on('connect', () => {
    console.log('Подключено к серверу:', socket.id);
  });

  socket.on('connect_error', (error) => {
    console.error('Ошибка подключения:', error);
    alert('Не удалось подключиться к серверу. Убедитесь, что сервер запущен.');
  });

  socket.on('registrationSuccess', (data) => {
    console.log('Регистрация успешна:', data);
    alert('Регистрация успешна! Теперь войдите в систему.');
    switchAuthTab('login');
    // Очищаем форму
    registerUsername.value = '';
    registerDisplayName.value = '';
    registerPassword.value = '';
    registerConfirmPassword.value = '';
    registerError.classList.add('hidden');
    usernameCheckResult.classList.add('hidden');
  });

  socket.on('registrationError', (error) => {
    registerError.textContent = error;
    registerError.classList.remove('hidden');
  });

  socket.on('loginSuccess', (user) => {
    currentUser = user;

    // Сохраняем сессию если выбрана опция "Запомнить меня"
    if (rememberMe && rememberMe.checked) {
      const sessionData = {
        username: user.username,
        token: user.sessionToken || generateSessionToken(),
        savedAt: Date.now()
      };
      localStorage.setItem('kiloSession', JSON.stringify(sessionData));
    }

    // Загружаем тему из localStorage или настроек сервера
    const savedTheme = localStorage.getItem('darkTheme');
    if (savedTheme !== null) {
      const isDark = savedTheme === 'true';
      document.body.classList.toggle('dark-theme', isDark);
      if (darkThemeToggle) darkThemeToggle.checked = isDark;
    } else if (user.settings?.darkTheme) {
      document.body.classList.add('dark-theme');
      if (darkThemeToggle) darkThemeToggle.checked = true;
    }

    showMessenger();
    socket.emit('getChats');
    socket.emit('getAllUsers');
  });

  // Восстановление сессии успешно
  socket.on('sessionRestored', (user) => {
    currentUser = user;
    
    // Загружаем тему из localStorage
    const savedTheme = localStorage.getItem('darkTheme');
    if (savedTheme !== null) {
      const isDark = savedTheme === 'true';
      document.body.classList.toggle('dark-theme', isDark);
      if (darkThemeToggle) darkThemeToggle.checked = isDark;
    } else if (user.settings?.darkTheme) {
      document.body.classList.add('dark-theme');
      if (darkThemeToggle) darkThemeToggle.checked = true;
    }

    showMessenger();
    socket.emit('getChats');
    socket.emit('getAllUsers');
    console.log('Сессия восстановлена:', user.username);
  });

  // Ошибка восстановления сессии
  socket.on('sessionRestoreError', (error) => {
    console.error('Не удалось восстановить сессию:', error);
    localStorage.removeItem('kiloSession');
  });

  socket.on('loginError', (error) => {
    loginError.textContent = error;
    loginError.classList.remove('hidden');
  });

  socket.on('allUsers', (allUsers) => {
    // Обновляем пользователей, сохраняя существующие данные
    allUsers.forEach(newUser => {
      const existingUser = users.find(u => u.username === newUser.username);
      if (existingUser) {
        existingUser.status = newUser.status;
        existingUser.displayName = newUser.displayName;
        existingUser.avatar = newUser.avatar;
      } else {
        users.push(newUser);
      }
    });
    renderChatsList();
  });

  socket.on('usernameCheckResult', ({ username, isTaken }) => {
    usernameCheckResult.classList.remove('hidden');
    if (isTaken) {
      usernameCheckResult.textContent = 'Этот username уже занят';
      usernameCheckResult.className = 'username-check taken';
    } else {
      usernameCheckResult.textContent = 'Доступен';
      usernameCheckResult.className = 'username-check available';
    }
  });

  socket.on('userStatusChanged', (data) => {
    const user = users.find(u => u.username === data.username);
    if (user) {
      user.status = data.status;
      if (data.lastSeen) user.lastSeen = data.lastSeen;
    }
    updateChatStatus();
  });

  socket.on('profileUpdated', (data) => {
    const user = users.find(u => u.username === data.username);
    if (user) {
      user.displayName = data.displayName;
      user.avatar = data.avatar;
      user.bio = data.bio;
    }
    
    // Обновляем чат в списке
    const chat = chats.find(c => c.type === 'private' && c.participants.includes(data.username));
    if (chat) {
      chat.avatar = data.avatar;
      chat.name = data.displayName;
    }
    
    // Обновляем заголовок чата и сообщения
    if (currentChat && currentChat.participants.includes(data.username)) {
      updateChatHeader();
    }
    
    // Перерисовываем чаты для обновления аватарки
    renderChatsList();
  });

  socket.on('chatCreated', (chat) => {
    if (!chats.find(c => c.id === chat.id)) {
      chats.push(chat);
      renderChatsList();
    }
  });

  socket.on('addedToChat', (chat) => {
    if (!chats.find(c => c.id === chat.id)) {
      chats.push(chat);
      renderChatsList();
    }
  });

  socket.on('chatUpdated', (chat) => {
    const index = chats.findIndex(c => c.id === chat.id);
    if (index !== -1) {
      chats[index] = chat;
      renderChatsList();
    }
  });

  socket.on('searchResults', (results) => {
    showSearchResults(results);
  });

  socket.on('chatsList', (userChats) => {
    chats = userChats;
    renderChatsList();
  });

  socket.on('chatHistory', (data) => {
    if (currentChat && data.chatId === currentChat.id) {
      messages[data.chatId] = data.messages;
      renderMessages(data.messages);
    }
  });

  socket.on('receiveMessage', (message) => {
    addMessageToChat(message);
    
    // Показываем уведомление только если чат не активен или окно не в фокусе
    if (currentChat?.id !== message.chatId || document.hidden) {
      showNotification('Новое сообщение', `${message.fromDisplayName}: ${message.text.substring(0, 50)}`);
    }
  });

  socket.on('messageSent', (message) => {
    addMessageToChat(message);
  });

  socket.on('messageEdited', (data) => {
    const chatMessages = messages[data.chatId] || [];
    const msg = chatMessages.find(m => m.id === data.messageId);
    if (msg) {
      msg.text = data.text;
      msg.edited = true;
      msg.editedAt = data.editedAt;
      renderMessages(chatMessages);
    }
  });

  socket.on('messageDeleted', (data) => {
    const chatMessages = messages[data.chatId] || [];
    const msg = chatMessages.find(m => m.id === data.messageId);
    if (msg) {
      if (data.deletedForAll) {
        msg.deleted = true;
        msg.text = 'Сообщение удалено';
      } else {
        msg.hidden = true;
      }
      renderMessages(chatMessages);
    }
  });

  socket.on('messagePinned', (data) => {
    if (currentChat && data.chatId === currentChat.id) {
      const msg = messages[data.chatId]?.find(m => m.id === data.messageId);
      if (msg) {
        showPinnedMessage(msg);
      }
    }
  });

  socket.on('userTyping', (data) => {
    if (currentChat && data.chatId === currentChat.id) {
      showTypingIndicator(data.displayName);
    }
  });

  socket.on('fileUploaded', (data) => {
    if (window.pendingVideoNoteDuration && data.type === 'video/webm') {
      socket.emit('sendMessage', {
        chatId: currentChat.id,
        text: 'Видео-кружок',
        type: 'video-note',
        fileUrl: data.fileUrl,
        fileName: data.fileName,
        fileSize: data.fileSize,
        duration: window.pendingVideoNoteDuration
      });
      window.pendingVideoNoteDuration = null;
    } else if (window.pendingAudioDuration && data.type === 'audio/webm') {
      socket.emit('sendMessage', {
        chatId: currentChat.id,
        text: 'Голосовое сообщение',
        type: 'audio',
        fileUrl: data.fileUrl,
        fileName: data.fileName,
        fileSize: data.fileSize,
        duration: window.pendingAudioDuration
      });
      window.pendingAudioDuration = null;
    } else {
      socket.emit('sendMessage', {
        chatId: currentChat.id,
        text: data.fileName,
        type: data.type.startsWith('image/') ? 'image' : 'file',
        fileUrl: data.fileUrl,
        fileName: data.fileName,
        fileSize: data.fileSize
      });
      clearFilePreview();
    }
  });

  socket.on('incomingCall', (call) => {
    currentCallId = call.id;
    showIncomingCallModal(call);
  });

  socket.on('callInitiated', (callData) => {
    currentCallId = callData.id;
    // Обновляем статус и отображаем аватарку
    if (callStatus) callStatus.textContent = 'Звонок...';
    showCallModal(callData);
  });

  socket.on('callAccepted', async () => {
    if (callStatus) callStatus.textContent = 'Подключено';
    if (localStream && peerConnection) {
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      socket.emit('offer', { callId: currentCallId, offer });
    }
  });

  socket.on('callRejected', () => {
    closeCallModal();
    alert('Абонент отклонил звонок');
  });

  socket.on('callEnded', (data) => {
    closeCallModal();
    cleanupCall();
    stopRingtone();
    
    // Добавляем сообщение о завершённом звонке в чат
    if (currentChat && data.chatId === currentChat.id) {
      const callMessage = {
        id: generateId(),
        chatId: data.chatId,
        type: 'call',
        callType: data.callType || 'audio',
        duration: data.duration || 0,
        from: data.from,
        fromDisplayName: data.fromDisplayName,
        timestamp: new Date().toISOString(),
        isIncoming: data.isIncoming
      };
      addMessageToChat(callMessage);
    }
  });

  socket.on('offer', async (data) => {
    if (!peerConnection) await setupPeerConnection();
    await peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    socket.emit('answer', { callId: data.callId, answer });
  });

  socket.on('answer', async (data) => {
    if (peerConnection) {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
    }
  });

  socket.on('iceCandidate', async (data) => {
    if (peerConnection && data.candidate) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (e) {
        console.error('Error adding ICE candidate:', e);
      }
    }
  });

  socket.on('notification', (data) => {
    showNotification(data.from, data.text);
  });

  socket.on('settingsUpdated', (settings) => {
    if (settings.darkTheme) {
      document.body.classList.add('dark-theme');
      darkThemeToggle.checked = true;
    } else {
      document.body.classList.remove('dark-theme');
      darkThemeToggle.checked = false;
    }
  });
}

function initEventListeners() {
  // Вкладки авторизации
  if (authTabs && authTabs.length > 0) {
    authTabs.forEach(tab => {
      tab.addEventListener('click', () => switchAuthTab(tab.dataset.tab));
    });
  }

  // Формы - с проверкой на существование
  if (loginForm) loginForm.addEventListener('submit', handleLogin);
  if (registerForm) registerForm.addEventListener('submit', handleRegister);

  // Проверка username - с проверкой на существование
  let usernameCheckTimeout;
  if (registerUsername) {
    registerUsername.addEventListener('input', () => {
      clearTimeout(usernameCheckTimeout);
      const username = registerUsername.value.trim();
      if (username.length >= 2) {
        usernameCheckTimeout = setTimeout(() => socket.emit('checkUsername', username), 500);
      } else if (usernameCheckResult) {
        usernameCheckResult.classList.add('hidden');
      }
    });
  }

  // Меню и профиль - ПРОВЕРКА НА СУЩЕСТВОВАНИЕ
  const dropdownMenu = document.getElementById('dropdown-menu');
  if (menuBtn) menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (dropdownMenu) {
      dropdownMenu.style.display = dropdownMenu.style.display === 'none' ? 'block' : 'none';
    }
  });
  
  // Обработчики выпадающего меню
  const dropdownSettings = document.getElementById('dropdown-settings');
  const dropdownProfile = document.getElementById('dropdown-profile');
  const dropdownNewChat = document.getElementById('dropdown-new-chat');
  const dropdownLogout = document.getElementById('dropdown-logout');
  
  if (dropdownSettings) dropdownSettings.addEventListener('click', () => {
    if (settingsModal) settingsModal.classList.remove('hidden');
    if (dropdownMenu) dropdownMenu.style.display = 'none';
  });
  if (dropdownProfile) dropdownProfile.addEventListener('click', () => {
    openProfileModal();
    if (dropdownMenu) dropdownMenu.style.display = 'none';
  });
  if (dropdownNewChat) dropdownNewChat.addEventListener('click', () => {
    if (newChatModal) newChatModal.classList.remove('hidden');
    if (dropdownMenu) dropdownMenu.style.display = 'none';
  });
  if (dropdownLogout) dropdownLogout.addEventListener('click', () => {
    logout();
    if (dropdownMenu) dropdownMenu.style.display = 'none';
  });
  
  // Закрытие меню при клике вне
  document.addEventListener('click', () => {
    if (dropdownMenu) dropdownMenu.style.display = 'none';
  });

  if (myProfileBtn) myProfileBtn.addEventListener('click', openProfileModal);
  if (newChatBtn) newChatBtn.addEventListener('click', () => {
    if (newChatModal) newChatModal.classList.remove('hidden');
  });

  // Поиск - с проверкой
  if (searchInput) searchInput.addEventListener('input', handleSearch);

  // Вкладки чатов - с проверкой
  if (chatTabs && chatTabs.length > 0) {
    chatTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        chatTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderChatsList();
      });
    });
  }

  // Навигация - с проверкой
  if (backBtn) backBtn.addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('show');
  });

  // Отправка сообщений - с проверкой
  if (sendBtn) sendBtn.addEventListener('click', sendMessage);
  if (messageInput) {
    messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
    messageInput.addEventListener('input', () => {
      if (currentChat) {
        clearTimeout(typingTimeout);
        socket.emit('typing', { chatId: currentChat.id });
        typingTimeout = setTimeout(() => {}, 1000);
      }
    });
  }

  // Файлы - с проверкой
  if (attachBtn) attachBtn.addEventListener('click', () => { if (fileInput) fileInput.click(); });
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      handleFileSelect(e);
      setTimeout(() => uploadAndSendFile(), 100);
    });
  }
  if (removeFileBtn) removeFileBtn.addEventListener('click', clearFilePreview);

  // Эмодзи и стикеры - с проверкой
  if (emojiBtn) emojiBtn.addEventListener('click', toggleEmojiPanel);
  if (stickerBtn) stickerBtn.addEventListener('click', toggleStickerPanel);
  if (closeStickerBtn) closeStickerBtn.addEventListener('click', toggleStickerPanel);

  // Голосовые - с проверкой
  if (micBtn) {
    micBtn.addEventListener('mousedown', startRecording);
    micBtn.addEventListener('mouseup', stopRecording);
    micBtn.addEventListener('mouseleave', stopRecording);
    micBtn.addEventListener('touchstart', startRecording);
    micBtn.addEventListener('touchend', stopRecording);
  }

  // Ответ на сообщение - с проверкой
  if (cancelReplyBtn) cancelReplyBtn.addEventListener('click', () => {
    replyToMessage = null;
    if (replyPreview) replyPreview.style.display = 'none';
  });

  // Профиль - с проверкой
  if (closeProfileModal) closeProfileModal.addEventListener('click', closeProfileModalFunc);
  if (profileModal) {
    const profileOverlay = profileModal.querySelector('.modal-overlay');
    if (profileOverlay) profileOverlay.addEventListener('click', closeProfileModalFunc);
  }
  if (saveProfileBtn) saveProfileBtn.addEventListener('click', saveProfile);
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
  if (changeAvatarBtn) changeAvatarBtn.addEventListener('click', () => { if (avatarInput) avatarInput.click(); });
  if (avatarInput) avatarInput.addEventListener('change', handleAvatarChange);

  // Новый чат - с проверкой
  if (closeNewChatModal) closeNewChatModal.addEventListener('click', () => { if (newChatModal) newChatModal.classList.add('hidden'); });
  if (newChatModal) {
    const newChatOverlay = newChatModal.querySelector('.modal-overlay');
    if (newChatOverlay) newChatOverlay.addEventListener('click', () => { newChatModal.classList.add('hidden'); });
  }

  if (newChatTabs && newChatTabs.length > 0) {
    newChatTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        newChatTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        if (privateChatForm) privateChatForm.classList.add('hidden');
        if (groupChatForm) groupChatForm.classList.add('hidden');
        if (channelChatForm) channelChatForm.classList.add('hidden');

        if (tab.dataset.type === 'private' && privateChatForm) privateChatForm.classList.remove('hidden');
        else if (tab.dataset.type === 'group' && groupChatForm) groupChatForm.classList.remove('hidden');
        else if (tab.dataset.type === 'channel' && channelChatForm) channelChatForm.classList.remove('hidden');
      });
    });
  }

  // Новый чат - обработка кнопок
  const findUserBtn = document.getElementById('find-user-btn');
  if (findUserBtn) findUserBtn.addEventListener('click', findUser);
  if (createGroupBtn) createGroupBtn.addEventListener('click', createGroupChat);
  if (createChannelBtn) createChannelBtn.addEventListener('click', createChannel);
  
  // Выбор участников
  const addParticipantsBtn = document.getElementById('add-participants-btn');
  if (addParticipantsBtn) addParticipantsBtn.addEventListener('click', openSelectParticipantsModal);
  if (closeSelectParticipantsModal) closeSelectParticipantsModal.addEventListener('click', () => { if (selectParticipantsModal) selectParticipantsModal.classList.add('hidden'); });
  if (selectParticipantsModal) {
    const selectOverlay = selectParticipantsModal.querySelector('.modal-overlay');
    if (selectOverlay) selectOverlay.addEventListener('click', () => { selectParticipantsModal.classList.add('hidden'); });
  }
  if (confirmParticipantsBtn) confirmParticipantsBtn.addEventListener('click', confirmParticipants);
  if (searchParticipants) searchParticipants.addEventListener('input', searchParticipantsHandler);

  // Настройки - с проверкой
  if (closeSettingsModal) closeSettingsModal.addEventListener('click', () => { if (settingsModal) settingsModal.classList.add('hidden'); });
  if (darkThemeToggle) darkThemeToggle.addEventListener('change', toggleDarkTheme);
  if (notificationsToggle) notificationsToggle.addEventListener('change', toggleNotifications);
  if (showOnlineToggle) showOnlineToggle.addEventListener('change', toggleShowOnline);
  if (devicesBtn) devicesBtn.addEventListener('click', openDevicesModal);
  if (closeDevicesModal) closeDevicesModal.addEventListener('click', () => { if (devicesModal) devicesModal.classList.add('hidden'); });
  if (devicesModal) {
    const devicesOverlay = devicesModal.querySelector('.modal-overlay');
    if (devicesOverlay) devicesOverlay.addEventListener('click', () => { devicesModal.classList.add('hidden'); });
  }

  // Контекстное меню
  document.addEventListener('click', (e) => {
    if (contextMenu && !contextMenu.contains(e.target)) {
      contextMenu.style.display = 'none';
    }
  });

  if (contextMenu) {
    contextMenu.addEventListener('click', (e) => {
      const action = e.target.closest('.context-item')?.dataset.action;
      if (action) handleContextMenuAction(action);
    });
  }

  // Звонки - ПРОВЕРКА
  if (callAudioBtn) callAudioBtn.addEventListener('click', () => startCall('audio'));
  if (endCallBtn) endCallBtn.addEventListener('click', endCall);
  if (muteBtn) muteBtn.addEventListener('click', toggleMute);
  if (speakerBtn) speakerBtn.addEventListener('click', toggleSpeaker);
  if (acceptCallBtn) acceptCallBtn.addEventListener('click', acceptCall);
  if (rejectCallBtn) rejectCallBtn.addEventListener('click', rejectCall);
  
  // Видео-кружки
  const videoNoteBtn = document.getElementById('video-note-btn');
  const videoNoteModal = document.getElementById('video-note-modal');
  const closeVideoNoteBtn = document.getElementById('close-video-note-btn');
  const videoNoteRecordBtn = document.getElementById('video-note-record-btn');
  const videoNoteSendBtn = document.getElementById('video-note-send-btn');
  const videoNoteDeleteBtn = document.getElementById('video-note-delete-btn');
  const videoPreview = document.getElementById('video-preview');
  const videoTimer = document.getElementById('video-timer');
  
  if (videoNoteBtn) videoNoteBtn.addEventListener('click', openVideoNoteModal);
  if (closeVideoNoteBtn) closeVideoNoteBtn.addEventListener('click', closeVideoNoteModalFunc);
  if (videoNoteRecordBtn) videoNoteRecordBtn.addEventListener('click', toggleVideoRecording);
  if (videoNoteSendBtn) videoNoteSendBtn.addEventListener('click', sendVideoNote);
  if (videoNoteDeleteBtn) videoNoteDeleteBtn.addEventListener('click', deleteVideoNote);
  
  // Закрытие через overlay
  if (videoNoteModal) {
    const videoNoteOverlay = videoNoteModal.querySelector('.modal-overlay');
    if (videoNoteOverlay) {
      videoNoteOverlay.addEventListener('click', closeVideoNoteModalFunc);
    }
  }
  
  // Управление видеозвонком
  const videoToggleBtn = document.getElementById('video-toggle-btn');
  const camerasBtn = document.getElementById('cameras-btn');
  const cameraSelectDropdown = document.getElementById('camera-select-dropdown');
  const camerasList = document.getElementById('cameras-list');
  
  if (videoToggleBtn) videoToggleBtn.addEventListener('click', toggleVideo);
  if (camerasBtn) camerasBtn.addEventListener('click', () => {
    if (cameraSelectDropdown) {
      cameraSelectDropdown.style.display = cameraSelectDropdown.style.display === 'none' ? 'block' : 'none';
      if (cameraSelectDropdown.style.display === 'block') {
        getAvailableCameras();
      }
    }
  });
  
  // Закрытие выбора камеры при клике вне
  document.addEventListener('click', (e) => {
    if (cameraSelectDropdown && !e.target.closest('.camera-select-dropdown') && !e.target.closest('#cameras-btn')) {
      cameraSelectDropdown.style.display = 'none';
    }
  });

  // Чат меню
  if (chatMenuBtn) chatMenuBtn.addEventListener('click', showChatMenu);
  
  // Обработчики для меню чата
  const closeChatMenuBtn = document.getElementById('close-chat-menu-btn');
  const chatMenuModal = document.getElementById('chat-menu-modal');
  
  if (closeChatMenuBtn) closeChatMenuBtn.addEventListener('click', () => {
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  // Кнопки меню
  const menuSearchBtn = document.getElementById('menu-search-btn');
  const menuNotificationsBtn = document.getElementById('menu-notifications-btn');
  const menuFolderBtn = document.getElementById('menu-folder-btn');
  const menuArchiveBtn = document.getElementById('menu-archive-btn');
  const menuClearBtn = document.getElementById('menu-clear-btn');
  const menuDeleteBtn = document.getElementById('menu-delete-btn');
  const menuInviteBtn = document.getElementById('menu-invite-btn');
  const menuPermissionsBtn = document.getElementById('menu-permissions-btn');
  
  if (menuSearchBtn) menuSearchBtn.addEventListener('click', () => {
    showSearchInChat();
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  if (menuNotificationsBtn) menuNotificationsBtn.addEventListener('click', () => {
    alert('Настройки уведомлений для чата');
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  if (menuFolderBtn) menuFolderBtn.addEventListener('click', () => {
    alert('Добавить чат в папку');
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  if (menuArchiveBtn) menuArchiveBtn.addEventListener('click', () => {
    if (currentChat) {
      socket.emit('archiveChat', { chatId: currentChat.id });
      showNotification('Чат архивирован', currentChat.name || 'Чат');
    }
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  if (menuClearBtn) menuClearBtn.addEventListener('click', () => {
    if (confirm('Вы уверены, что хотите очистить историю чата?')) {
      if (currentChat) {
        socket.emit('clearChat', { chatId: currentChat.id });
        messages[currentChat.id] = [];
        renderMessages([]);
      }
    }
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  if (menuDeleteBtn) menuDeleteBtn.addEventListener('click', () => {
    if (confirm('Вы уверены, что хотите удалить чат?')) {
      if (currentChat) {
        socket.emit('deleteChat', { chatId: currentChat.id });
        chats = chats.filter(c => c.id !== currentChat.id);
        renderChatsList();
        currentChat = null;
        document.getElementById('messages-list').innerHTML = '';
        document.getElementById('message-input-container').style.display = 'none';
      }
    }
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  if (menuInviteBtn) menuInviteBtn.addEventListener('click', () => {
    if (currentChat && currentChat.inviteCode) {
      const inviteLink = window.location.origin + '/join/' + currentChat.inviteCode;
      navigator.clipboard.writeText(inviteLink);
      showNotification('Пригласительная ссылка', 'Скопировано в буфер обмена');
    }
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  if (menuPermissionsBtn) menuPermissionsBtn.addEventListener('click', () => {
    alert('Настройка прав доступа для канала');
    if (chatMenuModal) chatMenuModal.classList.add('hidden');
  });
  
  // Показать меню чата
function showChatMenu() {
  if (!currentChat) return;
  
  const chatMenuModal = document.getElementById('chat-menu-modal');
  const channelActions = document.getElementById('channel-actions');
  const menuParticipantsCount = document.getElementById('menu-participants-count');
  const menuCreatedDate = document.getElementById('menu-created-date');
  
  if (!chatMenuModal) return;
  
  // Показываем действия для канала
  if (channelActions) {
    channelActions.style.display = currentChat.type === 'channel' ? 'block' : 'none';
  }
  
  // Обновляем информацию
  if (menuParticipantsCount) {
    menuParticipantsCount.textContent = currentChat.participants?.length || 0;
  }
  
  if (menuCreatedDate) {
    menuCreatedDate.textContent = currentChat.createdAt 
      ? new Date(currentChat.createdAt).toLocaleDateString('ru-RU') 
      : '-';
  }
  
  chatMenuModal.classList.remove('hidden');
}

// Поиск в чате
  if (searchInChatBtn) searchInChatBtn.addEventListener('click', showSearchInChat);
  
  // Обработчики для модальных окон
  const closeForwardBtn = document.getElementById('close-forward-btn');
  const forwardModal = document.getElementById('forward-modal');
  const confirmForwardBtn = document.getElementById('confirm-forward-btn');
  const forwardSearch = document.getElementById('forward-search');
  
  if (closeForwardBtn) closeForwardBtn.addEventListener('click', () => {
    if (forwardModal) forwardModal.classList.add('hidden');
  });
  
  if (confirmForwardBtn) confirmForwardBtn.addEventListener('click', confirmForward);
  
  if (forwardSearch) forwardSearch.addEventListener('input', () => {
    const query = forwardSearch.value.trim().toLowerCase();
    const items = document.querySelectorAll('#forward-chats-list .chat-item');
    items.forEach(item => {
      const name = item.querySelector('.chat-item-name').textContent.toLowerCase();
      item.style.display = name.includes(query) ? 'flex' : 'none';
    });
  });
  
  // Закрытие поиска
  const closeSearchBtn = document.getElementById('close-search-btn');
  const searchModal = document.getElementById('search-modal');
  const searchInChatInput = document.getElementById('search-in-chat-input');
  
  if (closeSearchBtn) closeSearchBtn.addEventListener('click', () => {
    if (searchModal) searchModal.classList.add('hidden');
  });
  
  if (searchInChatInput) searchInChatInput.addEventListener('input', (e) => {
    searchInChat(e.target.value.trim());
  });
  
  // Инициализация реакций
  initReactions();
  
  // Закрытие панели реакций при клике вне
  document.addEventListener('click', (e) => {
    const reactionPanel = document.getElementById('reaction-panel');
    if (reactionPanel && !reactionPanel.contains(e.target)) {
      hideReactionPanel();
    }
    
    // Закрытие модальных окон по overlay
    if (e.target.classList.contains('modal-overlay')) {
      e.target.parentElement.classList.add('hidden');
    }
  });
  
  // Смена аватара чата
  if (changeChatAvatarBtn) changeChatAvatarBtn.addEventListener('click', () => {
    if (chatAvatarModal) chatAvatarModal.classList.remove('hidden');
  });
  if (closeChatAvatarModal) closeChatAvatarModal.addEventListener('click', () => { if (chatAvatarModal) chatAvatarModal.classList.add('hidden'); });
  if (chatAvatarModal) {
    const chatAvatarOverlay = chatAvatarModal.querySelector('.modal-overlay');
    if (chatAvatarOverlay) chatAvatarOverlay.addEventListener('click', () => { chatAvatarModal.classList.add('hidden'); });
  }
  if (selectChatAvatarBtn) selectChatAvatarBtn.addEventListener('click', () => { if (chatAvatarInput) chatAvatarInput.click(); });
  if (chatAvatarInput) chatAvatarInput.addEventListener('change', handleChatAvatarSelect);
  if (saveChatAvatarBtn) saveChatAvatarBtn.addEventListener('click', saveChatAvatar);
  if (removeChatAvatarBtn) removeChatAvatarBtn.addEventListener('click', removeChatAvatar);

  // Закрытие панелей при клике вне
  document.addEventListener('click', (e) => {
    if (emojiPanel && !emojiPanel.contains(e.target) && (!emojiBtn || !emojiBtn.contains(e.target))) {
      emojiPanel.style.display = 'none';
    }
    if (stickerPanel && !stickerPanel.contains(e.target) && (!stickerBtn || !stickerBtn.contains(e.target))) {
      stickerPanel.style.display = 'none';
    }
  });
}

// ===== АВТОРИЗАЦИЯ =====
function switchAuthTab(tab) {
  authTabs.forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`)?.classList.add('active');

  if (loginForm) loginForm.classList.toggle('hidden', tab !== 'login');
  if (registerForm) registerForm.classList.toggle('hidden', tab !== 'register');
  if (loginError) loginError.classList.add('hidden');
  if (registerError) registerError.classList.add('hidden');
}

function handleLogin(e) {
  e.preventDefault();

  if (!loginUsername || !loginPassword) return;

  console.log('Попытка входа:', loginUsername.value.trim());
  if (loginError) loginError.classList.add('hidden');

  if (!socket || !socket.connected) {
    if (loginError) {
      loginError.textContent = 'Нет подключения к серверу';
      loginError.classList.remove('hidden');
    }
    return;
  }

  socket.emit('login', {
    username: loginUsername.value.trim(),
    password: loginPassword.value,
    rememberMe: rememberMe ? rememberMe.checked : false
  });
}

function handleRegister(e) {
  e.preventDefault();
  e.stopPropagation();

  if (!registerUsername || !registerDisplayName || !registerPassword || !registerConfirmPassword) return;

  const username = registerUsername.value.trim();
  const displayName = registerDisplayName.value.trim();
  const password = registerPassword.value;
  const confirmPassword = registerConfirmPassword.value;

  console.log('=== Попытка регистрации ===');
  console.log('Username:', username);
  console.log('Display name:', displayName);
  console.log('Password:', password);
  console.log('Confirm password:', confirmPassword);
  console.log('Socket connected:', socket && socket.connected);

  if (registerError) registerError.classList.add('hidden');

  if (!socket || !socket.connected) {
    console.error('Нет подключения к серверу');
    if (registerError) {
      registerError.textContent = 'Нет подключения к серверу. Проверьте, запущен ли сервер (start-server.bat)';
      registerError.classList.remove('hidden');
    }
    return;
  }

  if (username.length < 3) {
    if (registerError) {
      registerError.textContent = 'Username должен быть не менее 3 символов';
      registerError.classList.remove('hidden');
    }
    return;
  }

  if (password.length < 6) {
    if (registerError) {
      registerError.textContent = 'Пароль должен быть не менее 6 символов';
      registerError.classList.remove('hidden');
    }
    return;
  }

  if (password !== confirmPassword) {
    if (registerError) {
      registerError.textContent = 'Пароли не совпадают';
      registerError.classList.remove('hidden');
    }
    return;
  }

  console.log('Отправка данных на сервер...');

  const emailInput = document.getElementById('register-email');

  socket.emit('register', {
    username: username,
    password: password,
    displayName: displayName,
    email: emailInput ? emailInput.value : ''
  });
}

function showMessenger() {
  if (authScreen) authScreen.classList.add('hidden');
  if (messengerScreen) messengerScreen.classList.remove('hidden');
  updateMyProfile();
}

function updateMyProfile() {
  if (!currentUser) return;
  
  if (myDisplayName) myDisplayName.textContent = currentUser.displayName;
  if (myUsername) myUsername.textContent = '@' + currentUser.username;

  if (currentUser.avatar) {
    if (myAvatar) {
      myAvatar.src = currentUser.avatar;
      myAvatar.style.display = 'block';
    }
    if (myAvatarPlaceholder) {
      myAvatarPlaceholder.style.display = 'none';
    }
  } else {
    if (myAvatar) myAvatar.style.display = 'none';
    if (myAvatarPlaceholder) {
      myAvatarPlaceholder.style.display = 'flex';
      myAvatarPlaceholder.textContent = currentUser.displayName.charAt(0).toUpperCase();
    }
  }

  if (editUsername) editUsername.value = '@' + currentUser.username;
  if (editDisplayName) editDisplayName.value = currentUser.displayName;
  if (editBio) editBio.value = currentUser.bio || '';

  if (currentUser.avatar) {
    if (editAvatar) {
      editAvatar.src = currentUser.avatar;
      editAvatar.style.display = 'block';
    }
    if (editAvatarPlaceholder) {
      editAvatarPlaceholder.style.display = 'none';
    }
  } else {
    if (editAvatar) editAvatar.style.display = 'none';
    if (editAvatarPlaceholder) {
      editAvatarPlaceholder.style.display = 'flex';
      editAvatarPlaceholder.textContent = currentUser.displayName.charAt(0).toUpperCase();
    }
  }
}

// ===== ЧАТЫ =====
function renderChatsList() {
  if (!chatTabs || chatTabs.length === 0) return;
  const activeTab = document.querySelector('.chat-tab.active')?.dataset.type;
  if (!activeTab) return;

  let filteredChats = chats;
  if (activeTab === 'groups') {
    filteredChats = chats.filter(c => c.type === 'group');
  } else if (activeTab === 'channels') {
    filteredChats = chats.filter(c => c.type === 'channel');
  }

  if (!chatsList) return;
  
  if (filteredChats.length === 0) {
    chatsList.innerHTML = '<div class="empty-chats"><p>Пока нет чатов<br>Создайте новый чат или найдите пользователя</p></div>';
    return;
  }

  chatsList.innerHTML = '';
  filteredChats.forEach(chat => {
    const chatItem = createChatItem(chat);
    chatsList.appendChild(chatItem);
  });
}

function createChatItem(chat) {
  const chatItem = document.createElement('div');
  chatItem.className = 'chat-item';
  chatItem.dataset.chatId = chat.id;
  
  const isGroup = chat.type !== 'private';
  const name = isGroup ? chat.name : chat.participants.find(p => p !== currentUser.username);
  const user = users.find(u => u.username === name);
  const displayName = isGroup ? chat.name : user?.displayName || name;
  const avatar = isGroup ? chat.avatar : user?.avatar;
  
  const lastMessage = chat.lastMessage;
  const preview = lastMessage ? (lastMessage.type === 'text' ? lastMessage.text : '📎 Вложение') : 'Нет сообщений';
  const time = lastMessage ? formatMessageTime(new Date(lastMessage.timestamp)) : '';
  
  chatItem.innerHTML = `
    <div class="avatar-container">
      ${avatar 
        ? `<img class="avatar" src="${avatar}" alt="">`
        : `<div class="avatar-placeholder">${displayName.charAt(0).toUpperCase()}</div>`
      }
    </div>
    <div class="chat-item-content">
      <div class="chat-item-header">
        <span class="chat-item-name">${escapeHtml(displayName)}</span>
        <span class="chat-item-time">${time}</span>
      </div>
      <div class="chat-item-preview">
        <span class="chat-item-text">${escapeHtml(preview)}</span>
        ${!isGroup && user?.status === 'online' ? '<span class="status-dot"></span>' : ''}
      </div>
    </div>
  `;
  
  chatItem.addEventListener('click', () => openChat(chat));
  return chatItem;
}

function openChat(chat) {
  currentChat = chat;

  document.querySelectorAll('.chat-item').forEach(item => item.classList.remove('active'));
  document.querySelector(`[data-chat-id="${chat.id}"]`)?.classList.add('active');

  if (emptyChat) emptyChat.style.display = 'none';
  if (messagesList) messagesList.innerHTML = '';
  if (messageInputContainer) messageInputContainer.style.display = 'flex';

  if (!messages[chat.id]) messages[chat.id] = [];

  updateChatHeader();
  socket.emit('getChatHistory', { chatId: chat.id, limit: 50 });

  // Показываем кнопку смены аватара для групп и каналов
  const isGroup = chat.type !== 'private';
  if (changeChatAvatarBtn) {
    changeChatAvatarBtn.style.display = isGroup && chat.admins?.includes(currentUser.username) ? 'flex' : 'none';
  }

  // На мобильных скрываем sidebar
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar')?.classList.remove('show');
  }
}

function updateChatHeader() {
  if (!currentChat) return;

  const isGroup = currentChat.type !== 'private';
  const name = isGroup ? currentChat.name : currentChat.participants.find(p => p !== currentUser.username);
  const user = users.find(u => u.username === name);
  const displayName = isGroup ? currentChat.name : user?.displayName || name;

  if (chatDisplayName) chatDisplayName.textContent = displayName;

  if (!isGroup && user) {
    const statusText = user.status === 'online' ? 'в сети' : 'был(а) недавно';
    if (chatStatus) {
      chatStatus.textContent = statusText;
      chatStatus.className = 'status ' + (user.status === 'online' ? 'online' : '');
    }
  } else {
    if (chatStatus) {
      chatStatus.textContent = isGroup ? `${currentChat.participants.length} участников` : '';
      chatStatus.className = 'status';
    }
  }

  if (!isGroup && user?.avatar) {
    if (chatAvatar) {
      chatAvatar.src = user.avatar;
      chatAvatar.style.display = 'block';
    }
    if (chatAvatarPlaceholder) chatAvatarPlaceholder.style.display = 'none';
  } else if (isGroup && currentChat.avatar) {
    if (chatAvatar) {
      chatAvatar.src = currentChat.avatar;
      chatAvatar.style.display = 'block';
    }
    if (chatAvatarPlaceholder) chatAvatarPlaceholder.style.display = 'none';
  } else {
    if (chatAvatar) chatAvatar.style.display = 'none';
    if (chatAvatarPlaceholder) {
      chatAvatarPlaceholder.style.display = 'flex';
      chatAvatarPlaceholder.innerHTML = isGroup ? '<i class="fas fa-users"></i>' : displayName.charAt(0).toUpperCase();
    }
  }

  // Показываем закреплённое сообщение
  if (currentChat.pinnedMessages?.length > 0) {
    const pinnedMsg = messages[currentChat.id]?.find(m => m.id === currentChat.pinnedMessages[0]);
    if (pinnedMsg) showPinnedMessage(pinnedMsg);
  } else {
    if (pinnedMessage) pinnedMessage.style.display = 'none';
  }
}

function updateChatStatus() {
  updateChatHeader();
  renderChatsList();
}

// ===== СООБЩЕНИЯ =====
function sendMessage() {
  if (!messageInput || !currentChat) return;
  const text = messageInput.value.trim();
  if (!text) return;

  socket.emit('sendMessage', {
    chatId: currentChat.id,
    text,
    type: 'text',
    replyTo: replyToMessage?.id
  });

  if (messageInput) messageInput.value = '';
  replyToMessage = null;
  if (replyPreview) replyPreview.style.display = 'none';
}

function addMessageToChat(message) {
  if (!currentChat || message.chatId !== currentChat.id) return;
  
  if (!messages[currentChat.id]) messages[currentChat.id] = [];
  messages[currentChat.id].push(message);
  renderMessage(message);
  scrollToBottom();
  
  // Обновляем чат в списке
  const chatIndex = chats.findIndex(c => c.id === message.chatId);
  if (chatIndex !== -1) {
    chats[chatIndex].lastMessage = message;
    renderChatsList();
  }
}

function renderMessage(message) {
  if (message.hidden) return;
  
  const isOutgoing = message.from === currentUser.username;
  const messageEl = document.createElement('div');
  messageEl.className = `message ${isOutgoing ? 'outgoing' : 'incoming'} ${message.type}`;
  if (message.deleted) messageEl.classList.add('deleted');
  
  const time = formatMessageTime(new Date(message.timestamp));
  
  if (message.type === 'text' || message.type === 'audio') {
    let avatarHtml = '';
    if (!isOutgoing && currentChat?.type !== 'private') {
      const sender = users.find(u => u.username === message.from);
      if (sender) {
        avatarHtml = sender.avatar 
          ? `<img class="message-avatar" src="${sender.avatar}" alt="">`
          : `<div class="avatar-placeholder small">${message.fromDisplayName?.charAt(0).toUpperCase() || '?'}</div>`;
      }
    }
    
    let content = '';
    if (message.replyTo) {
      const replyMsg = messages[currentChat.id]?.find(m => m.id === message.replyTo);
      if (replyMsg) {
        content += `<div class="reply-quote">${escapeHtml(replyMsg.text)}</div>`;
      }
    }
    
    if (message.type === 'audio') {
      // Генерируем полоски для визуализации
      const waveBars = [];
      for (let i = 0; i < 20; i++) {
        const delay = i * 0.05;
        waveBars.push(`<div class="wave-bar" style="animation-delay: -${delay}s"></div>`);
      }
      
      content += `
        <div class="audio-player">
          <button class="play-btn" onclick="toggleAudioPlay('${message.id}', this)">
            <i class="fas fa-play"></i>
          </button>
          <div class="audio-wave">
            ${waveBars.join('')}
          </div>
          <span class="audio-duration">${formatDuration(message.duration)}</span>
        </div>
      `;
    } else {
      content += `<div class="message-text">${escapeHtml(message.text)}</div>`;
    }
    
    messageEl.innerHTML = `
      ${!isOutgoing && currentChat?.type !== 'private' ? `<div class="message-header">${avatarHtml}<span class="message-sender">${escapeHtml(message.fromDisplayName || message.from)}</span></div>` : ''}
      ${content}
      <div class="message-footer">
        <span class="message-time">${time}</span>
        ${message.edited ? '<span class="message-edited">(ред.)</span>' : ''}
        ${isOutgoing ? '<span class="message-status"><i class="fas fa-check-double"></i></span>' : ''}
      </div>
    `;
  } else if (message.type === 'image') {
    messageEl.innerHTML = `
      <div class="message-text"><img src="${message.fileUrl}" alt="Image" onclick="viewImage('${message.fileUrl}')"></div>
      <div class="message-footer"><span class="message-time">${time}</span></div>
    `;
  } else if (message.type === 'file') {
    messageEl.innerHTML = `
      <div class="file-attachment">
        <div class="file-icon">${getFileIcon(message.fileName)}</div>
        <div class="file-info">
          <div class="file-name">${escapeHtml(message.fileName)}</div>
          <div class="file-size">${formatFileSize(message.fileSize)}</div>
        </div>
        <a href="${message.fileUrl}" download="${message.fileName}" class="download-btn"><i class="fas fa-download"></i></a>
      </div>
      <div class="message-footer"><span class="message-time">${time}</span></div>
    `;
  } else if (message.type === 'sticker') {
    messageEl.innerHTML = `<div class="message-text">${message.sticker || message.text}</div>`;
  } else if (message.type === 'system') {
    messageEl.innerHTML = `<div class="message-text">${escapeHtml(message.text)}</div>`;
  } else if (message.type === 'video-note') {
    const duration = message.duration || 0;
    messageEl.innerHTML = `
      <div class="video-note-wrapper">
        <div class="video-note-circle" onclick="toggleVideoNotePlay('${message.id}', this)">
          <video src="${message.fileUrl}" loop playsinline></video>
          <div class="video-note-play"><i class="fas fa-play"></i></div>
        </div>
        <div class="video-note-info">
          <div class="video-note-duration">${formatDuration(duration)}</div>
        </div>
      </div>
      <div class="message-footer">
        <span class="message-time">${time}</span>
        ${isOutgoing ? '<span class="message-status"><i class="fas fa-check-double"></i></span>' : ''}
      </div>
    `;
  } else if (message.type === 'call') {
    const isMissed = message.isMissed || false;
    const duration = message.duration || 0;
    const callIcon = message.callType === 'video' ? 'fa-video' : 'fa-phone';
    const callText = message.callType === 'video' ? 'Видеозвонок' : 'Звонок';
    const statusText = isMissed 
      ? 'Не ответили' 
      : (duration > 0 ? `Длительность: ${formatDuration(duration)}` : 'Отклонён');
    
    messageEl.innerHTML = `
      <div class="call-icon">
        <i class="fas ${callIcon} ${isMissed ? 'missed' : ''}"></i>
        <div class="call-info">
          <div class="call-type">${callText}</div>
          <div class="call-status">${statusText}</div>
        </div>
      </div>
      <div class="message-footer">
        <span class="message-time">${time}</span>
      </div>
    `;
  }
  
  // Контекстное меню
  messageEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showContextMenu(e, message);
  });
  
  messagesList.appendChild(messageEl);
}

function renderMessages(msgs) {
  if (!messagesList) return;
  messagesList.innerHTML = '';
  msgs.forEach(msg => renderMessage(msg));
  scrollToBottom();
}

function scrollToBottom() {
  if (messagesContainer) messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function showContextMenu(e, message) {
  if (!contextMenu) return;
  contextMenu.style.display = 'block';
  contextMenu.style.left = e.pageX + 'px';
  contextMenu.style.top = e.pageY + 'px';
  contextMenu.dataset.messageId = message.id;
}

function handleContextMenuAction(action) {
  if (!contextMenu) return;
  const messageId = contextMenu.dataset.messageId;
  const msg = messages[currentChat.id]?.find(m => m.id === messageId);
  if (!msg) return;

  switch(action) {
    case 'reply':
      replyToMessage = msg;
      if (replyPreview) {
        const replyText = replyPreview.querySelector('.reply-text');
        if (replyText) replyText.textContent = msg.text;
        replyPreview.style.display = 'flex';
      }
      if (messageInput) messageInput.focus();
      break;
    case 'edit':
      if (msg.from === currentUser.username && msg.type === 'text') {
        editingMessageId = messageId;
        if (messageInput) {
          messageInput.value = msg.text;
          messageInput.focus();
        }
      }
      break;
    case 'forward':
      showForwardModal(messageId);
      break;
    case 'pin':
      socket.emit('pinMessage', { chatId: currentChat.id, messageId });
      break;
    case 'select':
      toggleMessageSelection(messageId);
      break;
    case 'reactions':
      showReactionPanel(messageId, { pageX: parseInt(contextMenu.style.left), pageY: parseInt(contextMenu.style.top) });
      break;
    case 'delete':
      socket.emit('deleteMessage', { messageId, deleteForAll: false });
      break;
    case 'delete-for-all':
      deleteMessageForAll(messageId);
      break;
  }

  if (contextMenu) contextMenu.style.display = 'none';
}

function showPinnedMessage(msg) {
  if (!pinnedMessage) return;
  const pinnedText = pinnedMessage.querySelector('.pinned-text');
  if (pinnedText) pinnedText.textContent = msg.text.substring(0, 100) + (msg.text.length > 100 ? '...' : '');
  pinnedMessage.style.display = 'flex';
  const unpinBtn = pinnedMessage.querySelector('.unpin-btn');
  if (unpinBtn) {
    unpinBtn.onclick = () => {
      socket.emit('unpinMessage', { chatId: currentChat.id, messageId: msg.id });
      pinnedMessage.style.display = 'none';
    };
  }
}

function showTypingIndicator(displayName) {
  if (!typingIndicator) return;
  typingIndicator.innerHTML = `<strong>${escapeHtml(displayName)}</strong> печатает...`;
  typingIndicator.style.display = 'block';

  setTimeout(() => {
    typingIndicator.style.display = 'none';
  }, 2000);
}

// ===== ФАЙЛЫ =====
function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  selectedFile = file;

  const reader = new FileReader();
  reader.onload = (event) => {
    if (filePreview) filePreview.style.display = 'block';
    if (filePreviewName) filePreviewName.textContent = file.name;
    if (filePreviewSize) filePreviewSize.textContent = formatFileSize(file.size);

    if (file.type.startsWith('image/')) {
      if (filePreviewImage) {
        filePreviewImage.src = event.target.result;
        filePreviewImage.style.display = 'block';
      }
      if (filePreviewIcon) filePreviewIcon.style.display = 'none';
    } else {
      if (filePreviewImage) filePreviewImage.style.display = 'none';
      if (filePreviewIcon) {
        filePreviewIcon.style.display = 'flex';
        filePreviewIcon.innerHTML = getFileIcon(file.name);
      }
    }
  };
  reader.readAsDataURL(file);
}

function clearFilePreview() {
  if (filePreview) filePreview.style.display = 'none';
  if (fileInput) fileInput.value = '';
  selectedFile = null;
}

function uploadAndSendFile() {
  if (!selectedFile || !currentChat) return;
  
  const reader = new FileReader();
  reader.onload = (event) => {
    socket.emit('uploadFile', {
      fileData: event.target.result,
      fileName: selectedFile.name,
      fileType: selectedFile.type
    });
  };
  reader.readAsDataURL(selectedFile);
}

function getFileIcon(fileName) {
  const ext = fileName.split('.').pop().toLowerCase();
  const icons = {
    pdf: '<i class="fas fa-file-pdf"></i>',
    doc: '<i class="fas fa-file-word"></i>', docx: '<i class="fas fa-file-word"></i>',
    xls: '<i class="fas fa-file-excel"></i>', xlsx: '<i class="fas fa-file-excel"></i>',
    ppt: '<i class="fas fa-file-powerpoint"></i>', pptx: '<i class="fas fa-file-powerpoint"></i>',
    txt: '<i class="fas fa-file-alt"></i>',
    zip: '<i class="fas fa-file-archive"></i>', rar: '<i class="fas fa-file-archive"></i>',
    mp3: '<i class="fas fa-file-audio"></i>', wav: '<i class="fas fa-file-audio"></i>',
    mp4: '<i class="fas fa-file-video"></i>', avi: '<i class="fas fa-file-video"></i>',
    jpg: '<i class="fas fa-file-image"></i>', jpeg: '<i class="fas fa-file-image"></i>',
    png: '<i class="fas fa-file-image"></i>', gif: '<i class="fas fa-file-image"></i>'
  };
  return icons[ext] || '<i class="fas fa-file"></i>';
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// ===== СТИКЕРЫ И ЭМОДЗИ =====
function renderStickers() {
  if (!stickerGrid) return;
  // Используем генерированные стикеры
  if (window.renderGeneratedStickers) {
    renderGeneratedStickers();
  } else {
    stickerGrid.innerHTML = '';
    stickerPack.forEach(sticker => {
      const stickerItem = document.createElement('div');
      stickerItem.className = 'sticker-item';
      stickerItem.innerHTML = `<img src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${sticker}</text></svg>" alt="${sticker}">`;
      stickerItem.addEventListener('click', () => sendSticker(sticker));
      stickerGrid.appendChild(stickerItem);
    });
  }
}

function renderEmojis() {
  if (!emojiGrid) return;
  // Используем Apple-эмодзи
  if (window.renderAppleEmojis) {
    renderAppleEmojis();
  } else {
    emojiGrid.innerHTML = '';
    emojiPack.forEach(emoji => {
      const emojiItem = document.createElement('div');
      emojiItem.className = 'emoji-item';
      emojiItem.textContent = emoji;
      emojiItem.addEventListener('click', () => insertEmoji(emoji));
      emojiGrid.appendChild(emojiItem);
    });
  }
}

function toggleStickerPanel() {
  if (!stickerPanel) return;
  stickerPanel.style.display = stickerPanel.style.display === 'none' ? 'block' : 'none';
  if (emojiPanel) emojiPanel.style.display = 'none';
}

function toggleEmojiPanel() {
  if (!emojiPanel) return;
  emojiPanel.style.display = emojiPanel.style.display === 'none' ? 'block' : 'none';
  if (stickerPanel) stickerPanel.style.display = 'none';
}

function sendSticker(sticker) {
  if (!currentChat) return;
  socket.emit('sendMessage', { chatId: currentChat.id, text: sticker, type: 'sticker', sticker });
  toggleStickerPanel();
}

function insertEmoji(emoji) {
  messageInput.value += emoji;
  messageInput.focus();
}

// ===== ГОЛОСОВЫЕ =====
async function startRecording(e) {
  e?.preventDefault();
  if (isRecording || !currentChat) return;
  
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioRecorder = new MediaRecorder(stream);
    audioChunks = [];
    const startTime = Date.now();
    
    audioRecorder.ondataavailable = (e) => audioChunks.push(e.data);
    
    audioRecorder.onstop = async () => {
      const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onload = (e) => {
        socket.emit('uploadFile', {
          fileData: e.target.result,
          fileName: `voice_${Date.now()}.webm`,
          fileType: 'audio/webm'
        });
        window.pendingAudioDuration = Math.round((Date.now() - startTime) / 1000);
      };
      reader.readAsDataURL(audioBlob);
      stream.getTracks().forEach(track => track.stop());
    };
    
    audioRecorder.start();
    isRecording = true;
    micBtn.classList.add('recording');
  } catch (err) {
    console.error('Ошибка доступа к микрофону:', err);
    alert('Нет доступа к микрофону');
  }
}

function stopRecording(e) {
  e?.preventDefault();
  if (!isRecording || !audioRecorder) return;
  audioRecorder.stop();
  isRecording = false;
  micBtn.classList.remove('recording');
}

// ===== ПОИСК =====
function handleSearch() {
  if (!searchInput) return;
  const query = searchInput.value.trim().replace('@', '');
  if (query.length === 0) {
    renderChatsList();
    return;
  }
  if (query.length >= 2) {
    socket.emit('searchUsers', query.toLowerCase());
  }
}

function showSearchResults(results) {
  // Проверяем где показывать результаты - в модальном окне или в сайдбаре
  const findUserResults = document.getElementById('find-user-results');
  const isModalSearch = findUserResults && !findUserResults.classList.contains('hidden');

  const container = isModalSearch ? findUserResults : chatsList;
  if (!container) return;

  container.innerHTML = '';

  if (results.length === 0) {
    container.innerHTML = '<div class="empty-chats"><p>Никого не найдено</p></div>';
    return;
  }

  results.forEach(user => {
    if (user.username === currentUser.username) return;
    if (!users.find(u => u.username === user.username)) users.push(user);

    // Проверяем есть ли уже чат с этим пользователем
    const existingChat = chats.find(c => c.type === 'private' && c.participants.includes(user.username));

    const chatItem = document.createElement('div');
    chatItem.className = 'chat-item';
    chatItem.innerHTML = `
      <div class="avatar-container">
        ${user.avatar
          ? `<img class="avatar" src="${user.avatar}" alt="">`
          : `<div class="avatar-placeholder">${user.displayName.charAt(0).toUpperCase()}</div>`
        }
      </div>
      <div class="chat-item-content">
        <div class="chat-item-header">
          <span class="chat-item-name">${escapeHtml(user.displayName)} <small style="color: var(--text-secondary);">@${user.username}</small></span>
          <span class="chat-item-time">${existingChat ? '✓ Чат' : 'Создать'}</span>
        </div>
        <div class="chat-item-preview">
          <span class="chat-item-text">${user.bio || 'Нажмите для начала общения'}</span>
        </div>
      </div>
    `;

    chatItem.addEventListener('click', () => {
      if (existingChat) {
        openChat(existingChat);
        if (newChatModal) newChatModal.classList.add('hidden');
      } else {
        createPrivateChat(user.username);
      }
    });

    container.appendChild(chatItem);
  });
}

// ===== ПРОФИЛЬ =====
function openProfileModal() {
  if (profileModal) profileModal.classList.remove('hidden');
}

function closeProfileModalFunc() {
  if (profileModal) profileModal.classList.add('hidden');
}

function handleAvatarChange(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    if (editAvatar) {
      editAvatar.src = event.target.result;
      editAvatar.style.display = 'block';
      if (editAvatarPlaceholder) editAvatarPlaceholder.style.display = 'none';
    }
  };
  reader.readAsDataURL(file);
}

function saveProfile() {
  if (!editDisplayName) return;

  const newDisplayName = editDisplayName.value.trim();
  if (!newDisplayName) { alert('Введите имя'); return; }

  const avatar = editAvatar && editAvatar.style.display !== 'none' ? editAvatar.src : null;
  const bio = editBio ? editBio.value.trim() : '';

  socket.emit('updateProfile', { displayName: newDisplayName, avatar, bio });
  currentUser.displayName = newDisplayName;
  if (avatar) currentUser.avatar = avatar;
  currentUser.bio = bio;

  updateMyProfile();
  closeProfileModalFunc();
}

function logout() {
  // Очищаем сессию
  localStorage.removeItem('kiloSession');
  
  // Сообщаем серверу о выходе
  if (socket) {
    socket.emit('logout');
  }
  
  // Перезагружаем страницу
  location.reload();
}

// ===== НОВЫЙ ЧАТ =====
function findUser() {
  const username = newChatUsername.value.trim().replace('@', '').toLowerCase();
  if (!username) return;

  socket.emit('searchUsers', username);
}

function createPrivateChat(username) {
  if (!username) return;

  socket.emit('createChat', { type: 'private', participants: [username] });
  if (newChatModal) newChatModal.classList.add('hidden');
  newChatUsername.value = '';
}

// Открытие модального окна выбора участников
function openSelectParticipantsModal() {
  selectedParticipants = [];
  if (selectParticipantsModal) selectParticipantsModal.classList.remove('hidden');
  renderAllUsersList();
}

// Рендеринг списка всех пользователей (только те, с кем есть чат)
function renderAllUsersList(filter = '') {
  if (!allUsersList) return;

  allUsersList.innerHTML = '';

  // Получаем пользователей, с которыми уже есть чат
  const chatUsernames = chats
    .filter(c => c.type === 'private')
    .map(c => c.participants.find(p => p !== currentUser.username));

  // Фильтруем пользователей - только те, с кем есть чат
  const filteredUsers = users.filter(u =>
    u.username !== currentUser.username &&
    chatUsernames.includes(u.username) &&
    (filter === '' || 
     u.username.toLowerCase().includes(filter.toLowerCase()) ||
     u.displayName.toLowerCase().includes(filter.toLowerCase()))
  );

  if (filteredUsers.length === 0) {
    allUsersList.innerHTML = '<div class="empty-chats"><p>Нет пользователей в чатах</p></div>';
    return;
  }

  filteredUsers.forEach(user => {
    const userItem = document.createElement('div');
    userItem.className = 'chat-item';
    const isSelected = selectedParticipants.includes(user.username);
    userItem.innerHTML = `
      <div class="avatar-container">
        ${user.avatar
          ? `<img class="avatar" src="${user.avatar}" alt="">`
          : `<div class="avatar-placeholder">${user.displayName.charAt(0).toUpperCase()}</div>`
        }
      </div>
      <div class="chat-item-content">
        <div class="chat-item-header">
          <span class="chat-item-name">${escapeHtml(user.displayName)}</span>
          <label class="checkbox-label">
            <input type="checkbox" data-username="${user.username}" ${isSelected ? 'checked' : ''}>
          </label>
        </div>
        <div class="chat-item-preview">
          <span class="chat-item-text">@${user.username}</span>
        </div>
      </div>
    `;

    const checkbox = userItem.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('change', (e) => {
      if (e.target.checked) {
        if (!selectedParticipants.includes(user.username)) {
          selectedParticipants.push(user.username);
        }
      } else {
        selectedParticipants = selectedParticipants.filter(u => u !== user.username);
      }
    });

    allUsersList.appendChild(userItem);
  });
}

// Поиск участников
function searchParticipantsHandler() {
  if (!searchParticipants) return;
  const query = searchParticipants.value.trim();
  renderAllUsersList(query);
}

// Подтверждение выбора участников
function confirmParticipants() {
  if (selectParticipantsModal) selectParticipantsModal.classList.add('hidden');
  renderSelectedParticipants();
}

// Отображение выбранных участников
function renderSelectedParticipants() {
  if (!groupParticipants) return;
  
  groupParticipants.innerHTML = '';
  selectedParticipants.forEach(username => {
    const user = users.find(u => u.username === username);
    if (!user) return;
    
    const participantItem = document.createElement('div');
    participantItem.className = 'participant-item';
    participantItem.innerHTML = `
      <div class="avatar-container small">
        ${user.avatar
          ? `<img class="avatar" src="${user.avatar}" alt="">`
          : `<div class="avatar-placeholder small">${user.displayName.charAt(0).toUpperCase()}</div>`
        }
      </div>
      <span>${escapeHtml(user.displayName)}</span>
      <button class="remove-participant-btn" data-username="${username}">
        <i class="fas fa-times"></i>
      </button>
    `;
    
    const removeBtn = participantItem.querySelector('.remove-participant-btn');
    removeBtn.addEventListener('click', () => {
      selectedParticipants = selectedParticipants.filter(u => u !== username);
      renderSelectedParticipants();
    });
    
    groupParticipants.appendChild(participantItem);
  });
}

function createGroupChat() {
  if (!groupName) return;
  const name = groupName.value.trim();
  const description = groupDescription ? groupDescription.value.trim() : '';
  if (!name) return;

  socket.emit('createChat', { type: 'group', name, description, participants: selectedParticipants });
  if (newChatModal) newChatModal.classList.add('hidden');
  groupName.value = '';
  if (groupDescription) groupDescription.value = '';
  selectedParticipants = [];
  if (groupParticipants) groupParticipants.innerHTML = '';
}

function createChannel() {
  if (!channelName) return;
  const name = channelName.value.trim();
  const description = channelDescription ? channelDescription.value.trim() : '';
  if (!name) return;

  socket.emit('createChat', { type: 'channel', name, description, participants: [] });
  if (newChatModal) newChatModal.classList.add('hidden');
  channelName.value = '';
  if (channelDescription) channelDescription.value = '';
}

// ===== АВАТАР ЧАТА =====
let pendingChatAvatar = null;

function handleChatAvatarSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    pendingChatAvatar = event.target.result;
    if (chatAvatarPreview) {
      chatAvatarPreview.src = pendingChatAvatar;
      chatAvatarPreview.style.display = 'block';
    }
    if (chatAvatarPreviewPlaceholder) chatAvatarPreviewPlaceholder.style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function saveChatAvatar() {
  if (!currentChat || !pendingChatAvatar) return;
  
  socket.emit('updateChat', {
    chatId: currentChat.id,
    avatar: pendingChatAvatar
  });
  
  if (chatAvatarModal) chatAvatarModal.classList.add('hidden');
  pendingChatAvatar = null;
}

function removeChatAvatar() {
  if (!currentChat) return;
  
  socket.emit('updateChat', {
    chatId: currentChat.id,
    avatar: null
  });
  
  if (chatAvatarModal) chatAvatarModal.classList.add('hidden');
  if (chatAvatarPreview) {
    chatAvatarPreview.src = '';
    chatAvatarPreview.style.display = 'none';
  }
  if (chatAvatarPreviewPlaceholder) {
    chatAvatarPreviewPlaceholder.style.display = 'flex';
  }
}

function openChatAvatarModal() {
  if (!currentChat) return;
  
  if (currentChat.avatar) {
    if (chatAvatarPreview) {
      chatAvatarPreview.src = currentChat.avatar;
      chatAvatarPreview.style.display = 'block';
    }
    if (chatAvatarPreviewPlaceholder) chatAvatarPreviewPlaceholder.style.display = 'none';
  } else {
    if (chatAvatarPreview) chatAvatarPreview.style.display = 'none';
    if (chatAvatarPreviewPlaceholder) chatAvatarPreviewPlaceholder.style.display = 'flex';
  }
  
  if (chatAvatarModal) chatAvatarModal.classList.remove('hidden');
}

// ===== НАСТРОЙКИ =====
function toggleDarkTheme() {
  const isDark = darkThemeToggle.checked;
  document.body.classList.toggle('dark-theme', isDark);
  socket.emit('updateSettings', { darkTheme: isDark });
  localStorage.setItem('darkTheme', isDark);
}

function toggleNotifications() {
  socket.emit('updateSettings', { notifications: notificationsToggle.checked });
}

function toggleShowOnline() {
  socket.emit('updateSettings', { showOnline: showOnlineToggle.checked });
}

// ===== ЗВОНКИ =====
let audioContext = null;
let audioAnalyser = null;
let audioDataSource = null;
let isSpeaking = false;
let speakingCheckInterval = null;
let ringtoneOscillator = null;
let ringtoneGain = null;
let isRinging = false;

async function startCall(type) {
  if (!currentChat) return;

  const recipient = currentChat.participants.find(p => p !== currentUser.username);
  
  // Получаем информацию о пользователе для отображения
  const user = users.find(u => u.username === recipient);
  const callData = {
    to: recipient,
    type,
    chatId: currentChat.id,
    toDisplayName: user?.displayName || recipient,
    toAvatar: user?.avatar || null
  };
  
  socket.emit('callStart', callData);
  
  // Сразу показываем модальное окно звонка
  showCallModal(callData);
}

async function setupPeerConnection() {
  peerConnection = new RTCPeerConnection(rtcConfig);

  peerConnection.onicecandidate = (e) => {
    if (e.candidate) socket.emit('iceCandidate', { callId: currentCallId, candidate: e.candidate });
  };

  peerConnection.ontrack = (e) => {
    if (remoteVideo) remoteVideo.srcObject = e.streams[0];
  };

  if (localStream) {
    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));
  }
}

async function showCallModal(callData) {
  if (callParticipantName) callParticipantName.textContent = callData.toDisplayName || callData.to;
  if (callTypeLabel) callTypeLabel.textContent = callData.type === 'video' ? 'Видеозвонок' : 'Аудиозвонок';
  if (callStatus) callStatus.textContent = 'Звонок...';

  // Отображаем аватарку
  const avatar = callData.toAvatar;
  if (avatar) {
    if (callAvatar) {
      callAvatar.src = avatar;
      callAvatar.style.display = 'block';
    }
    if (callAvatarPlaceholder) callAvatarPlaceholder.style.display = 'none';
  } else {
    if (callAvatar) callAvatar.style.display = 'none';
    if (callAvatarPlaceholder) {
      callAvatarPlaceholder.style.display = 'flex';
      callAvatarPlaceholder.textContent = (callData.toDisplayName || callData.to).charAt(0).toUpperCase();
    }
  }
  
  // Для групповых звонков показываем всех участников
  const participantsGrid = document.getElementById('call-participants-grid');
  if (participantsGrid && currentChat?.type !== 'private') {
    participantsGrid.style.display = 'flex';
    renderCallParticipants(currentChat);
  } else if (participantsGrid) {
    participantsGrid.style.display = 'none';
  }

  if (callData.type === 'video') {
    if (callVideos) callVideos.style.display = 'grid';
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (localVideo) localVideo.srcObject = localStream;
      // Запускаем анализ аудио для анимации
      setupAudioAnalysis(localStream);
    } catch (err) { 
      console.error('Ошибка доступа к камере:', err); 
      // Даже если ошибка, скрываем видео и показываем аватарку
      if (callVideos) callVideos.style.display = 'none';
    }
  } else {
    if (callVideos) callVideos.style.display = 'none';
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Запускаем анализ аудио для анимации
      setupAudioAnalysis(localStream);
    } catch (err) { 
      console.error('Ошибка доступа к микрофону:', err); 
    }
  }

  await setupPeerConnection();
  if (callModal) callModal.classList.remove('hidden');
  
  // Запускаем анимацию волн
  startWaveAnimation();
}

// Отображение участников группового звонка
function renderCallParticipants(chat) {
  const grid = document.getElementById('call-participants-grid');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  chat.participants.forEach(username => {
    const user = users.find(u => u.username === username);
    const displayName = user?.displayName || username;
    const avatar = user?.avatar;
    
    const participantEl = document.createElement('div');
    participantEl.className = 'call-participant-avatar';
    participantEl.dataset.username = username;
    
    if (avatar) {
      participantEl.innerHTML = `
        <img src="${avatar}" alt="${displayName}">
        <div class="participant-name">${displayName}</div>
      `;
    } else {
      participantEl.innerHTML = `
        ${displayName.charAt(0).toUpperCase()}
        <div class="participant-name">${displayName}</div>
      `;
    }
    
    grid.appendChild(participantEl);
  });
}

// Обновление статуса участника (говорит/не говорит)
function updateParticipantSpeaking(username, isSpeaking) {
  const grid = document.getElementById('call-participants-grid');
  if (!grid) return;
  
  const participant = grid.querySelector(`[data-username="${username}"]`);
  if (participant) {
    if (isSpeaking) {
      participant.classList.add('speaking');
    } else {
      participant.classList.remove('speaking');
    }
  }
}

function showIncomingCallModal(call) {
  if (incomingCallName) incomingCallName.textContent = call.fromDisplayName || call.from;

  // Отображаем аватарку звонящего
  if (call.fromAvatar) {
    if (incomingCallAvatar) {
      incomingCallAvatar.src = call.fromAvatar;
      incomingCallAvatar.style.display = 'block';
    }
    if (incomingCallAvatarPlaceholder) incomingCallAvatarPlaceholder.style.display = 'none';
  } else {
    if (incomingCallAvatar) incomingCallAvatar.style.display = 'none';
    if (incomingCallAvatarPlaceholder) {
      incomingCallAvatarPlaceholder.style.display = 'flex';
      incomingCallAvatarPlaceholder.textContent = (call.fromDisplayName || call.from).charAt(0).toUpperCase();
    }
  }

  if (incomingCallModal) incomingCallModal.classList.remove('hidden');
  
  // Запускаем рингтон
  playRingtone();
}

// ===== РИНГТОН =====
let ringtoneInterval = null;
let ringtoneAudio = null;

function playRingtone() {
  if (isRinging) return;
  isRinging = true;
  
  // Создаём красивый рингтон с помощью Web Audio API
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // Создаём мелодию (три тона как в Telegram)
    const melody = [
      { freq: 880, duration: 0.15, delay: 0 },     // A5
      { freq: 880, duration: 0.15, delay: 0.2 },   // A5
      { freq: 880, duration: 0.15, delay: 0.4 },   // A5
      { freq: 1174, duration: 0.3, delay: 0.6 },   // D6
      { freq: 0, duration: 0.1, delay: 0.9 },      // Пауза
      { freq: 987, duration: 0.15, delay: 1.0 },   // B5
      { freq: 987, duration: 0.15, delay: 1.2 },   // B5
      { freq: 987, duration: 0.15, delay: 1.4 },   // B5
      { freq: 1318, duration: 0.3, delay: 1.6 },   // E6
      { freq: 0, duration: 0.1, delay: 1.9 },      // Пауза
    ];
    
    let startTime = audioContext.currentTime;
    
    melody.forEach(note => {
      if (note.freq > 0) {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.type = 'sine';
        oscillator.frequency.value = note.freq;
        
        gainNode.gain.setValueAtTime(0.3, startTime + note.delay);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + note.delay + note.duration);
        
        oscillator.start(startTime + note.delay);
        oscillator.stop(startTime + note.delay + note.duration);
      }
    });
    
    // Повторяем каждые 3 секунды
    ringtoneInterval = setTimeout(() => {
      if (isRinging) playRingtone();
    }, 3000);
    
  } catch (err) {
    console.error('Ошибка воспроизведения рингтона:', err);
  }
}

function stopRingtone() {
  if (!isRinging) return;
  isRinging = false;
  
  if (ringtoneInterval) {
    clearTimeout(ringtoneInterval);
    ringtoneInterval = null;
  }
  
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
}

async function acceptCall() {
  // Останавливаем рингтон
  stopRingtone();
  
  if (incomingCallModal) incomingCallModal.classList.add('hidden');
  if (callModal) callModal.classList.remove('hidden');
  if (callParticipantName) callParticipantName.textContent = currentChat?.displayName || 'Звонок';
  if (callStatus) callStatus.textContent = 'Подключено';

  const call = { type: 'audio' }; // TODO: Получить тип звонка
  
  // Получаем аватарку собеседника
  const recipient = currentChat?.participants?.find(p => p !== currentUser.username);
  const user = users.find(u => u.username === recipient);
  const avatar = user?.avatar || null;
  
  // Отображаем аватарку
  if (avatar) {
    if (callAvatar) {
      callAvatar.src = avatar;
      callAvatar.style.display = 'block';
    }
    if (callAvatarPlaceholder) callAvatarPlaceholder.style.display = 'none';
  } else {
    if (callAvatar) callAvatar.style.display = 'none';
    if (callAvatarPlaceholder) {
      callAvatarPlaceholder.style.display = 'flex';
      callAvatarPlaceholder.textContent = (currentChat?.displayName || 'Звонок').charAt(0).toUpperCase();
    }
  }
  
  if (call.type === 'video') {
    if (callVideos) callVideos.style.display = 'grid';
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (localVideo) localVideo.srcObject = localStream;
      setupAudioAnalysis(localStream);
    } catch (err) { 
      console.error(err); 
      if (callVideos) callVideos.style.display = 'none';
    }
  } else {
    if (callVideos) callVideos.style.display = 'none';
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setupAudioAnalysis(localStream);
    } catch (err) { 
      console.error(err); 
    }
  }

  await setupPeerConnection();
  socket.emit('callAccept', { callId: currentCallId });

  const offer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(offer);
  socket.emit('answer', { callId: currentCallId, answer: offer });
  
  // Запускаем анимацию волн
  startWaveAnimation();
}

function rejectCall() {
  // Останавливаем рингтон
  stopRingtone();
  
  socket.emit('callReject', { callId: currentCallId });
  if (incomingCallModal) incomingCallModal.classList.add('hidden');
  currentCallId = null;
}

function endCall() {
  socket.emit('callEnd', { callId: currentCallId });
  closeCallModal();
  cleanupCall();
}

function closeCallModal() {
  if (callModal) callModal.classList.add('hidden');
  if (incomingCallModal) incomingCallModal.classList.add('hidden');
}

function cleanupCall() {
  if (localStream) localStream.getTracks().forEach(track => track.stop());
  if (peerConnection) peerConnection.close();
  localStream = null;
  peerConnection = null;
  currentCallId = null;
  
  // Останавливаем анализ аудио
  stopAudioAnalysis();
  
  // Останавливаем анимацию волн
  stopWaveAnimation();
}

// ===== АНАЛИЗ АУДИО ДЛЯ АНИМАЦИИ =====
function setupAudioAnalysis(stream) {
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    audioDataSource = audioContext.createMediaStreamSource(stream);
    audioAnalyser = audioContext.createAnalyser();
    audioAnalyser.fftSize = 256;
    audioDataSource.connect(audioAnalyser);
    
    // Запускаем проверку на "разговор"
    checkSpeaking();
  } catch (err) {
    console.error('Ошибка настройки анализа аудио:', err);
  }
}

function stopAudioAnalysis() {
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
  audioAnalyser = null;
  audioDataSource = null;
  isSpeaking = false;
  if (speakingCheckInterval) {
    clearInterval(speakingCheckInterval);
    speakingCheckInterval = null;
  }
}

function checkSpeaking() {
  if (!audioAnalyser) return;
  
  const dataArray = new Uint8Array(audioAnalyser.frequencyBinCount);
  
  speakingCheckInterval = setInterval(() => {
    if (!audioAnalyser) return;
    
    audioAnalyser.getByteFrequencyData(dataArray);
    
    // Получаем средний уровень громкости
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    const average = sum / dataArray.length;
    
    // Порог для определения "разговора"
    const threshold = 15;
    const wasSpeaking = isSpeaking;
    isSpeaking = average > threshold;
    
    // Обновляем визуальные эффекты
    if (isSpeaking !== wasSpeaking) {
      updateAvatarSpeakingState();
    }
    
    // Пульсация аватарки в ритме голоса
    if (isSpeaking) {
      pulseAvatar(average);
    }
  }, 100);
}

function updateAvatarSpeakingState() {
  const avatar = callAvatar || callAvatarPlaceholder;
  const waves = document.querySelector('.call-avatar-waves');
  
  if (isSpeaking) {
    if (avatar) avatar.classList.add('call-avatar-speaking');
    if (waves) waves.classList.add('active');
  } else {
    if (avatar) avatar.classList.remove('call-avatar-speaking');
    if (waves) waves.classList.remove('active');
  }
}

function pulseAvatar(volume) {
  const avatar = callAvatar || callAvatarPlaceholder;
  if (!avatar) return;
  
  // Масштабируем пульсацию от громкости
  const scale = 1 + (volume / 255) * 0.15;
  avatar.style.transform = `scale(${scale})`;
}

// ===== АНИМАЦИЯ ВОЛН =====
function startWaveAnimation() {
  const waves = document.querySelector('.call-avatar-waves');
  if (waves) {
    waves.classList.add('active');
  }
}

function stopWaveAnimation() {
  const waves = document.querySelector('.call-avatar-waves');
  if (waves) {
    waves.classList.remove('active');
  }
  // Сброс трансформации аватарки
  const avatar = callAvatar || callAvatarPlaceholder;
  if (avatar) {
    avatar.classList.remove('call-avatar-speaking');
    avatar.classList.remove('call-avatar-pulse');
    avatar.style.transform = '';
  }
}

function toggleMute() {
  if (localStream) {
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      isAudioEnabled = audioTrack.enabled;
      if (muteBtn) {
        muteBtn.innerHTML = audioTrack.enabled
          ? '<i class="fas fa-microphone"></i>'
          : '<i class="fas fa-microphone-slash"></i>';
      }
    }
  }
}

// Переключение видео
function toggleVideo() {
  if (localStream) {
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      isVideoEnabled = videoTrack.enabled;
      const videoToggleBtn = document.getElementById('video-toggle-btn');
      if (videoToggleBtn) {
        videoToggleBtn.innerHTML = videoTrack.enabled
          ? '<i class="fas fa-video"></i>'
          : '<i class="fas fa-video-slash"></i>';
      }
    }
  }
}

// Получение доступных камер
async function getAvailableCameras() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const camerasList = document.getElementById('cameras-list');
    if (!camerasList) return;
    
    availableCameras = devices.filter(device => device.kind === 'videoinput');
    camerasList.innerHTML = '';
    
    availableCameras.forEach((camera, index) => {
      const btn = document.createElement('button');
      btn.textContent = camera.label || `Камера ${index + 1}`;
      btn.addEventListener('click', () => switchCamera(camera.deviceId));
      camerasList.appendChild(btn);
    });
  } catch (err) {
    console.error('Ошибка получения списка камер:', err);
  }
}

// Переключение камеры
async function switchCamera(cameraId) {
  if (!localStream) return;
  
  try {
    const newStream = await navigator.mediaDevices.getUserMedia({
      video: { deviceId: { exact: cameraId } },
      audio: true
    });
    
    const videoTrack = newStream.getVideoTracks()[0];
    const sender = peerConnection?.getSenders().find(s => s.track?.kind === 'video');
    if (sender) {
      sender.replaceTrack(videoTrack);
    }
    
    if (localVideo) {
      localVideo.srcObject = newStream;
    }
    
    // Закрываем старый видеотрек
    if (localStream) {
      localStream.getVideoTracks().forEach(track => track.stop());
    }
    
    localStream = newStream;
    currentCameraId = cameraId;
    
    const cameraSelectDropdown = document.getElementById('camera-select-dropdown');
    if (cameraSelectDropdown) cameraSelectDropdown.style.display = 'none';
  } catch (err) {
    console.error('Ошибка переключения камеры:', err);
  }
}

function toggleSpeaker() {
  console.log('Toggle speaker');
}

// ===== УВЕДОМЛЕНИЯ =====
function showNotification(title, body) {
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.innerHTML = `
    <div class="notification-header">
      <span class="notification-title">${escapeHtml(title)}</span>
      <button class="notification-close"><i class="fas fa-times"></i></button>
    </div>
    <div class="notification-body">${escapeHtml(body)}</div>
  `;
  
  notification.querySelector('.notification-close').addEventListener('click', () => {
    notification.remove();
  });
  
  notificationsContainer.appendChild(notification);
  
  setTimeout(() => {
    notification.style.opacity = '0';
    setTimeout(() => notification.remove(), 300);
  }, 5000);
  
  // Browser notification
  if (Notification.permission === 'granted') {
    new Notification(title, { body, icon: '/icon.png' });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission();
  }
}

// ===== УТИЛИТЫ =====
function formatMessageTime(date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function viewImage(url) {
  window.open(url, '_blank');
}

let currentAudio = null;
let currentAudioBtn = null;

function toggleAudioPlay(messageId, btnElement) {
  // Если уже играет это сообщение
  if (currentAudio && currentAudioBtn === btnElement && !currentAudio.paused) {
    currentAudio.pause();
    btnElement.innerHTML = '<i class="fas fa-play"></i>';
    btnElement.classList.remove('playing');
    
    // Останавливаем волны
    const waveBars = btnElement.parentElement.querySelectorAll('.wave-bar');
    waveBars.forEach(bar => bar.classList.add('paused'));
    return;
  }
  
  // Останавливаем предыдущее аудио
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    if (currentAudioBtn) {
      currentAudioBtn.innerHTML = '<i class="fas fa-play"></i>';
      currentAudioBtn.classList.remove('playing');
      
      const prevWaveBars = currentAudioBtn.parentElement.querySelectorAll('.wave-bar');
      prevWaveBars.forEach(bar => bar.classList.add('paused'));
    }
  }
  
  const message = messages[currentChat?.id]?.find(m => m.id === messageId);
  if (!message || !message.fileUrl) return;

  currentAudio = new Audio(message.fileUrl);
  currentAudioBtn = btnElement;
  
  // Обновляем иконку при завершении
  currentAudio.onended = () => {
    btnElement.innerHTML = '<i class="fas fa-play"></i>';
    btnElement.classList.remove('playing');
    
    const waveBars = btnElement.parentElement.querySelectorAll('.wave-bar');
    waveBars.forEach(bar => bar.classList.add('paused'));
    
    currentAudio = null;
    currentAudioBtn = null;
  };
  
  currentAudio.play();
  btnElement.innerHTML = '<i class="fas fa-pause"></i>';
  btnElement.classList.add('playing');
  
  // Запускаем волны
  const waveBars = btnElement.parentElement.querySelectorAll('.wave-bar');
  waveBars.forEach(bar => bar.classList.remove('paused'));
}

// Глобальные функции
window.toggleAudioPlay = toggleAudioPlay;
window.playAudio = toggleAudioPlay; // Для совместимости
window.viewImage = viewImage;
window.toggleVideoNotePlay = toggleVideoNotePlay;

function toggleVideoNotePlay(messageId, element) {
  const video = element.querySelector('video');
  const playIcon = element.querySelector('.video-note-play i');
  
  if (!video) return;
  
  if (video.paused) {
    video.play();
    if (playIcon) {
      playIcon.className = 'fas fa-pause';
    }
  } else {
    video.pause();
    if (playIcon) {
      playIcon.className = 'fas fa-play';
    }
  }
  
  // Когда видео заканчивается, сбрасываем иконку
  video.onended = () => {
    if (playIcon) {
      playIcon.className = 'fas fa-play';
    }
  };
}

// ===== ВИДЕО-КРУЖКИ =====
let videoStream = null;
let mediaRecorder = null;
let videoChunks = [];
let isRecordingVideo = false;
let videoRecordingStartTime = null;
let videoTimerInterval = null;
let recordedVideoBlob = null;

function openVideoNoteModal() {
  if (!videoNoteModal) return;
  videoNoteModal.classList.remove('hidden');
  startVideoPreview();
}

function closeVideoNoteModalFunc() {
  if (!videoNoteModal) return;
  videoNoteModal.classList.add('hidden');
  stopVideoPreview();
  resetVideoNote();
}

async function startVideoPreview() {
  try {
    videoStream = await navigator.mediaDevices.getUserMedia({ 
      video: { 
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 640 }
      }, 
      audio: true 
    });
    if (videoPreview) {
      videoPreview.srcObject = videoStream;
    }
  } catch (err) {
    console.error('Ошибка доступа к камере:', err);
    alert('Нет доступа к камере. Проверьте разрешения.');
  }
}

function stopVideoPreview() {
  if (videoStream) {
    videoStream.getTracks().forEach(track => track.stop());
    videoStream = null;
  }
  if (videoPreview) {
    videoPreview.srcObject = null;
  }
}

function toggleVideoRecording() {
  if (isRecordingVideo) {
    stopVideoRecording();
  } else {
    startVideoRecording();
  }
}

async function startVideoRecording() {
  if (!videoStream) {
    await startVideoPreview();
  }
  
  try {
    mediaRecorder = new MediaRecorder(videoStream, {
      mimeType: 'video/webm;codecs=vp9,opus',
      videoBitsPerSecond: 500000
    });
    
    videoChunks = [];
    
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        videoChunks.push(e.data);
      }
    };
    
    mediaRecorder.onstop = () => {
      recordedVideoBlob = new Blob(videoChunks, { type: 'video/webm' });
      if (videoNoteSendBtn) {
        videoNoteSendBtn.disabled = false;
      }
    };
    
    mediaRecorder.start();
    isRecordingVideo = true;
    videoRecordingStartTime = Date.now();
    
    if (videoNoteRecordBtn) {
      videoNoteRecordBtn.classList.add('recording');
      videoNoteRecordBtn.innerHTML = '<i class="fas fa-stop"></i>';
    }
    
    // Запускаем таймер
    startVideoTimer();
  } catch (err) {
    console.error('Ошибка записи видео:', err);
    alert('Не удалось начать запись видео');
  }
}

function stopVideoRecording() {
  if (mediaRecorder && isRecordingVideo) {
    mediaRecorder.stop();
    isRecordingVideo = false;
    
    if (videoNoteRecordBtn) {
      videoNoteRecordBtn.classList.remove('recording');
      videoNoteRecordBtn.innerHTML = '<i class="fas fa-circle"></i>';
    }
    
    // Останавливаем таймер
    stopVideoTimer();
  }
}

function startVideoTimer() {
  if (!videoTimer) return;
  
  videoTimerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - videoRecordingStartTime) / 1000);
    if (elapsed >= 60) {
      stopVideoRecording();
    }
    videoTimer.textContent = formatDuration(elapsed);
  }, 1000);
}

function stopVideoTimer() {
  if (videoTimerInterval) {
    clearInterval(videoTimerInterval);
    videoTimerInterval = null;
  }
}

function resetVideoNote() {
  stopVideoRecording();
  stopVideoTimer();
  recordedVideoBlob = null;
  videoChunks = [];
  
  if (videoNoteSendBtn) {
    videoNoteSendBtn.disabled = true;
  }
  if (videoTimer) {
    videoTimer.textContent = '0:00';
  }
}

function deleteVideoNote() {
  resetVideoNote();
}

async function sendVideoNote() {
  if (!recordedVideoBlob || !currentChat) return;
  
  const reader = new FileReader();
  reader.onload = (event) => {
    const duration = Math.floor((Date.now() - videoRecordingStartTime) / 1000);
    
    socket.emit('uploadFile', {
      fileData: event.target.result,
      fileName: `videonote_${Date.now()}.webm`,
      fileType: 'video/webm'
    });
    
    // Сохраняем длительность для последующей отправки
    window.pendingVideoNoteDuration = duration;
    
    closeVideoNoteModalFunc();
  };
  reader.readAsDataURL(recordedVideoBlob);
}

// ===== УСТРОЙСТВА =====

// Открытие модального окна устройств
function openDevicesModal() {
  if (!devicesModal) return;
  devicesModal.classList.remove('hidden');
  // Запрашиваем список устройств у сервера
  socket.emit('getDevices');
}

// Рендеринг списка устройств
function renderDevicesList(devices, currentDeviceId) {
  if (!devicesList) return;
  
  devicesList.innerHTML = '';
  
  if (!devices || devices.length === 0) {
    devicesList.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">Нет активных устройств</p>';
    return;
  }
  
  devices.forEach(device => {
    const deviceEl = document.createElement('div');
    deviceEl.className = 'device-item' + (device.deviceId === currentDeviceId ? ' current' : '');
    
    const isOwner = device.isOwner;
    const isCurrent = device.deviceId === currentDeviceId;
    
    // Форматируем дату
    const lastSeen = new Date(device.lastSeen);
    const now = new Date();
    const diffMs = now - lastSeen;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    let lastSeenText;
    if (diffMins < 1) {
      lastSeenText = 'Только что';
    } else if (diffMins < 60) {
      lastSeenText = `${diffMins} мин. назад`;
    } else if (diffHours < 24) {
      lastSeenText = `${diffHours} ч. назад`;
    } else {
      lastSeenText = `${diffDays} дн. назад`;
    }
    
    // Определяем иконку устройства
    let deviceIcon = 'fa-mobile-alt';
    if (device.name?.toLowerCase().includes('desktop') || device.name?.toLowerCase().includes('компьютер')) {
      deviceIcon = 'fa-desktop';
    } else if (device.name?.toLowerCase().includes('tablet') || device.name?.toLowerCase().includes('планшет')) {
      deviceIcon = 'fa-tablet';
    }
    
    deviceEl.innerHTML = `
      <div class="device-item-info">
        <div class="device-icon">
          <i class="fas ${deviceIcon}"></i>
        </div>
        <div class="device-details">
          <div class="device-name">
            ${device.name || 'Неизвестное устройство'}
            ${isCurrent ? '<span class="device-current-badge">Текущее</span>' : ''}
            ${isOwner ? '<span class="device-owner-badge">Владелец</span>' : ''}
          </div>
          <div class="device-meta">
            ${device.ip || ''} • ${lastSeenText}
          </div>
        </div>
      </div>
      ${!isCurrent ? `<button class="device-terminate-btn" data-device-id="${device.deviceId}">Завершить</button>` : ''}
    `;
    
    devicesList.appendChild(deviceEl);
  });
  
  // Добавляем обработчики кнопок "Завершить"
  document.querySelectorAll('.device-terminate-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const deviceId = btn.dataset.deviceId;
      terminateDevice(deviceId);
    });
  });
}

// Завершение устройства
function terminateDevice(deviceId) {
  if (!confirm('Вы уверены, что хотите завершить эту сессию?')) return;
  
  socket.emit('terminateDevice', { deviceId });
}

// Обработчики сокетов для устройств
socket.on('devicesList', (data) => {
  renderDevicesList(data.devices, data.currentDeviceId);
});

socket.on('deviceTerminated', (data) => {
  if (data.success) {
    showNotification('Устройство отключено', 'Сессия завершена');
    // Обновляем список
    socket.emit('getDevices');
  } else {
    showNotification('Ошибка', data.error || 'Не удалось завершить сессию');
  }
});

socket.on('deviceKickBlocked', (data) => {
  showNotification('Нельзя завершить сессию', data.reason || 'Это устройство было добавлено недавно и находится под защитой');
});

socket.on('sessionTerminated', (data) => {
  showNotification('Сессия завершена', data.reason || 'Ваша сессия была завершена с другого устройства');
  localStorage.removeItem('kiloSession');
  setTimeout(() => {
    location.reload();
  }, 2000);
});

