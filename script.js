// --- DOM Elements ---
const screens = document.querySelectorAll('.screen');
const btnPlay = document.getElementById('btn-play');
const btnSettings = document.getElementById('btn-settings');
const btnCredits = document.getElementById('btn-credits');
const btnCharacter = document.getElementById('btn-character');
const btnsBack = document.querySelectorAll('.btn-back');
const mapCards = document.querySelectorAll('.map-card');
const charCards = document.querySelectorAll('.char-card');
const previewCanvases = document.querySelectorAll('.char-preview');

const gameUi = document.getElementById('game-ui');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score-display');
const highScoreDisplay = document.getElementById('high-score-display');
const healthBarFill = document.getElementById('health-bar-fill');
const gameOverOverlay = document.getElementById('game-over');
const finalScoreDisplay = document.getElementById('final-score');
const finalHighScoreDisplay = document.getElementById('final-high-score');
const btnRestart = document.getElementById('btn-restart');
const btnMenu = document.getElementById('btn-menu');
const btnDiffs = document.querySelectorAll('.btn-diff');

// --- Game State ---
let currentMap = 'space'; 
let currentChar = 'greeny';
let currentDifficulty = 'medium'; // easy, medium, hard
const charColors = { greeny: '#00ff55', penguin: '#222222', alien: '#aa00ff', human: '#ffcc99', wilson: '#f0c030', punch: '#8B4513' };
let highScore = localStorage.getItem('galacticHighscore') || 0;
let gameLoopId;
let isPlaying = false;
let score = 0;
let health = 100;
let frameCount = 0;

// --- Punch Jungle Swing State ---
let punchSwing = { active: false, phase: 0, armExtend: 0, vy: 0 };
let punchSpacePressed = false;

// --- Audio State ---
let musicEnabled = true;
let sfxEnabled = true;
const musicToggle = document.getElementById('music-toggle');
const sfxToggle = document.getElementById('sfx-toggle');

// (Placeholder for music - User can add a file named 'bg-music.mp3')
const bgMusic = new Audio(); 
bgMusic.loop = true;


// --- Entity Arrays ---
let player;
let obstacles = [];
let particles = [];
let stars = [];

// --- Input Handling ---
const keys = {
    w: false, a: false, s: false, d: false,
    ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false
};

window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key) || keys.hasOwnProperty(e.key.toLowerCase())) {
        keys[e.key.toLowerCase()] = true;
        if(e.key.startsWith('Arrow')) keys[e.key] = true;
    }
    if (e.code === 'Space') {
        e.preventDefault();
        if (!punchSpacePressed && currentChar === 'punch' && currentMap === 'jungle') {
            punchSpacePressed = true;
            // Trigger swing
            punchSwing.active = true;
            punchSwing.phase  = 0;
            punchSwing.armExtend = 0;
            punchSwing.vy = -14; // jump force
        }
    }
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key) || keys.hasOwnProperty(e.key.toLowerCase())) {
        keys[e.key.toLowerCase()] = false;
        if(e.key.startsWith('Arrow')) keys[e.key] = false;
    }
    if (e.code === 'Space') punchSpacePressed = false;
});

