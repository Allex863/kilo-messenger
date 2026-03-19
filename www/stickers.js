// ===== ГЕНЕРАТОР СТИКЕРОВ И ЭМОДЗИ =====

// Генерация стикеров в SVG формате
function generateStickerSVG(emoji, size = 100) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
      <defs>
        <linearGradient id="grad-${emoji}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#FFD700;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#FFA500;stop-opacity:1" />
        </linearGradient>
        <filter id="shadow-${emoji}">
          <feDropShadow dx="2" dy="2" stdDeviation="2" flood-opacity="0.3"/>
        </filter>
      </defs>
      <circle cx="${size/2}" cy="${size/2}" r="${size/2 - 2}" fill="url(#grad-${emoji})" filter="url(#shadow-${emoji})"/>
      <text x="${size/2}" y="${size/1.5}" font-size="${size/1.5}" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
    </svg>
  `;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

// Пак генерированных стикеров
const generatedStickerPack = [
  '😀', '😂', '😍', '🥰', '😎', 
  '🤔', '😢', '😡', '👍', '👎', 
  '👏', '🙌', '🔥', '❤️', '💔', 
  '✨', '🎉', '🎁', '🍕', '🍔', 
  '☕', '🍺', '🚀', '💻', '📱', 
  '💰', '🏆', '💪', '🧠', '👀', 
  '💯', '✅', '❌', '⭐', '🌟',
  '💎', '🎯', '🎨', '🎭', '🎪',
  '🦄', '🐱', '🐶', '🦊', '🦁',
  '🌈', '🌸', '🌺', '🌻', '🌼',
  '🍀', '🌴', '🌲', '🌳', '🌵'
];

// Рендеринг стикеров с генерацией SVG
function renderGeneratedStickers() {
  const stickerGrid = document.getElementById('sticker-grid');
  if (!stickerGrid) return;
  
  stickerGrid.innerHTML = '';
  generatedStickerPack.forEach(emoji => {
    const stickerItem = document.createElement('div');
    stickerItem.className = 'sticker-item';
    
    const img = document.createElement('img');
    img.src = generateStickerSVG(emoji);
    img.alt = emoji;
    
    stickerItem.appendChild(img);
    stickerItem.addEventListener('click', () => sendSticker(emoji));
    stickerGrid.appendChild(stickerItem);
  });
}

// Apple-style эмодзи (CSS градиенты)
const appleEmojis = {
  '😀': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😀' },
  '😂': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😂' },
  '😍': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😍' },
  '🥰': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '🥰' },
  '😎': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😎' },
  '🤔': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '🤔' },
  '😢': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😢' },
  '😡': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😡' },
  '❤️': { bg: 'linear-gradient(135deg, #FF6B6B, #EE5A5A)', emoji: '❤️' },
  '🔥': { bg: 'linear-gradient(135deg, #FF6B35, #F7931E)', emoji: '🔥' },
  '🎉': { bg: 'linear-gradient(135deg, #9B59B6, #8E44AD)', emoji: '🎉' },
  '✨': { bg: 'linear-gradient(135deg, #FFD700, #FFE135)', emoji: '✨' },
  '👍': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '👍' },
  '👎': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '👎' },
  '👏': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '👏' },
  '💔': { bg: 'linear-gradient(135deg, #FF6B6B, #EE5A5A)', emoji: '💔' },
  '😭': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😭' },
  '😱': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '😱' },
  '🤝': { bg: 'linear-gradient(135deg, #FFD700, #FFA500)', emoji: '🤝' },
  '💯': { bg: 'linear-gradient(135deg, #FF6B6B, #EE5A5A)', emoji: '💯' }
};

// Рендеринг Apple-эмодзи
function renderAppleEmojis() {
  const emojiGrid = document.getElementById('emoji-grid');
  if (!emojiGrid) return;
  
  emojiGrid.innerHTML = '';
  
  Object.keys(appleEmojis).forEach(emoji => {
    const emojiItem = document.createElement('div');
    emojiItem.className = 'emoji-item apple-emoji';
    emojiItem.style.cssText = `
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: ${appleEmojis[emoji].bg};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      cursor: pointer;
      transition: transform 0.2s;
    `;
    emojiItem.textContent = appleEmojis[emoji].emoji;
    emojiItem.addEventListener('click', () => insertEmoji(emoji));
    emojiGrid.appendChild(emojiItem);
  });
  
  // Добавляем обычные эмодзи после Apple
  const standardEmojis = ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '🙂', '🙃', '😉', '😊', '😇', '🤗', '🤭', '🤫', '🤐', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🤓', '🧐', '😕', '😟', '🙁', '☹️', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿', '💀', '☠️', '💩', '🤡', '👹', '👺', '👻', '👽', '👾', '🤖'];
  
  standardEmojis.forEach(emoji => {
    const emojiItem = document.createElement('div');
    emojiItem.className = 'emoji-item';
    emojiItem.textContent = emoji;
    emojiItem.addEventListener('click', () => insertEmoji(emoji));
    emojiGrid.appendChild(emojiItem);
  });
}

// Экспорт функций
window.generateStickerSVG = generateStickerSVG;
window.renderGeneratedStickers = renderGeneratedStickers;
window.renderAppleEmojis = renderAppleEmojis;
