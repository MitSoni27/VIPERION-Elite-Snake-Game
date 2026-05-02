(function(){
  // ---------- DOM elements ----------
  const canvas = document.getElementById('snakeCanvas');
  const ctx = canvas.getContext('2d');
  const scoreSpan = document.getElementById('gameScore');
  const highSpan = document.getElementById('gameHigh');
  const startBtn = document.getElementById('startBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const guideBtn = document.getElementById('guideBtn');
  const guideModal = document.getElementById('guideModal');
  const closeGuide = document.getElementById('closeGuide');
  const difficultySelect = document.getElementById('difficulty');
  const nameModal = document.getElementById('nameModal');
  const gameRoot = document.getElementById('gameRoot');
  const playerNameInput = document.getElementById('playerName');
  const confirmNameBtn = document.getElementById('confirmName');
  const playerTagSpan = document.getElementById('playerTag');
  const modalThemeBtn = document.getElementById('modalThemeBtn');
  const mainThemeBtn = document.getElementById('mainThemeBtn');

  // ---------- Game Constants ----------
  const BOARD_SIZE = 20;
  const CELL_SIZE = canvas.width / BOARD_SIZE; // 30px

  let snake = [
    {x: 10, y: 10},
    {x: 9, y: 10},
    {x: 8, y: 10}
  ];
  let food = {x: 15, y: 12};
  let direction = 'right';
  let nextDir = 'right';
  let score = 0;
  let highScore = 0;
  let isRunning = false;
  let isPaused = false;
  let gameOverFlag = false;
  let animationId = null;
  let lastMoveTime = 0;
  let currentSpeedMs = 110; // medium default

  const speedMap = { easy: 150, medium: 110, hard: 68 };
  let playerName = "MYSTIC";

  // ---------- Audio (Web Audio) ----------
  let audioCtx = null;
  function initAudio() {
    if (!audioCtx && window.AudioContext) {
      audioCtx = new AudioContext();
    }
  }
  function playSound(freq, duration, vol = 0.12) {
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.value = freq;
      gain.gain.value = vol;
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.stop(audioCtx.currentTime + duration);
    } catch(e) {}
  }
  const eatSound = () => playSound(880, 0.12, 0.18);
  const gameOverSound = () => playSound(160, 0.6, 0.2);

  // ---------- High Score ----------
  function loadHighScore() {
    const stored = localStorage.getItem('viperion_best');
    highScore = stored ? parseInt(stored) : 0;
    highSpan.innerText = highScore;
  }
  function updateHighScore() {
    if (score > highScore) {
      highScore = score;
      highSpan.innerText = highScore;
      localStorage.setItem('viperion_best', highScore);
    }
  }
  function updateScoreUI() {
    scoreSpan.innerText = score;
    if (score > highScore) updateHighScore();
  }

  // ---------- Food Generation ----------
  function generateFood() {
    for (let tries = 0; tries < 4000; tries++) {
      const randX = Math.floor(Math.random() * BOARD_SIZE);
      const randY = Math.floor(Math.random() * BOARD_SIZE);
      if (!snake.some(seg => seg.x === randX && seg.y === randY)) {
        food = {x: randX, y: randY};
        return;
      }
    }
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        if (!snake.some(s => s.x === x && s.y === y)) {
          food = {x, y};
          return;
        }
      }
    }
    gameLose();
  }

  // ---------- Game Over ----------
  function gameLose() {
    if (gameOverFlag) return;
    gameOverFlag = true;
    isRunning = false;
    if (animationId) cancelAnimationFrame(animationId);
    animationId = null;
    gameOverSound();
    drawCanvas();
    showGameOverMsg();
  }

  function showGameOverMsg() {
    const parent = canvas.parentNode;
    let old = parent.querySelector('.go-message');
    if (old) old.remove();
    const msgDiv = document.createElement('div');
    msgDiv.className = 'go-message';
    msgDiv.innerText = `💀 GAME OVER • ${playerName} 💀`;
    msgDiv.style.position = 'absolute';
    msgDiv.style.top = '50%';
    msgDiv.style.left = '50%';
    msgDiv.style.transform = 'translate(-50%, -50%)';
    msgDiv.style.background = 'rgba(0,0,0,0.85)';
    msgDiv.style.backdropFilter = 'blur(12px)';
    msgDiv.style.padding = '10px 22px';
    msgDiv.style.borderRadius = '50px';
    msgDiv.style.fontWeight = 'bold';
    msgDiv.style.fontSize = '1rem';
    msgDiv.style.color = '#FBBF24';
    msgDiv.style.border = '1px solid #F59E0B';
    msgDiv.style.whiteSpace = 'nowrap';
    msgDiv.style.fontFamily = 'Poppins';
    msgDiv.style.zIndex = '20';
    parent.style.position = 'relative';
    parent.appendChild(msgDiv);
    setTimeout(() => { if(msgDiv) msgDiv.remove(); }, 1700);
  }

  // ---------- Snake Movement ----------
  function moveSnake() {
    if (!isRunning || isPaused || gameOverFlag) return false;
    direction = nextDir;
    let newHead = {...snake[0]};
    switch(direction) {
      case 'right': newHead.x += 1; break;
      case 'left': newHead.x -= 1; break;
      case 'up': newHead.y -= 1; break;
      case 'down': newHead.y += 1; break;
    }
    const willEat = (newHead.x === food.x && newHead.y === food.y);
    if (willEat) {
      snake.unshift(newHead);
      score += 10;
      updateScoreUI();
      eatSound();
      generateFood();
    } else {
      snake.unshift(newHead);
      snake.pop();
    }
    const head = snake[0];
    if (head.x < 0 || head.x >= BOARD_SIZE || head.y < 0 || head.y >= BOARD_SIZE) {
      gameLose();
      return false;
    }
    for (let i = 1; i < snake.length; i++) {
      if (snake[i].x === head.x && snake[i].y === head.y) {
        gameLose();
        return false;
      }
    }
    return true;
  }

  // ---------- Drawing (Modern Snake with Head & Eyes) ----------
  function drawCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Grid
    ctx.strokeStyle = (document.body.classList.contains('dark')) ? 'rgba(74,222,128,0.2)' : 'rgba(245,158,11,0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= BOARD_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, canvas.height);
      ctx.stroke();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(canvas.width, i * CELL_SIZE);
      ctx.stroke();
    }
    // Draw Snake (with head distinction)
    for (let i = 0; i < snake.length; i++) {
      const seg = snake[i];
      const isHead = (i === 0);
      const x = seg.x * CELL_SIZE;
      const y = seg.y * CELL_SIZE;
      const gradient = ctx.createLinearGradient(x+2, y+2, x+CELL_SIZE-2, y+CELL_SIZE-2);
      if (isHead) {
        gradient.addColorStop(0, '#F59E0B');
        gradient.addColorStop(1, '#D97706');
      } else {
        gradient.addColorStop(0, '#2DD4BF');
        gradient.addColorStop(1, '#0D9488');
      }
      ctx.fillStyle = gradient;
      ctx.shadowBlur = 5;
      ctx.shadowColor = isHead ? '#FBBF24' : '#2DD4BF';
      ctx.fillRect(x + 1.5, y + 1.5, CELL_SIZE - 3, CELL_SIZE - 3);
      // Eyes for head
      if (isHead) {
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowBlur = 0;
        const eyeSize = 5;
        const eyeOffset = 8;
        if (direction === 'right') {
          ctx.fillRect(x + CELL_SIZE - 12, y + 8, eyeSize, eyeSize);
          ctx.fillRect(x + CELL_SIZE - 12, y + CELL_SIZE - 13, eyeSize, eyeSize);
          ctx.fillStyle = '#000';
          ctx.fillRect(x + CELL_SIZE - 10, y + 9, 3, 3);
          ctx.fillRect(x + CELL_SIZE - 10, y + CELL_SIZE - 12, 3, 3);
        } else if (direction === 'left') {
          ctx.fillRect(x + 7, y + 8, eyeSize, eyeSize);
          ctx.fillRect(x + 7, y + CELL_SIZE - 13, eyeSize, eyeSize);
          ctx.fillStyle = '#000';
          ctx.fillRect(x + 9, y + 9, 3, 3);
          ctx.fillRect(x + 9, y + CELL_SIZE - 12, 3, 3);
        } else if (direction === 'up') {
          ctx.fillRect(x + 8, y + 7, eyeSize, eyeSize);
          ctx.fillRect(x + CELL_SIZE - 13, y + 7, eyeSize, eyeSize);
          ctx.fillStyle = '#000';
          ctx.fillRect(x + 9, y + 9, 3, 3);
          ctx.fillRect(x + CELL_SIZE - 12, y + 9, 3, 3);
        } else {
          ctx.fillRect(x + 8, y + CELL_SIZE - 12, eyeSize, eyeSize);
          ctx.fillRect(x + CELL_SIZE - 13, y + CELL_SIZE - 12, eyeSize, eyeSize);
          ctx.fillStyle = '#000';
          ctx.fillRect(x + 9, y + CELL_SIZE - 10, 3, 3);
          ctx.fillRect(x + CELL_SIZE - 12, y + CELL_SIZE - 10, 3, 3);
        }
      }
    }
    ctx.shadowBlur = 0;
    // Food
    ctx.fillStyle = '#F97316';
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#FBBF24';
    ctx.beginPath();
    ctx.arc(food.x * CELL_SIZE + CELL_SIZE/2, food.y * CELL_SIZE + CELL_SIZE/2, CELL_SIZE * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE4B5';
    ctx.beginPath();
    ctx.arc(food.x * CELL_SIZE + CELL_SIZE/2, food.y * CELL_SIZE + CELL_SIZE/2, CELL_SIZE * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Game over or pause text
    if (gameOverFlag && !isRunning) {
      ctx.font = `bold 28px 'Poppins'`;
      ctx.fillStyle = document.body.classList.contains('dark') ? '#FFD966' : '#D97706';
      ctx.fillText("☠️ GAME OVER ☠️", canvas.width/2 - 110, canvas.height/2 - 20);
    } else if (isPaused && isRunning && !gameOverFlag) {
      ctx.font = `bold 30px 'Poppins'`;
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText("⏸ PAUSED", canvas.width/2 - 70, canvas.height/2);
    }
  }

  // ---------- Game Loop ----------
  function gameLoop(now) {
    if (!isRunning || gameOverFlag) {
      drawCanvas();
      if (animationId) { cancelAnimationFrame(animationId); animationId = null; }
      return;
    }
    if (isPaused) {
      drawCanvas();
      animationId = requestAnimationFrame(gameLoop);
      return;
    }
    if (now - lastMoveTime >= currentSpeedMs) {
      lastMoveTime = now;
      moveSnake();
      drawCanvas();
    } else {
      drawCanvas();
    }
    animationId = requestAnimationFrame(gameLoop);
  }

  // ---------- Control Functions ----------
  function startGame() {
    if (gameOverFlag) {
      resetFullGame();
      isRunning = true;
      gameOverFlag = false;
      isPaused = false;
    } else if (!isRunning) {
      isRunning = true;
      isPaused = false;
      gameOverFlag = false;
    } else if (isPaused) {
      isPaused = false;
    }
    if (animationId) cancelAnimationFrame(animationId);
    lastMoveTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
  }

  function pauseGame() {
    if (isRunning && !gameOverFlag && !isPaused) {
      isPaused = true;
      drawCanvas();
    }
  }

  function resetFullGame() {
    if (animationId) cancelAnimationFrame(animationId);
    animationId = null;
    isRunning = false;
    gameOverFlag = false;
    isPaused = false;
    snake = [
      {x: 10, y: 10},
      {x: 9, y: 10},
      {x: 8, y: 10}
    ];
    direction = 'right';
    nextDir = 'right';
    score = 0;
    scoreSpan.innerText = "0";
    updateScoreUI();
    generateFood();
    drawCanvas();
  }

  function setDifficulty() {
    currentSpeedMs = speedMap[difficultySelect.value];
    if (isRunning && !gameOverFlag && !isPaused) {
      if (animationId) cancelAnimationFrame(animationId);
      lastMoveTime = performance.now();
      animationId = requestAnimationFrame(gameLoop);
    }
  }

  function changeDirection(newDir) {
    if (!isRunning || gameOverFlag || isPaused) return;
    const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
    if (opposite[newDir] !== direction) {
      nextDir = newDir;
    }
  }

  // ---------- Theme Toggle ----------
  function setTheme(theme) {
    const body = document.body;
    if (theme === 'light') {
      body.classList.remove('dark');
      body.classList.add('light');
    } else {
      body.classList.remove('light');
      body.classList.add('dark');
    }
    const isDark = body.classList.contains('dark');
    const themeText = isDark ? '🌙 DARK' : '☀️ LIGHT';
    modalThemeBtn.innerText = themeText;
    mainThemeBtn.innerText = themeText;
    drawCanvas();
  }

  function toggleTheme() {
    const isDark = document.body.classList.contains('dark');
    setTheme(isDark ? 'light' : 'dark');
  }

  modalThemeBtn.addEventListener('click', toggleTheme);
  mainThemeBtn.addEventListener('click', toggleTheme);

  // ---------- Keyboard & Swipe ----------
  function handleKey(e) {
    if (e.key === 'ArrowUp') changeDirection('up');
    else if (e.key === 'ArrowDown') changeDirection('down');
    else if (e.key === 'ArrowLeft') changeDirection('left');
    else if (e.key === 'ArrowRight') changeDirection('right');
    else if (e.key === ' ' || e.key === 'Space') {
      e.preventDefault();
      if (isRunning && !gameOverFlag) pauseGame();
    }
  }
  window.addEventListener('keydown', handleKey);

  let touchStart = null;
  function onTouchStart(e) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    touchStart = { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
  }
  function onTouchEnd(e) {
    if (!touchStart) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const endX = e.changedTouches[0].clientX - rect.left;
    const endY = e.changedTouches[0].clientY - rect.top;
    const dx = endX - touchStart.x;
    const dy = endY - touchStart.y;
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) { touchStart = null; return; }
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) changeDirection('right');
      else changeDirection('left');
    } else {
      if (dy > 0) changeDirection('down');
      else changeDirection('up');
    }
    touchStart = null;
  }
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  document.querySelectorAll('.dpad-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const dir = btn.getAttribute('data-dir');
      if (dir) changeDirection(dir);
    });
  });

  startBtn.addEventListener('click', startGame);
  pauseBtn.addEventListener('click', pauseGame);
  restartBtn.addEventListener('click', () => { resetFullGame(); startGame(); });
  difficultySelect.addEventListener('change', setDifficulty);
  guideBtn.addEventListener('click', () => guideModal.style.display = 'flex');
  closeGuide.addEventListener('click', () => guideModal.style.display = 'none');

  // ---------- Name Modal ----------
  confirmNameBtn.addEventListener('click', () => {
    let raw = playerNameInput.value.trim();
    if (raw === "") raw = "VIPER";
    playerName = raw.slice(0, 14);
    playerTagSpan.innerHTML = `🐍 ${playerName} • READY`;
    nameModal.style.display = 'none';
    gameRoot.style.opacity = '1';
    initAudio();
    loadHighScore();
    resetFullGame();
    drawCanvas();
    setDifficulty();
  });
  playerNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') confirmNameBtn.click();
  });

  // Initial setup
  loadHighScore();
  resetFullGame();
  drawCanvas();
  setTheme('dark');
  gameRoot.style.opacity = '0';
})();