// --- UI Navigation ---
function showScreen(screenId) {
    screens.forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

btnPlay.addEventListener('click', () => showScreen('difficulty-menu'));
btnSettings.addEventListener('click', () => showScreen('settings-menu'));
btnCredits.addEventListener('click', () => showScreen('credits-menu'));
btnCharacter.addEventListener('click', () => showScreen('character-menu'));

btnDiffs.forEach(btn => {
    btn.addEventListener('click', () => {
        currentDifficulty = btn.getAttribute('data-diff');
        showScreen('map-menu');
    });
});

btnsBack.forEach(btn => {
    btn.addEventListener('click', () => showScreen('main-menu'));
});

mapCards.forEach(card => {
    card.addEventListener('click', () => {
        currentMap = card.getAttribute('data-map');
        startGame();
    });
});

charCards.forEach(card => {
    card.addEventListener('click', () => {
        charCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        currentChar = card.getAttribute('data-char');
    });
});

// --- Audio Toggles ---
if (musicToggle) {
    musicToggle.addEventListener('change', () => {
        musicEnabled = musicToggle.checked;
        if (musicEnabled && isPlaying) {
            bgMusic.play().catch(() => {});
        } else {
            bgMusic.pause();
        }
    });
}
if (sfxToggle) {
    sfxToggle.addEventListener('change', () => {
        sfxEnabled = sfxToggle.checked;
    });
}

function playSound(type) {
    if (!sfxEnabled) return;
    // Example: Play explosion sound
    // if (type === 'explosion') { new Audio('explosion.mp3').play(); }
}


btnRestart.addEventListener('click', startGame);
btnMenu.addEventListener('click', () => {
    gameOverOverlay.classList.add('hidden');
    showScreen('main-menu');
    gameUi.classList.remove('active');
});

// --- Resize Canvas ---
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// --- Map Themes ---
const themes = {
    space:  { bg: '#1a0525', playerColor: '#00ffcc', obstacleColor: '#8a2be2',  particleColor: '#ff88dd' },
    mars:   { bg: '#3a1208', playerColor: '#ffaa00', obstacleColor: '#882211',  particleColor: '#ffddaa' },
    earth:  { bg: '#2e7d32', playerColor: '#ffee00', obstacleColor: '#5c4033',  particleColor: '#88ccff', isGrass: true },
    ice:    { bg: '#dcedf9', playerColor: '#33ccff', obstacleColor: '#ffffff',  particleColor: '#aaddff' },
    desert: { bg: '#fedc97', playerColor: '#111',    obstacleColor: '#228b22',  particleColor: '#ffcc66' },
    farm:   { bg: '#87CEEB', playerColor: '#ff4444', obstacleColor: '#cd853f',  particleColor: '#ffffff' },
    jungle: { bg: '#122200', playerColor: '#00ff55', obstacleColor: '#5d3a1a',  particleColor: '#88ff44' },
    candy:  { bg: '#ffe4e1', playerColor: '#ff69b4', obstacleColor: '#ff1493',  particleColor: '#ffb6c1' },
    forest: { bg: '#e8f5e9', playerColor: '#00bcd4', obstacleColor: '#2e7d32',  particleColor: '#a5d6a7' }
};

// --- Classes ---
class Player {
    constructor() {
        this.width = 40;
        this.height = 40;
        this.x = 100;
        this.y = canvas.height / 2 - this.height / 2;
        this.speed = 6;
        this.color = charColors[currentChar];
        this.isMoving = false;
        this.facingX = 1;
        this.facingY = 0;
    }

    update() {
        this.isMoving = false;

        // --- Punch Orman haritasında sallanma fiziği ---
        if (currentChar === 'punch' && currentMap === 'jungle') {
            // Yalnızca yatay hareket (A/D)
            if ((keys.a || keys.ArrowLeft)  && this.x > 0)                      { this.x -= this.speed; this.isMoving = true; this.facingX = -1; }
            if ((keys.d || keys.ArrowRight) && this.x < canvas.width - this.width) { this.x += this.speed; this.isMoving = true; this.facingX =  1; }

            // Yerçekimi
            punchSwing.vy += 0.55;
            this.y += punchSwing.vy;

            // Swing animasyon fazı
            if (punchSwing.active) {
                punchSwing.phase += 1;
                // Kol uzanma: 0-8. frame'de uzanır (0→1), 9-20. frame'de toparlanır (1→0)
                if (punchSwing.phase < 9) {
                    punchSwing.armExtend = punchSwing.phase / 8;
                } else if (punchSwing.phase < 22) {
                    punchSwing.armExtend = 1 - (punchSwing.phase - 8) / 14;
                } else {
                    punchSwing.armExtend = 0;
                    punchSwing.active = false;
                    punchSwing.phase  = 0;
                }
            }

            // Dal yüksekliklerine yapış (3 dal seviyesi)
            const branchRows = [
                Math.floor(canvas.height * 0.20),
                Math.floor(canvas.height * 0.45),
                Math.floor(canvas.height * 0.70)
            ];
            let onBranch = false;
            for (const bY of branchRows) {
                // Punch dalın hemen altında asılı durur
                const hangY = bY + 5;
                
                // İniş komutu (S veya Aşağı Ok) gelmişse bu dalı yok sayalım
                const isDescending = keys.s || keys.ArrowDown;

                // Sadece düşerken dala tutunur
                if (this.y > hangY - 5 && this.y < hangY + 15 && punchSwing.vy >= 0) {
                    if (isDescending) {
                        // Aşağı basılıyorsa dala tutunma, biraz itici güç ver
                        punchSwing.vy = 2; 
                    } else {
                        this.y = hangY;
                        punchSwing.vy = 0;
                        this.isMoving = false;
                        onBranch = true;
                    }
                }
            }


            // Yerle temas cezası: Ormanda yere değmemeli
            if (this.y >= canvas.height - this.height - 10) {
                health -= 0.5; // Hızlıca can kaybeder
                if (frameCount % 30 === 0) {
                    createExplosion(this.x + this.width/2, this.y + this.height, '#ff0000');
                }
            }

            // Ekran sınırları
            if (this.y < 0)                          { this.y = 0;                          punchSwing.vy = 0; }
            if (this.y > canvas.height - this.height){ this.y = canvas.height - this.height; punchSwing.vy = 0; }
            return;
        }

        // Normal hareket (diğer karakterler)
        if ((keys.w || keys.ArrowUp)    && this.y > 0)                      { this.y -= this.speed; this.isMoving = true; this.facingX = 0; this.facingY = -1; }
        if ((keys.s || keys.ArrowDown)  && this.y < canvas.height - this.height) { this.y += this.speed; this.isMoving = true; this.facingX = 0; this.facingY =  1; }
        if ((keys.a || keys.ArrowLeft)  && this.x > 0)                      { this.x -= this.speed; this.isMoving = true; this.facingX = -1; this.facingY = 0; }
        if ((keys.d || keys.ArrowRight) && this.x < canvas.width - this.width) { this.x += this.speed; this.isMoving = true; this.facingX =  1; this.facingY = 0; }
        if ((keys.w || keys.ArrowUp) && (keys.d || keys.ArrowRight)) { this.facingX = 1; this.facingY = -1; }
    }


    draw() {
        renderCharacter(ctx, currentChar, this.x, this.y, this.width, this.height, this.isMoving, frameCount, this.facingX, this.facingY);
    }
}

// --- Character Render Logic ---
function renderCharacter(targetCtx, charId, x, y, width, height, isMoving, fCount, facingX, facingY) {
    let fMod = facingX * 4;
    // Daha hızlı ve geniş açılı koşu animasyonu
    const speed = 0.5;
    let armSwing  = isMoving ? Math.sin(fCount * speed) * 10 : 0;
    let legSwingL = isMoving ? Math.sin(fCount * speed) * 12 : 0;
    let legSwingR = isMoving ? Math.sin(fCount * speed + Math.PI) * 12 : 0;
    // eski uyumluluk için
    let fSwing = legSwingL * 0.25;

    if (charId === 'penguin') {
        targetCtx.shadowBlur = 5;
        targetCtx.shadowColor = 'rgba(0,0,0,0.5)';
        
        // Arka (Sağ) Kanat
        targetCtx.fillStyle = '#333';
        targetCtx.beginPath();
        targetCtx.roundRect(x + width - 6, y + 16 - armSwing, 8, 16, 4);
        targetCtx.fill();

        // Siyah Gövde
        targetCtx.fillStyle = '#2b2b2b';
        targetCtx.beginPath();
        targetCtx.roundRect(x + 4, y, width - 8, height - 2, 12);
        targetCtx.fill();
        
        // Beyaz Göbek
        targetCtx.fillStyle = '#fff';
        targetCtx.beginPath();
        targetCtx.ellipse(x + width/2, y + 24, width/3.5, height/2.5, 0, 0, Math.PI*2);
        targetCtx.fill();
        
        // Turuncu Ayaklar
        targetCtx.fillStyle = '#fbc02d'; 
        targetCtx.beginPath();
        targetCtx.roundRect(x + 8, y + 36 + fSwing, 10, 6, 3);
        targetCtx.roundRect(x + 22, y + 36 - fSwing, 10, 6, 3);
        targetCtx.fill();
        
        // Gözler
        targetCtx.fillStyle = '#fff';
        targetCtx.beginPath();
        targetCtx.roundRect(x + 10 + fMod, y + 4, 6, 9, 3);
        targetCtx.roundRect(x + 22 + fMod, y + 4, 6, 9, 3);
        targetCtx.fill();
        
        // Siyah göz bebekleri
        targetCtx.fillStyle = '#000';
        targetCtx.fillRect(x + 12 + fMod + (facingX>0?2:-1), y + 6, 3, 4);
        targetCtx.fillRect(x + 22 + fMod + (facingX>0?2:-1), y + 6, 3, 4);
        
        // Gaga
        targetCtx.fillStyle = '#fbc02d';
        targetCtx.beginPath();
        targetCtx.moveTo(x + width/2 - 5 + fMod, y + 13);
        targetCtx.lineTo(x + width/2 + 5 + fMod, y + 13);
        targetCtx.lineTo(x + width/2 + fMod, y + 19);
        targetCtx.fill();

        // Ön (Sol) Kanat
        targetCtx.fillStyle = '#222';
        targetCtx.beginPath();
        targetCtx.roundRect(x - 2, y + 16 + armSwing, 8, 16, 4);
        targetCtx.fill();
        
        targetCtx.shadowBlur = 0;
        return;
    }

    if (charId === 'alien') {
        targetCtx.shadowBlur = 15;
        targetCtx.shadowColor = charColors[charId];
        
        // Gövde (Daha yuvarlak ve şirin)
        targetCtx.fillStyle = charColors[charId];
        targetCtx.beginPath();
        targetCtx.arc(x + width/2, y + height/2 + 2, width/2, 0, Math.PI*2);
        targetCtx.fill();
        
        // Antenler (Daha esnek görünüm)
        targetCtx.strokeStyle = charColors[charId];
        targetCtx.lineWidth = 3;
        targetCtx.beginPath();
        targetCtx.moveTo(x + 12, y + 10);
        targetCtx.quadraticCurveTo(x + 5, y - 5, x - 2, y - 8);
        targetCtx.moveTo(x + width - 12, y + 10);
        targetCtx.quadraticCurveTo(x + width - 5, y - 5, x + width + 2, y - 8);
        targetCtx.stroke();
        
        targetCtx.fillStyle = '#ff00ff'; // Parlayan uçlar
        targetCtx.beginPath();
        targetCtx.arc(x - 2, y - 8, 5, 0, Math.PI*2);
        targetCtx.arc(x + width + 2, y - 8, 5, 0, Math.PI*2);
        targetCtx.fill();
        
        // Kocaman Şirin Gözler
        targetCtx.fillStyle = '#fff';
        targetCtx.beginPath();
        targetCtx.ellipse(x + width/2 - 10 + fMod, y + height/2 - 2, 8, 10, 0, 0, Math.PI*2);
        targetCtx.ellipse(x + width/2 + 10 + fMod, y + height/2 - 2, 8, 10, 0, 0, Math.PI*2);
        targetCtx.fill();
        
        targetCtx.fillStyle = '#000';
        targetCtx.beginPath();
        targetCtx.arc(x + width/2 - 10 + fMod + facingX*2, y + height/2 - 2, 4, 0, Math.PI*2);
        targetCtx.arc(x + width/2 + 10 + fMod + facingX*2, y + height/2 - 2, 4, 0, Math.PI*2);
        targetCtx.fill();
        
        // Göz parıltısı
        targetCtx.fillStyle = '#fff';
        targetCtx.beginPath();
        targetCtx.arc(x + width/2 - 12 + fMod + facingX*2, y + height/2 - 4, 2, 0, Math.PI*2);
        targetCtx.arc(x + width/2 + 8 + fMod + facingX*2, y + height/2 - 4, 2, 0, Math.PI*2);
        targetCtx.fill();

        // Pembe Yanaklar
        targetCtx.fillStyle = 'rgba(255, 105, 180, 0.5)';
        targetCtx.beginPath();
        targetCtx.arc(x + width/2 - 15 + fMod, y + height/2 + 8, 4, 0, Math.PI*2);
        targetCtx.arc(x + width/2 + 15 + fMod, y + height/2 + 8, 4, 0, Math.PI*2);
        targetCtx.fill();
        
        // İtici (Thruster)
        let thrusterFlicker = Math.random() * 8;
        targetCtx.fillStyle = '#00ffff';
        targetCtx.beginPath();
        targetCtx.moveTo(x + 12, y + height - 2);
        targetCtx.lineTo(x + width - 12, y + height - 2);
        targetCtx.lineTo(x + width/2, y + height + 12 + thrusterFlicker);
        targetCtx.fill();
        
        targetCtx.shadowBlur = 0;
        return;
    }

    if (charId === 'human') {
        const cx  = x + width  / 2;
        const headR = 10;
        const headCY = y + headR + 2;

        targetCtx.shadowBlur = 6;
        targetCtx.shadowColor = 'rgba(0,0,0,0.35)';

        // --- Bacaklar (koşu animasyonu) ---
        // Sol bacak
        targetCtx.save();
        targetCtx.translate(cx - 5, y + 32);
        targetCtx.rotate(legSwingL * 0.07);
        // Pantolon (üst)
        targetCtx.fillStyle = '#1a237e';
        targetCtx.fillRect(-4, 0, 8, 10);
        // Alt bacak
        targetCtx.save();
        targetCtx.translate(0, 10);
        targetCtx.rotate(-legSwingL * 0.05);
        targetCtx.fillRect(-3, 0, 7, 8);
        // Ayak
        targetCtx.fillStyle = '#5d4037';
        targetCtx.fillRect(-4, 8, 10, 4);
        targetCtx.restore();
        targetCtx.restore();

        // Sağ bacak
        targetCtx.save();
        targetCtx.translate(cx + 5, y + 32);
        targetCtx.rotate(legSwingR * 0.07);
        targetCtx.fillStyle = '#1a237e';
        targetCtx.fillRect(-4, 0, 8, 10);
        targetCtx.save();
        targetCtx.translate(0, 10);
        targetCtx.rotate(-legSwingR * 0.05);
        targetCtx.fillRect(-3, 0, 7, 8);
        targetCtx.fillStyle = '#5d4037';
        targetCtx.fillRect(-4, 8, 10, 4);
        targetCtx.restore();
        targetCtx.restore();

        // --- Gövde (mavi gömlek) ---
        targetCtx.fillStyle = '#1565C0';
        targetCtx.beginPath();
        targetCtx.roundRect(cx - 9, y + 20, 18, 14, [2, 2, 4, 4]);
        targetCtx.fill();
        // Gömlek yaka detayı
        targetCtx.fillStyle = '#0d47a1';
        targetCtx.beginPath();
        targetCtx.moveTo(cx, y + 20);
        targetCtx.lineTo(cx - 4, y + 26);
        targetCtx.lineTo(cx + 4, y + 26);
        targetCtx.fill();

        // --- Sol kol ---
        targetCtx.save();
        targetCtx.translate(cx - 9, y + 22);
        targetCtx.rotate(-armSwing * 0.07);
        targetCtx.fillStyle = '#1565C0';
        targetCtx.fillRect(-5, 0, 5, 10);
        // El
        targetCtx.fillStyle = '#ffcc99';
        targetCtx.beginPath();
        targetCtx.arc(-2, 10, 3, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();

        // --- Sağ kol ---
        targetCtx.save();
        targetCtx.translate(cx + 9, y + 22);
        targetCtx.rotate(armSwing * 0.07);
        targetCtx.fillStyle = '#1565C0';
        targetCtx.fillRect(0, 0, 5, 10);
        targetCtx.fillStyle = '#ffcc99';
        targetCtx.beginPath();
        targetCtx.arc(2, 10, 3, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();

        // --- Baş ---
        targetCtx.fillStyle = '#ffcc99';
        targetCtx.beginPath();
        targetCtx.arc(cx, headCY, headR, 0, Math.PI * 2);
        targetCtx.fill();

        // Saç
        targetCtx.fillStyle = '#4e2b0e';
        targetCtx.beginPath();
        targetCtx.arc(cx, headCY - 2, headR, Math.PI, 0);
        targetCtx.fill();

        // Gözler
        targetCtx.fillStyle = '#fff';
        targetCtx.beginPath();
        targetCtx.arc(cx - 4 + fMod * 0.5, headCY, 3, 0, Math.PI * 2);
        targetCtx.arc(cx + 4 + fMod * 0.5, headCY, 3, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#111';
        targetCtx.beginPath();
        targetCtx.arc(cx - 3.5 + fMod * 0.5 + facingX, headCY, 1.5, 0, Math.PI * 2);
        targetCtx.arc(cx + 4.5 + fMod * 0.5 + facingX, headCY, 1.5, 0, Math.PI * 2);
        targetCtx.fill();

        // Gülümseme
        targetCtx.strokeStyle = '#c47a45';
        targetCtx.lineWidth = 1.2;
        targetCtx.beginPath();
        targetCtx.arc(cx + fMod * 0.3, headCY + 3, 3, 0.2, Math.PI - 0.2);
        targetCtx.stroke();

        targetCtx.shadowBlur = 0;
        return;
    }



    if (charId === 'camel') {
        // Deve - çöl hayvanı, dört ayaklı galop animasyonu
        const cw = width, ch = height;
        targetCtx.shadowBlur = 8;
        targetCtx.shadowColor = '#b87320';

        // Arka bacak sol  (legSwingR - ters faz)
        const legW = 6, legH = 14;
        const legColor = '#9a5c18';
        targetCtx.fillStyle = legColor;
        targetCtx.save();
        targetCtx.translate(x + 10, y + ch - 14);
        targetCtx.rotate(legSwingR * 0.05);
        targetCtx.fillRect(-legW/2, 0, legW, legH);
        targetCtx.restore();

        // Arka bacak sağ
        targetCtx.save();
        targetCtx.translate(x + 20, y + ch - 14);
        targetCtx.rotate(legSwingL * 0.05);
        targetCtx.fillRect(-legW/2, 0, legW, legH);
        targetCtx.restore();

        // Ön bacak sol
        targetCtx.save();
        targetCtx.translate(x + cw - 20, y + ch - 14);
        targetCtx.rotate(legSwingL * 0.05);
        targetCtx.fillRect(-legW/2, 0, legW, legH);
        targetCtx.restore();

        // Ön bacak sağ
        targetCtx.save();
        targetCtx.translate(x + cw - 10, y + ch - 14);
        targetCtx.rotate(legSwingR * 0.05);
        targetCtx.fillRect(-legW/2, 0, legW, legH);
        targetCtx.restore();

        // Gövde
        targetCtx.fillStyle = '#c8882a';
        targetCtx.beginPath();
        targetCtx.roundRect(x + 2, y + ch/2 - 2, cw - 4, ch/2, [4, 4, 0, 0]);
        targetCtx.fill();

        // Sırt çizgisi (kambur efekti - eğri sırt)
        targetCtx.fillStyle = '#b87320';
        targetCtx.beginPath();
        targetCtx.moveTo(x + 2, y + ch/2 - 2);
        targetCtx.quadraticCurveTo(x + cw/2, y + ch/4, x + cw - 2, y + ch/2 - 2);
        targetCtx.closePath();
        targetCtx.fill();

        // Boyun (eğik)
        targetCtx.fillStyle = '#c8882a';
        targetCtx.save();
        targetCtx.translate(x + cw - 12, y + ch/2);
        targetCtx.rotate(-0.3);
        targetCtx.fillRect(-4, -18, 9, 18);
        targetCtx.restore();

        // Baş
        targetCtx.fillStyle = '#c8882a';
        targetCtx.beginPath();
        targetCtx.roundRect(x + cw - 18, y + 2, 18, 12, 4);
        targetCtx.fill();

        // Burun uzantısı
        targetCtx.fillStyle = '#b87320';
        targetCtx.beginPath();
        targetCtx.roundRect(x + cw - 8, y + 9, 10, 6, 3);
        targetCtx.fill();

        // Göz
        targetCtx.fillStyle = '#1a0a00';
        targetCtx.beginPath();
        targetCtx.arc(x + cw - 10, y + 7, 2.5, 0, Math.PI*2);
        targetCtx.fill();
        targetCtx.fillStyle = '#ffffff';
        targetCtx.beginPath();
        targetCtx.arc(x + cw - 9, y + 6, 1, 0, Math.PI*2);
        targetCtx.fill();

        // Kulak (iki küçük dikdörtgen)
        targetCtx.fillStyle = '#9a5c18';
        targetCtx.fillRect(x + cw - 18, y - 4, 4, 7);
        targetCtx.fillRect(x + cw - 12, y - 4, 4, 7);

        // Kuyruk
        targetCtx.strokeStyle = '#9a5c18';
        targetCtx.lineWidth = 3;
        targetCtx.beginPath();
        targetCtx.moveTo(x + 2, y + ch/2 + 2);
        targetCtx.quadraticCurveTo(x - 8, y + ch/2 + 4, x - 4, y + ch/2 + 16);
        targetCtx.stroke();

        targetCtx.shadowBlur = 0;
        return;
    }

    if (charId === 'wilson') {
        // Wilson - Tavuk, iki ayaklı koşu
        const cx = x + width / 2;
        targetCtx.shadowBlur = 8;
        targetCtx.shadowColor = '#e0a000';

        // Bacaklar (ince, turuncu, ritimli)
        targetCtx.strokeStyle = '#e65100';
        targetCtx.lineWidth = 3;
        // Sol bacak
        targetCtx.save();
        targetCtx.translate(cx - 5, y + height - 8);
        targetCtx.rotate(legSwingL * 0.07);
        targetCtx.beginPath();
        targetCtx.moveTo(0, 0);
        targetCtx.lineTo(0, 12);
        targetCtx.stroke();
        // Pata sol
        targetCtx.beginPath();
        targetCtx.moveTo(-5, 12);
        targetCtx.lineTo(5, 12);
        targetCtx.stroke();
        targetCtx.restore();
        // Sağ bacak
        targetCtx.save();
        targetCtx.translate(cx + 5, y + height - 8);
        targetCtx.rotate(legSwingR * 0.07);
        targetCtx.beginPath();
        targetCtx.moveTo(0, 0);
        targetCtx.lineTo(0, 12);
        targetCtx.stroke();
        targetCtx.beginPath();
        targetCtx.moveTo(-5, 12);
        targetCtx.lineTo(5, 12);
        targetCtx.stroke();
        targetCtx.restore();

        // Sol kanat (gövdeye bağlı, yukarı-aşağı çırpma)
        targetCtx.fillStyle = '#f9d44a';
        targetCtx.save();
        targetCtx.translate(cx - 10, y + height/2 + 2);
        targetCtx.rotate(0.2 + armSwing * 0.06);
        targetCtx.beginPath();
        targetCtx.moveTo(0, 0);
        targetCtx.bezierCurveTo(-10, -4, -14, 6, -6, 12);
        targetCtx.bezierCurveTo(-2, 14, 2, 10, 0, 0);
        targetCtx.fill();
        targetCtx.restore();

        // Sağ kanat
        targetCtx.fillStyle = '#f9d44a';
        targetCtx.save();
        targetCtx.translate(cx + 10, y + height/2 + 2);
        targetCtx.rotate(-0.2 - armSwing * 0.06);
        targetCtx.beginPath();
        targetCtx.moveTo(0, 0);
        targetCtx.bezierCurveTo(10, -4, 14, 6, 6, 12);
        targetCtx.bezierCurveTo(2, 14, -2, 10, 0, 0);
        targetCtx.fill();
        targetCtx.restore();

        // Gövde (yumurta şekli)
        targetCtx.fillStyle = '#fffde7';
        targetCtx.beginPath();
        targetCtx.ellipse(cx, y + height/2 + 4, 12, 16, 0, 0, Math.PI*2);
        targetCtx.fill();

        // Baş
        targetCtx.fillStyle = '#fffde7';
        targetCtx.beginPath();
        targetCtx.arc(cx, y + 13, 11, 0, Math.PI*2);
        targetCtx.fill();

        // İbik (3 küçük bircikane kırmızı çıkıntı üst)
        targetCtx.fillStyle = '#c62828';
        targetCtx.beginPath();
        targetCtx.arc(cx, y + 3, 4, Math.PI, 0);
        targetCtx.fill();
        targetCtx.beginPath();
        targetCtx.arc(cx - 4, y + 5, 3, Math.PI, 0);
        targetCtx.fill();
        targetCtx.beginPath();
        targetCtx.arc(cx + 4, y + 5, 3, Math.PI, 0);
        targetCtx.fill();

        // Sakal
        targetCtx.fillStyle = '#c62828';
        targetCtx.beginPath();
        targetCtx.arc(cx, y + 23, 3.5, 0, Math.PI);
        targetCtx.fill();

        // Gaga (yatay üçgen)
        targetCtx.fillStyle = '#fb8c00';
        targetCtx.beginPath();
        targetCtx.moveTo(cx - 5 + fMod * 0.4, y + 14);
        targetCtx.lineTo(cx + 5 + fMod * 0.4, y + 14);
        targetCtx.lineTo(cx + fMod * 0.4, y + 19);
        targetCtx.fill();

        // Gözler
        targetCtx.fillStyle = '#000';
        targetCtx.beginPath();
        targetCtx.arc(cx - 4 + fMod*0.3 + facingX, y + 11, 2.5, 0, Math.PI*2);
        targetCtx.arc(cx + 4 + fMod*0.3 + facingX, y + 11, 2.5, 0, Math.PI*2);
        targetCtx.fill();
        targetCtx.fillStyle = '#fff';
        targetCtx.beginPath();
        targetCtx.arc(cx - 3 + fMod*0.3 + facingX, y + 10, 1, 0, Math.PI*2);
        targetCtx.arc(cx + 5 + fMod*0.3 + facingX, y + 10, 1, 0, Math.PI*2);
        targetCtx.fill();

        targetCtx.shadowBlur = 0;
        return;
    }

    if (charId === 'punch') {
        // Punch - Maymun, uzun kollu koşu
        const cx = x + width / 2;
        targetCtx.shadowBlur = 8;
        targetCtx.shadowColor = '#6d3205';

        // Bacaklar
        targetCtx.fillStyle = '#7a3e10';
        targetCtx.save();
        targetCtx.translate(cx - 6, y + height - 10);
        targetCtx.rotate(legSwingL * 0.07);
        targetCtx.fillRect(-4, 0, 8, 14);
        targetCtx.restore();

        targetCtx.save();
        targetCtx.translate(cx + 6, y + height - 10);
        targetCtx.rotate(legSwingR * 0.07);
        targetCtx.fillRect(-4, 0, 8, 14);
        targetCtx.restore();

        // Gövde
        targetCtx.fillStyle = '#8B4513';
        targetCtx.beginPath();
        targetCtx.roundRect(cx - 11, y + 18, 22, 22, [6, 6, 4, 4]);
        targetCtx.fill();
        // Göbek (açık renk oval - gövdeyle bütünleşik)
        targetCtx.fillStyle = '#c68642';
        targetCtx.beginPath();
        targetCtx.ellipse(cx, y + 27, 7, 9, 0, 0, Math.PI*2);
        targetCtx.fill();

        // Sol kol (uzun, akıllıca salınan)
        targetCtx.save();
        targetCtx.translate(cx - 11, y + 20);
        // PunchSwing.armExtend can stretch the arm vertically
        let currentArmExtend = (currentChar === 'punch' && typeof punchSwing !== 'undefined') ? punchSwing.armExtend * 25 : 0;
        targetCtx.rotate(-armSwing * 0.08);
        targetCtx.fillStyle = '#8B4513';
        targetCtx.fillRect(-7, 0, 7, 16 + currentArmExtend);
        // Sol el
        targetCtx.fillStyle = '#c68642';
        targetCtx.beginPath();
        targetCtx.ellipse(-4, 16 + currentArmExtend, 4, 3, 0.3, 0, Math.PI*2);
        targetCtx.fill();
        targetCtx.restore();

        // Sağ kol
        targetCtx.save();
        targetCtx.translate(cx + 11, y + 20);
        targetCtx.rotate(armSwing * 0.08);
        targetCtx.fillStyle = '#8B4513';
        targetCtx.fillRect(0, 0, 7, 16 + currentArmExtend);
        targetCtx.fillStyle = '#c68642';
        targetCtx.beginPath();
        targetCtx.ellipse(4, 16 + currentArmExtend, 4, 3, -0.3, 0, Math.PI*2);
        targetCtx.fill();
        targetCtx.restore();

        // Baş
        targetCtx.fillStyle = '#8B4513';
        targetCtx.beginPath();
        targetCtx.arc(cx, y + 13, 13, 0, Math.PI*2);
        targetCtx.fill();

        // Yüz (açık bej oval)
        targetCtx.fillStyle = '#c68642';
        targetCtx.beginPath();
        targetCtx.ellipse(cx + fMod*0.4, y + 15, 8, 7, 0, 0, Math.PI*2);
        targetCtx.fill();

        // Kulaklar (gövdeye yapışık yarım daire)
        targetCtx.fillStyle = '#8B4513';
        targetCtx.beginPath();
        targetCtx.arc(cx - 13, y + 12, 5, 0.5, Math.PI * 1.5);
        targetCtx.fill();
        targetCtx.fillStyle = '#c68642';
        targetCtx.beginPath();
        targetCtx.arc(cx - 13, y + 12, 3, 0.5, Math.PI * 1.5);
        targetCtx.fill();
        targetCtx.fillStyle = '#8B4513';
        targetCtx.beginPath();
        targetCtx.arc(cx + 13, y + 12, 5, Math.PI * 1.5, 0.5 + Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#c68642';
        targetCtx.beginPath();
        targetCtx.arc(cx + 13, y + 12, 3, Math.PI * 1.5, 0.5 + Math.PI * 2);
        targetCtx.fill();

        // Gözler
        targetCtx.fillStyle = '#1a0a00';
        targetCtx.beginPath();
        targetCtx.arc(cx - 4 + fMod*0.4 + facingX, y + 11, 2, 0, Math.PI*2);
        targetCtx.arc(cx + 4 + fMod*0.4 + facingX, y + 11, 2, 0, Math.PI*2);
        targetCtx.fill();
        targetCtx.fillStyle = '#fff';
        targetCtx.beginPath();
        targetCtx.arc(cx - 3 + fMod*0.4 + facingX, y + 10, 0.8, 0, Math.PI*2);
        targetCtx.arc(cx + 5 + fMod*0.4 + facingX, y + 10, 0.8, 0, Math.PI*2);
        targetCtx.fill();

        // Ağız (sırıtma)
        targetCtx.strokeStyle = '#4a1a00';
        targetCtx.lineWidth = 1.5;
        targetCtx.beginPath();
        targetCtx.arc(cx + fMod*0.3, y + 17, 4, 0.1, Math.PI - 0.1);
        targetCtx.stroke();

        // Kuyruk (omurgadan çıkan eğri)
        targetCtx.strokeStyle = '#7a3e10';
        targetCtx.lineWidth = 3.5;
        targetCtx.lineCap = 'round';
        targetCtx.beginPath();
        targetCtx.moveTo(cx - 11, y + 28);
        targetCtx.quadraticCurveTo(x - 10, y + 20, x - 4, y + 10);
        targetCtx.stroke();
        targetCtx.lineCap = 'butt';

        targetCtx.shadowBlur = 0;
        return;
    }


    // Generic cute monster body (Fallback for Greeny and others)
    targetCtx.fillStyle = charColors[charId] || '#ffffff';
    targetCtx.shadowBlur = 10;
    targetCtx.shadowColor = charColors[charId] || '#ffffff';
    
    // Draw hands 
    let swing = isMoving ? Math.sin(fCount * 0.3) * 5 : 0;
    targetCtx.fillStyle = '#fff';
    targetCtx.beginPath();
    targetCtx.roundRect(x + width - 4, y + 12 - swing, 8, 8, 2);
    targetCtx.roundRect(x - 4, y + 12 + swing, 8, 8, 2);
    targetCtx.fill();

    // Body
    targetCtx.fillStyle = charColors[charId] || '#ffffff';
    targetCtx.beginPath();
    targetCtx.roundRect(x, y, width, height, 12);
    targetCtx.fill();
    
    // Eye Position
    let eyeDx = facingX * 8;
    let eyeDy = facingY * 6;
    
    // Cyclops cute eye
    targetCtx.fillStyle = '#fff';
    targetCtx.beginPath();
    targetCtx.ellipse(x + width/2 + eyeDx, y + 15 + eyeDy, 10, 12, 0, 0, Math.PI*2);
    targetCtx.fill();
    targetCtx.fillStyle = '#000';
    targetCtx.beginPath();
    targetCtx.arc(x + width/2 + eyeDx + facingX*2, y + 15 + eyeDy, 4, 0, Math.PI*2);
    targetCtx.fill();
    
    targetCtx.shadowBlur = 0;
}

class Obstacle {
    constructor(type) {
        this.type = type; 
        this.color = themes[currentMap].obstacleColor;
        this.markedForDeletion = false;
        this.subtype = Math.floor(Math.random() * 3);
        
        const diffMults = { easy: 0.8, medium: 1.0, hard: 1.3 };
        let m = diffMults[currentDifficulty];
        
        let size = Math.random() * 40 + 30;
        let speedMod = Math.min(10, (score / 250) * m); 
        
        if (type === 'front') {
            this.width = size;
            this.height = size * (Math.random() * 1.5 + 1);
            this.x = canvas.width;
            this.y = Math.random() * (canvas.height - this.height);
            this.dx = -(Math.random() * 3 + 4 + speedMod) * m;
            this.dy = 0;
        } else if (type === 'top') {
            this.width = size * 1.5;
            this.height = size;
            this.x = Math.random() * (canvas.width - 200) + 200;
            this.y = -this.height;
            this.dx = -2 * m;
            this.dy = (Math.random() * 2 + 3 + speedMod) * m;
        } else if (type === 'bottom') {
            this.width = size * 1.5;
            this.height = size;
            this.x = Math.random() * (canvas.width - 200) + 200;
            this.y = canvas.height;
            this.dx = -2 * m;
            this.dy = -(Math.random() * 2 + 3 + speedMod) * m;
        }
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;

        // Check bounds for deletion
        if (this.x + this.width < 0 || this.y > canvas.height + 100 || this.y + this.height < -100) {
            this.markedForDeletion = true;
            if (this.x + this.width < 0) score += 10; // score for dodging front obstacle
        }
    }

    draw() {
        ctx.shadowBlur = 5;
        ctx.shadowColor = this.color;

        if (currentMap === 'earth') {
            if (this.subtype === 0) {
                // Ağaç (Tree)
                ctx.fillStyle = '#5c4033';
                ctx.fillRect(this.x + this.width/4, this.y + this.height/2, this.width/2, this.height/2);
                ctx.fillStyle = '#228b22';
                ctx.fillRect(this.x, this.y, this.width, this.height/1.5);
            } else if (this.subtype === 1) {
                // Çalı (Bush)
                ctx.fillStyle = '#1e7b1e';
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/1.5, this.width/2, 0, Math.PI, true);
                ctx.fill();
            } else {
                // Şirin Çiçek
                ctx.fillStyle = '#7B3F00'; // Koyu kahverengi sap (yeşille karışmasın)
                ctx.fillRect(this.x+this.width/2-2, this.y+this.height/3, 4, this.height/1.5);
                ctx.fillStyle = '#ff66b2'; // Pembe Yapraklar
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/3, this.width/2.5, 0, Math.PI*2);
                ctx.fill();
                ctx.fillStyle = '#ffcc00'; // Sarı Tohum Merkezi
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/3, this.width/6, 0, Math.PI*2);
                ctx.fill();
            }

        } else if (currentMap === 'farm') {
            if (this.subtype === 0) {
                // Saman Balyası (Haybale)
                ctx.fillStyle = '#fdd835';
                ctx.fillRect(this.x, this.y, this.width, this.height);
                ctx.strokeStyle = '#fbc02d';
                ctx.lineWidth = 4;
                ctx.strokeRect(this.x + 5, this.y + 5, this.width - 10, this.height - 10);
                // İpler
                ctx.fillStyle = '#795548';
                ctx.fillRect(this.x + this.width/4, this.y, 4, this.height);
                ctx.fillRect(this.x + (3*this.width)/4, this.y, 4, this.height);
            } else {
                // Tahta Kasa (Crate)
                ctx.fillStyle = '#a1887f';
                ctx.fillRect(this.x, this.y, this.width, this.height);
                ctx.strokeStyle = '#5d4037';
                ctx.lineWidth = 3;
                ctx.strokeRect(this.x, this.y, this.width, this.height);
                ctx.beginPath();
                ctx.moveTo(this.x, this.y);
                ctx.lineTo(this.x + this.width, this.y + this.height);
                ctx.stroke();
            }
        } else if (currentMap === 'jungle') {
            if (this.subtype === 0) {
                // Mantar (Mushroom)
                let stemW = this.width / 3;
                ctx.fillStyle = '#eeeeee';
                ctx.fillRect(this.x + this.width/2 - stemW/2, this.y + this.height/2, stemW, this.height/2);
                
                ctx.fillStyle = '#e53935'; // Kırmızı şapka
                ctx.beginPath();
                ctx.arc(this.x + this.width/2, this.y + this.height/2, this.width/2, Math.PI, 0);
                ctx.fill();
                
                // Benekler
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(this.x + this.width/2, this.y + this.height/3, 5, 0, Math.PI*2);
                ctx.arc(this.x + this.width/4, this.y + this.height/2.2, 4, 0, Math.PI*2);
                ctx.arc(this.x + (3*this.width)/4, this.y + this.height/2.2, 4, 0, Math.PI*2);
                ctx.fill();
            } else {
                // Tropikal Bitki / Çiçek
                ctx.fillStyle = '#4caf50';
                ctx.beginPath();
                ctx.moveTo(this.x + this.width/2, this.y + this.height);
                ctx.bezierCurveTo(this.x, this.y + this.height/2, this.x + this.width, this.y + this.height/2, this.x + this.width/2, this.y);
                ctx.fill();
                ctx.fillStyle = '#ffeb3b';
                ctx.beginPath();
                ctx.arc(this.x + this.width/2, this.y + this.height/4, 6, 0, Math.PI*2);
                ctx.fill();
            }
        } else if (currentMap === 'mars') {
            if (this.subtype === 0) {
                // Krater
                ctx.fillStyle = '#802610';
                ctx.beginPath();
                ctx.ellipse(this.x+this.width/2, this.y+this.height/2, this.width/2, this.height/3, 0, 0, Math.PI*2);
                ctx.fill();
                ctx.fillStyle = '#4a1405';
                ctx.beginPath();
                ctx.ellipse(this.x+this.width/2, this.y+this.height/2, this.width/3, this.height/4, 0, 0, Math.PI*2);
                ctx.fill();
            } else if (this.subtype === 1) {
                // Sivri Kaya
                ctx.fillStyle = '#b83d1c';
                ctx.beginPath();
                ctx.moveTo(this.x, this.y + this.height);
                ctx.lineTo(this.x + this.width/2, this.y);
                ctx.lineTo(this.x + this.width, this.y + this.height);
                ctx.fill();
            } else {
                // Tuhaf Bitki
                ctx.fillStyle = '#aa4455';
                ctx.fillRect(this.x+this.width/3, this.y, this.width/3, this.height);
                ctx.fillStyle = '#44aa55';
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y, this.width/4, 0, Math.PI*2);
                ctx.fill();
            }
        } else if (currentMap === 'ice') {
            // Outline effect for white objects
            ctx.shadowBlur = 5;
            ctx.shadowColor = '#88aaff';
            
            let cx = this.x + this.width / 2;
            let cyBase = this.y + this.height - this.width/2.5;
            let cyHead = cyBase - this.width/2.5 - this.width/3.5 + 4; // Overlapping
            
            if (this.subtype === 0) {
                // Kardan Adam
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(cx, cyBase, this.width/2.5, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(cx, cyHead, this.width/3.5, 0, Math.PI*2);
                ctx.fill();
                // Kardan Adam Göz ve Düğme
                ctx.fillStyle = '#000';
                ctx.fillRect(cx - 5, cyHead - 3, 3, 3);
                ctx.fillRect(cx + 5, cyHead - 3, 3, 3);
                ctx.fillRect(cx - 2, cyBase - 5, 4, 4);
                ctx.fillRect(cx - 2, cyBase + 5, 4, 4);
                // Carrot nose
                ctx.fillStyle = '#ff8800';
                ctx.beginPath();
                ctx.moveTo(cx, cyHead + 2);
                ctx.lineTo(cx + 12, cyHead + 4);
                ctx.lineTo(cx, cyHead + 6);
                ctx.fill();
                
            } else if (this.subtype === 1) {
                // Buz Dikeni
                ctx.fillStyle = '#cceeff';
                ctx.beginPath();
                ctx.moveTo(this.x, this.y + this.height);
                ctx.lineTo(this.x + this.width/2, this.y);
                ctx.lineTo(this.x + this.width, this.y + this.height);
                ctx.fill();
                // Detay Çizgisi
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.moveTo(this.x + this.width/3, this.y + this.height);
                ctx.lineTo(this.x + this.width/2, this.y + 10);
                ctx.lineTo(this.x + this.width/1.5, this.y + this.height);
                ctx.fill();
            } else {
                // Kar topu kümesi (Şirin ve bütünleşik)
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(cx - this.width/4, cyBase, this.width/3, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(cx + this.width/4, cyBase, this.width/3, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(cx, cyBase - this.width/4, this.width/3, 0, Math.PI*2);
                ctx.fill();
                // Küçük kar tanesi detayları
                ctx.fillStyle = '#cceeff';
                ctx.fillRect(cx, cyBase, 4, 4);
                ctx.fillRect(cx - 10, cyBase - 15, 3, 3);
            }
        } else if (currentMap === 'desert') {
            if (this.subtype === 0) {
                // Kaktüs
                ctx.fillStyle = '#228b22';
                ctx.fillRect(this.x+this.width/3, this.y, this.width/3, this.height);
                // Kollar
                ctx.fillRect(this.x+5, this.y+this.height/3, this.width/3, 10);
                ctx.fillRect(this.x+5, this.y+this.height/3 - 15, 10, 15);
                ctx.fillRect(this.x+this.width/3 + 5, this.y+this.height/2, this.width/3, 10);
                ctx.fillRect(this.x+this.width-15, this.y+this.height/2 - 20, 10, 20);
            } else if (this.subtype === 1) {
                // Piramit
                ctx.fillStyle = '#ffcc66';
                ctx.beginPath();
                ctx.moveTo(this.x, this.y + this.height);
                ctx.lineTo(this.x + this.width/2, this.y);
                ctx.lineTo(this.x + this.width, this.y + this.height);
                ctx.fill();
                ctx.fillStyle = '#e6b800'; // Gölgelendirme
                ctx.beginPath();
                ctx.moveTo(this.x + this.width/2, this.y);
                ctx.lineTo(this.x + this.width, this.y + this.height);
                ctx.lineTo(this.x + this.width/2, this.y + this.height);
                ctx.fill();
            } else {
                // Kuru Ot / Çalı Kuşu
                ctx.fillStyle = '#dbebb2'; // Hafif sarı
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2, this.width/2.5, 0, Math.PI*2);
                ctx.fill();
                ctx.strokeStyle = '#a0522d';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2, this.width/3, 0, Math.PI);
                ctx.stroke();
            }
        } else if (currentMap === 'candy') {
            if (this.subtype === 0) {
                // Lolipop (Lollipop)
                ctx.fillStyle = '#fff'; // Çubuk
                ctx.fillRect(this.x+this.width/2-3, this.y+this.width/2, 6, this.height - this.width/2);
                ctx.fillStyle = '#ff69b4'; // Pembe Şeker
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.width/2, this.width/2.2, 0, Math.PI*2);
                ctx.fill();
                // Spiral sarmal
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.width/2, this.width/4, 0, Math.PI);
                ctx.stroke();
            } else if (this.subtype === 1) {
                // Cupcake
                ctx.fillStyle = '#d2b48c'; // Alt kağıt
                ctx.beginPath();
                ctx.moveTo(this.x+10, this.y+this.height);
                ctx.lineTo(this.x+this.width-10, this.y+this.height);
                ctx.lineTo(this.x+this.width-5, this.y+this.height/2);
                ctx.lineTo(this.x+5, this.y+this.height/2);
                ctx.fill();
                ctx.fillStyle = '#ffb6c1'; // Pembe krema
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2, this.width/2.2, Math.PI, 0);
                ctx.fill();
                ctx.fillStyle = '#ff0000'; // Kiraz
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2 - 15, 6, 0, Math.PI*2);
                ctx.fill();
            } else {
                // Pamuk Şeker (Cotton Candy)
                ctx.fillStyle = '#fff'; // Çubuk
                ctx.fillRect(this.x+this.width/2 - 2, this.y+this.height/2, 4, this.height/2);
                
                ctx.fillStyle = '#ffb6c1'; // Açık pembe pamuk şeker bulutu
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2.2, this.width/2.5, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(this.x+this.width/3, this.y+this.height/3, this.width/3, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(this.x+this.width/1.5, this.y+this.height/3, this.width/3, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/4, this.width/3, 0, Math.PI*2);
                ctx.fill();
            }
        } else if (currentMap === 'forest') {
            if (this.subtype === 0) {
                // Kırmızı mantar beyaz benekli
                ctx.fillStyle = '#fff'; // Mantar gövdesi
                ctx.fillRect(this.x+this.width/2-6, this.y+this.height/2, 12, this.height/2);
                ctx.fillStyle = '#e53935'; // Kırmızı şapka
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2, this.width/2, Math.PI, 0);
                ctx.fill();
                ctx.fillStyle = '#fff'; // Benekler
                ctx.beginPath();
                ctx.arc(this.x+this.width/2 - 10, this.y+this.height/2 - 10, 3, 0, Math.PI*2);
                ctx.arc(this.x+this.width/2 + 8, this.y+this.height/2 - 15, 4, 0, Math.PI*2);
                ctx.arc(this.x+this.width/2, this.y+this.height/2 - 4, 2, 0, Math.PI*2);
                ctx.fill();
            } else if (this.subtype === 1) {
                // Büyülü orman çalısı (kristalli)
                ctx.fillStyle = '#1b5e20';
                ctx.beginPath();
                ctx.arc(this.x+15, this.y+this.height-15, 15, 0, Math.PI*2);
                ctx.arc(this.x+this.width-15, this.y+this.height-12, 12, 0, Math.PI*2);
                ctx.arc(this.x+this.width/2, this.y+this.height/2, 18, 0, Math.PI*2);
                ctx.fill();
                // Kristaller (Mavi)
                ctx.fillStyle = '#00e5ff';
                ctx.fillRect(this.x+this.width/2, this.y+10, 5, 15);
                ctx.fillRect(this.x+10, this.y+15, 6, 10);
            } else {
                // Şirin kütük (Tree Stump)
                ctx.fillStyle = '#5d4037';
                ctx.fillRect(this.x+10, this.y+this.height/2, this.width-20, this.height/2);
                ctx.fillStyle = '#795548'; // İç kısım
                ctx.beginPath();
                ctx.ellipse(this.x+this.width/2, this.y+this.height/2, (this.width-20)/2, 8, 0, 0, Math.PI*2);
                ctx.fill();
                // Çizgiler (Halkalar)
                ctx.strokeStyle = '#3e2723';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2, 5, 0, Math.PI*2);
                ctx.stroke();
            }
        } else {
            // Space
            if (this.subtype === 0) {
                // Meteor (Mor / Pembemsi Tonlar)
                ctx.fillStyle = '#4a154b';
                ctx.beginPath();
                ctx.arc(this.x+this.width/2, this.y+this.height/2, this.width/2, 0, Math.PI*2);
                ctx.fill();
                ctx.fillStyle = '#2d0c2e';
                ctx.beginPath();
                ctx.arc(this.x+this.width/3, this.y+this.height/3, this.width/5, 0, Math.PI*2);
                ctx.fill();
            } else if (this.subtype === 1) {
                // Gemi Parçası
                ctx.fillStyle = '#3d1c4a';
                ctx.fillRect(this.x, this.y, this.width, this.height/2);
                ctx.fillStyle = '#8a2be2';
                ctx.fillRect(this.x+this.width/4, this.y+this.height/2, this.width/2, this.height/4);
            } else {
                // Renkli Cisim
                ctx.fillStyle = '#ff66dd';
                ctx.beginPath();
                ctx.moveTo(this.x+this.width/2, this.y);
                ctx.lineTo(this.x+this.width, this.y+this.height/2);
                ctx.lineTo(this.x+this.width/2, this.y+this.height);
                ctx.lineTo(this.x, this.y+this.height/2);
                ctx.fill();
            }
        }
        
        ctx.shadowBlur = 0;
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 5 + 2;
        this.speedX = Math.random() * 6 - 3;
        this.speedY = Math.random() * 6 - 3;
        this.color = color;
        this.life = 1.0;
        this.decay = Math.random() * 0.05 + 0.02;
    }
    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= this.decay;
    }
    draw() {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

class Star {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2;
        this.speed = Math.random() * 2 + 0.5;
    }
    update() {
        this.x -= this.speed;
        if (this.x < 0) {
            this.x = canvas.width;
            this.y = Math.random() * canvas.height;
        }
    }
    draw() {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(this.x, this.y, this.size, this.size);
    }
}

// --- Game Functions ---
function initStars() {
    stars = [];
    for(let i=0; i<100; i++) {
        stars.push(new Star());
    }
}

function spawnObstacle() {
    // Determine type
    let rand = Math.random();
    let type = 'front';
    if (rand > 0.8) type = 'top';
    else if (rand > 0.6) type = 'bottom';
    
    obstacles.push(new Obstacle(type));
}

function createExplosion(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function checkCollisions() {
    obstacles.forEach(obs => {
        if (
            player.x < obs.x + obs.width &&
            player.x + player.width > obs.x &&
            player.y < obs.y + obs.height &&
            player.y + player.height > obs.y
        ) {
            // Collision detected
            createExplosion(player.x + player.width/2, player.y + player.height/2, player.color);
            createExplosion(player.x + player.width/2, player.y + player.height/2, obs.color);
            
            health -= 20;
            obs.markedForDeletion = true;
            
            // Screen shake effect
            canvas.style.transform = `translate(${Math.random()*10-5}px, ${Math.random()*10-5}px)`;
            setTimeout(() => canvas.style.transform = 'translate(0,0)', 100);

            if (health <= 0) {
                health = 0;
                gameOver();
            }
            updateHUD();
        }
    });
}

function updateHUD() {
    scoreDisplay.innerText = `Skor: ${Math.floor(score)}`;
    highScoreDisplay.innerText = `En Yüksek: ${Math.floor(highScore)}`;
    
    // Health Bar Update
    healthBarFill.style.width = `${health}%`;
    
    // Color mapping for health bar
    if (health > 60) {
        healthBarFill.style.background = 'linear-gradient(90deg, #00ffcc, #00bcd4)';
        healthBarFill.style.boxShadow = '0 0 15px rgba(0, 255, 204, 0.5)';
    } else if (health > 30) {
        healthBarFill.style.background = 'linear-gradient(90deg, #ffd700, #ff9933)';
        healthBarFill.style.boxShadow = '0 0 15px rgba(255, 215, 0, 0.5)';
    } else {
        healthBarFill.style.background = 'linear-gradient(90deg, #ff3366, #ff0055)';
        healthBarFill.style.boxShadow = '0 0 15px rgba(255, 51, 102, 0.5)';
    }
}

function startGame() {
    showScreen('game-ui');
    gameOverOverlay.classList.add('hidden');
    gameUi.classList.add('active');
    
    resize();
    initStars();
    
    player = new Player();
    obstacles = [];
    particles = [];
    
    score = 0;
    health = 100;
    frameCount = 0;
    isPlaying = true;
    
    highScore = localStorage.getItem('galacticHighscore') || 0;
    updateHUD();
    
    if(gameLoopId) cancelAnimationFrame(gameLoopId);
    gameLoop();
}

function gameOver() {
    isPlaying = false;
    
    // Save High Score
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('galacticHighscore', highScore);
    }
    
    gameOverOverlay.classList.remove('hidden');
    finalScoreDisplay.innerText = Math.floor(score);
    finalHighScoreDisplay.innerText = Math.floor(highScore);
}

function drawBackground() {
    // Fill background
    ctx.fillStyle = themes[currentMap].bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw stars if space
    if (currentMap === 'space') {
        stars.forEach(star => {
            star.update();
            star.draw();
        });
    }
    
    // Horizon lines for earth/mars/ice/desert/candy/forest/farm/jungle
    const mapThemes = ['mars', 'earth', 'ice', 'desert', 'candy', 'forest', 'farm', 'jungle'];
    if (mapThemes.includes(currentMap)) {
        if (currentMap === 'mars') ctx.fillStyle = '#2a0a02';
        else if (currentMap === 'earth') ctx.fillStyle = '#1b5e20'; 
        else if (currentMap === 'ice') ctx.fillStyle = '#baddff'; 
        else if (currentMap === 'desert') ctx.fillStyle = '#dda15e'; 
        else if (currentMap === 'candy') ctx.fillStyle = '#ffb6c1'; 
        else if (currentMap === 'farm') ctx.fillStyle = '#388e3c'; // Farm green ground
        else if (currentMap === 'jungle') ctx.fillStyle = '#0a1a00'; // Jungle dark ground
        else ctx.fillStyle = '#1b5e20'; 
        ctx.fillRect(0, canvas.height - 100, canvas.width, 100);
        
        if (currentMap === 'mars') ctx.fillStyle = '#5a1505';
        else if (currentMap === 'earth') ctx.fillStyle = '#388e3c'; 
        else if (currentMap === 'ice') ctx.fillStyle = '#cde4ff'; 
        else if (currentMap === 'desert') ctx.fillStyle = '#e5a55d'; 
        else if (currentMap === 'candy') ctx.fillStyle = '#ff69b4'; 
        else if (currentMap === 'farm') ctx.fillStyle = '#1e88e5'; // Farm sky horizon
        else if (currentMap === 'jungle') ctx.fillStyle = '#1b3a00'; // Jungle canopy horizon
        else ctx.fillStyle = '#2e7d32'; 
        ctx.fillRect(0, 0, canvas.width, 50);

        // Çimen katmanları - Earth haritası için çok sık ve uzun
        if (currentMap === 'earth') {
            const baseY = canvas.height - 100;
            // Arka katman (koyu, büyük)
            ctx.fillStyle = '#2e7d32';
            for (let i = 0; i < canvas.width; i += 10) {
                let sway = Math.sin(frameCount * 0.03 + i * 0.08) * 8;
                let h    = Math.sin(i * 0.15) * 14 + 48;
                ctx.beginPath();
                ctx.moveTo(i,     baseY);
                ctx.lineTo(i + 5, baseY);
                ctx.lineTo(i + 2 + sway, baseY - h);
                ctx.fill();
            }
            // Orta katman
            ctx.fillStyle = '#388e3c';
            for (let i = 4; i < canvas.width; i += 8) {
                let sway = Math.sin(frameCount * 0.04 + i * 0.1 + 1) * 7;
                let h    = Math.sin(i * 0.12 + 2) * 12 + 40;
                ctx.beginPath();
                ctx.moveTo(i,     baseY);
                ctx.lineTo(i + 4, baseY);
                ctx.lineTo(i + 2 + sway, baseY - h);
                ctx.fill();
            }
            // Ön katman (açık yeşil, küçük)
            ctx.fillStyle = '#66bb6a';
        }

        // --- Çiftlik (Farm) Haritası Görselleri ---
        if (currentMap === 'farm') {
            // Gökyüzü ve Güneş
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(canvas.width - 80, 80, 40, 0, Math.PI * 2);
            ctx.fill();
            
            // Bulutlar
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            const cloudPos = [
                {x: 100, y: 100, r: 30}, {x: 130, y: 100, r: 40}, {x: 160, y: 100, r: 30},
                {x: 400, y: 150, r: 25}, {x: 430, y: 150, r: 35}, {x: 460, y: 150, r: 25}
            ];
            cloudPos.forEach(c => {
                ctx.beginPath();
                ctx.arc(c.x + (frameCount * 0.2) % (canvas.width + 200) - 100, c.y, c.r, 0, Math.PI * 2);
                ctx.fill();
            });

            // Çit (Fence)
            ctx.fillStyle = '#8B4513';
            for (let i = 0; i < canvas.width; i += 60) {
                ctx.fillRect(i, canvas.height - 130, 10, 30); // Dikey tahtalar
            }
            ctx.fillRect(0, canvas.height - 120, canvas.width, 5); // Yatay tahtalar
            ctx.fillRect(0, canvas.height - 110, canvas.width, 5);
        }

        // --- Orman (Jungle) Haritası Görselleri ---
        if (currentMap === 'jungle') {
            // Arka plandaki dev ağaçlar ve dallar
            const branchRows = [
                Math.floor(canvas.height * 0.20),
                Math.floor(canvas.height * 0.45),
                Math.floor(canvas.height * 0.70)
            ];

            // Ağaç gövdeleri
            ctx.fillStyle = '#3d1c02';
            for (let i = 50; i < canvas.width; i += 300) {
                ctx.fillRect(i, 0, 80, canvas.height);
                
                // Dallar
                ctx.fillStyle = '#5d3a1a';
                branchRows.forEach(by => {
                    ctx.fillRect(i - 100, by, 280, 12);
                    // Dal sonuna yaprak kümesi
                    ctx.fillStyle = '#1a3a00';
                    ctx.beginPath();
                    ctx.arc(i - 100, by + 6, 20, 0, Math.PI * 2);
                    ctx.arc(i + 180, by + 6, 20, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#5d3a1a'; // Renk sıfırlama
                });
            }

            // Sarmaşıklar
            ctx.strokeStyle = '#2d6a00';
            ctx.lineWidth = 3;
            for (let i = 0; i < canvas.width; i += 150) {
                ctx.beginPath();
                ctx.moveTo(i, 0);
                let waveX = Math.sin(frameCount * 0.02 + i) * 20;
                ctx.quadraticCurveTo(i + waveX, canvas.height / 2, i, canvas.height);
                ctx.stroke();
            }
        }
    }
}

function gameLoop() {
    if (!isPlaying) return;
    
    drawBackground();
    
    // Spawn Obstacles
    frameCount++;
    const diffRates = { easy: 80, medium: 60, hard: 45 };
    let baseRate = diffRates[currentDifficulty];
    let spawnRate = Math.max(15, baseRate - Math.floor(score / 250)); 
    if (frameCount % spawnRate === 0) {
        spawnObstacle();
    }
    
    // Passive score increase
    score += 0.1;
    updateHUD();
    
    // Update & Draw Player
    player.update();
    player.draw();
    
    // Update & Draw Obstacles
    obstacles.forEach(obs => {
        obs.update();
        obs.draw();
    });
    
    // Filter Obstacles
    obstacles = obstacles.filter(obs => !obs.markedForDeletion);
    
    // Check Collisions
    checkCollisions();
    
    // Update & Draw Particles
    particles.forEach(p => {
        p.update();
        p.draw();
    });
    particles = particles.filter(p => p.life > 0);
    
    gameLoopId = requestAnimationFrame(gameLoop);
}

function initUI() {
    previewCanvases.forEach(cvs => {
        const pCtx = cvs.getContext('2d');
        const cId = cvs.getAttribute('data-char');
        // Clear possible previous draws
        pCtx.clearRect(0, 0, cvs.width, cvs.height);
        
        // Background matching char card or theme
        pCtx.fillStyle = 'rgba(20,20,30,0.6)';
        pCtx.fillRect(0, 0, cvs.width, cvs.height);

        // Draw character at center
        // targetCtx, charId, x, y, width, height, isMoving, fCount, facingX, facingY
        renderCharacter(pCtx, cId, 10, 10, 40, 40, false, 0, 1, 0);
    });
}

// Init to main menu
initUI();
showScreen('main-menu');
