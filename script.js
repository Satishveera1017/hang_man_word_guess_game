// Game Data Categories (Default)
const defaultCategories = {
    Animals: ['cat', 'dog', 'lion', 'tiger', 'elephant', 'giraffe', 'kangaroo', 'dolphin', 'penguin', 'cheetah', 'leopard', 'squirrel'],
    Fruits: ['apple', 'banana', 'mango', 'orange', 'strawberry', 'pineapple', 'blueberry', 'watermelon', 'grape', 'avocado', 'peach'],
    Games: ['cricket', 'chess', 'football', 'basketball', 'tennis', 'badminton', 'volleyball', 'baseball', 'hockey', 'rugby'],
    Countries: ['india', 'canada', 'brazil', 'france', 'japan', 'australia', 'germany', 'egypt', 'italy', 'mexico', 'spain', 'sweden'],
    Tech: ['javascript', 'python', 'react', 'computer', 'software', 'internet', 'database', 'algorithm', 'keyboard', 'processor']
};

// State Variables & Config
let categories = {};
const achievementsList = [
    { id: "first_win", title: "First Step", desc: "Win your first game.", icon: "🌱" },
    { id: "streak_5", title: "Unstoppable", desc: "Reach a win streak of 5.", icon: "🔥" },
    { id: "flawless", title: "Sharpshooter", desc: "Guess a word with no mistakes.", icon: "🎯" },
    { id: "timer_clutch", title: "Time Bender", desc: "Win with < 5 seconds left.", icon: "⏳" },
    { id: "rich", title: "Millionaire", desc: "Accumulate 200 or more coins.", icon: "💎" }
];

let currentCategory = "Random", currentDifficulty = "Medium";
let maxChances = 6, chances = 6, randomWord = "", guessedLetters = [];
let gameOver = false, autoWinTimeout = null;
let isMuted = localStorage.getItem("isMuted") === "true";
let activeTheme = localStorage.getItem("gameTheme") || "cyberpunk";
let ttsEnabled = localStorage.getItem("ttsEnabled") === "true";
let isCustomPassPlay = false, incorrectGuessesCount = 0;
let username = "Player", timerLimit = 30;

// Timer & Audio Synth Variables
let timerEnabled = false, timeRemaining = 30, timerInterval = null;
let audioCtx = null, synthInterval = null, isMusicPlaying = false, synthTempo = 500, melodyIndex = 0;
const synthMelody = [110.00, 130.81, 146.83, 164.81];

// Stats initialization
let stats = JSON.parse(localStorage.getItem("gameStats")) || {
    score: 0, played: 0, won: 0, lost: 0, currentStreak: 0, maxStreak: 0, coins: 50, unlockedAchievements: []
};

// Audios
const clickSound = new Audio("assets/click.mp3");
const winSound = new Audio("assets/win.mp3");
const loseSound = new Audio("assets/lose.mp3");

// Audio & Speech Helpers
const playSound = audio => !isMuted && (audio.currentTime = 0, audio.play().catch(() => {}));
const speakText = text => ttsEnabled && 'speechSynthesis' in window && (speechSynthesis.cancel(), speechSynthesis.speak(new SpeechSynthesisUtterance(text)));

// Synth Loop functions
function initSynthMusic() {
    if (audioCtx || isMuted) return;
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        startSynthLoop();
    } catch(e) {}
}

const startSynthLoop = () => { if (!isMuted && !gameOver) { isMusicPlaying = true; clearTimeout(synthInterval); runBeat(); } };

function runBeat() {
    if (!isMusicPlaying || isMuted || gameOver) return;
    playSynthNote(synthMelody[melodyIndex % synthMelody.length]);
    melodyIndex++;
    synthTempo = 200 + ((chances / maxChances) * 300);
    synthInterval = setTimeout(runBeat, synthTempo);
}

function playSynthNote(freq) {
    if (!audioCtx || audioCtx.state === 'suspended' && (audioCtx.resume(), audioCtx.state === 'suspended')) return;
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), filter = audioCtx.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(250, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.45);
    osc.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.5);
}

const stopSynthMusic = () => { isMusicPlaying = false; clearTimeout(synthInterval); };

// Core Gameplay Methods
function initGame() {
    applyTheme(activeTheme);
    document.getElementById("themeSelect").value = activeTheme;
    loadCategories();
    username = localStorage.getItem("username") || "Player";
    const avatar = localStorage.getItem("userAvatar") || "🦊";
    const logoEl = document.querySelector(".logo");
    if (logoEl) logoEl.innerHTML = `🎮 WORD GUESS <span class="username-badge">| ${avatar} ${username}</span>`;
    updateMuteButtonUI();
    document.getElementById("ttsToggle").checked = ttsEnabled;
    setupConfigUI();
    updateStatsUI();
    startNewGame();
}

function loadCategories() {
    const customWords = JSON.parse(localStorage.getItem("customWords")) || {};
    categories = JSON.parse(JSON.stringify(defaultCategories));
    for (let cat in customWords) {
        categories[cat] = categories[cat] ? [...categories[cat], ...customWords[cat]] : customWords[cat];
    }
}

function setupConfigUI() {
    const sel = document.getElementById("categorySelect");
    sel.innerHTML = '<option value="Random">Random Category</option>';
    for (let key in categories) {
        const opt = document.createElement("option");
        opt.value = opt.innerText = key;
        sel.appendChild(opt);
    }
    sel.value = currentCategory;
    document.querySelectorAll(".diff-btn").forEach(btn => btn.classList.toggle("active", btn.getAttribute("data-diff") === currentDifficulty));
    document.getElementById("timerToggle").checked = timerEnabled;
}

function setDifficulty(level) {
    playSound(clickSound);
    currentDifficulty = level;
    setupConfigUI();
    startNewGame();
}

function startNewGame() {
    clearInterval(timerInterval);
    clearTimeout(autoWinTimeout);
    stopSynthMusic();

    const nextBtn = document.getElementById("nextWordBtn");
    if (nextBtn) nextBtn.style.display = "none";

    maxChances = currentDifficulty === "Easy" ? 8 : currentDifficulty === "Hard" ? 4 : 6;
    chances = maxChances;
    gameOver = isCustomPassPlay = false;
    guessedLetters = [];
    incorrectGuessesCount = 0;

    let categoryName = currentCategory;
    if (localStorage.getItem("forceTimer") === "true") {
        timerEnabled = true;
        localStorage.removeItem("forceTimer");
    }

    const forcePassPlay = localStorage.getItem("forcePassPlay");
    if (forcePassPlay) {
        isCustomPassPlay = true;
        randomWord = forcePassPlay;
        categoryName = "Custom Challenge";
        localStorage.removeItem("forcePassPlay");
    } else {
        if (categoryName === "Random") {
            const keys = Object.keys(categories);
            categoryName = keys[Math.floor(Math.random() * keys.length)];
        }
        const wordList = categories[categoryName];
        randomWord = wordList[Math.floor(Math.random() * wordList.length)].toLowerCase();
    }

    document.getElementById("hint").innerText = isCustomPassPlay ? "Category: Custom Pass & Play 👥" : `Category: ${categoryName}`;
    document.getElementById("timerToggle").checked = timerEnabled;
    speakText(`New game started. Category is ${categoryName}`);

    document.getElementById("message").innerText = "";
    document.getElementById("message").className = "";
    
    const figure = document.getElementById("hangmanFigure");
    if (figure) figure.classList.remove("fall-down");

    buildVirtualKeyboard();
    updateDisplay();
    updateHangman();

    document.getElementById("solveInput").value = "";
    document.getElementById("solveInput").disabled = document.getElementById("solveBtn").disabled = false;

    const timerContainer = document.getElementById("timerContainer");
    if (timerEnabled) {
        timerContainer.style.display = "block";
        timerLimit = parseInt(localStorage.getItem("configTimerDuration")) || 30;
        timeRemaining = timerLimit;
        updateTimerUI();
        startTimer();
    } else {
        timerContainer.style.display = "none";
    }

    if (audioCtx && !isMuted) startSynthLoop();
}

// Timer Functions
function startTimer() {
    timerInterval = setInterval(() => {
        timeRemaining--;
        updateTimerUI();
        if (timeRemaining <= 0) { clearInterval(timerInterval); handleLose("Time's Up!"); }
    }, 1000);
}

function updateTimerUI() {
    const bar = document.getElementById("timerBar"), txt = document.getElementById("timerText");
    bar.style.width = `${(timeRemaining / timerLimit) * 100}%`;
    txt.innerText = `${timeRemaining}s`;
    bar.style.backgroundColor = timeRemaining <= 10 ? "#ff3838" : timeRemaining <= 20 ? "#ffb300" : "#00ffcc";
}

// Rendering Methods
function buildVirtualKeyboard() {
    const kb = document.getElementById("keyboard");
    kb.innerHTML = "";
    "abcdefghijklmnopqrstuvwxyz".split("").forEach(l => {
        const btn = document.createElement("button");
        btn.innerText = l.toUpperCase();
        btn.classList.add("key-btn");
        btn.id = `key-${l}`;
        btn.onclick = () => handleLetterGuess(l);
        kb.appendChild(btn);
    });
}

function updateDisplay() {
    let display = "";
    const counts = {};
    guessedLetters.forEach(c => counts[c] = (counts[c] || 0) + 1);
    const rev = {};
    for (let char of randomWord) {
        if (counts[char] && (!rev[char] || rev[char] < counts[char])) {
            display += `<span class="letter-slot visible-letter">${char.toUpperCase()}</span>`;
            rev[char] = (rev[char] || 0) + 1;
        } else {
            display += `<span class="letter-slot">_</span>`;
        }
    }
    document.getElementById("word").innerHTML = display;
    document.getElementById("chancesBox").innerText = "❤️ " + chances;
}

function updateHangman() {
    const parts = ["head", "body", "leftArm", "rightArm", "leftLeg", "rightLeg"];
    parts.forEach(p => document.getElementById(p).classList.remove("show"));
    const wrong = maxChances - chances;
    if (wrong <= 0) return;
    const show = chances === 0 ? 6 : Math.min(5, Math.floor((wrong / maxChances) * 6));
    for (let i = 0; i < show; i++) document.getElementById(parts[i]).classList.add("show");
}

// Letter Guesses logic
function handleLetterGuess(letter) {
    if (gameOver) return;

    const count = randomWord.split(letter).length - 1;
    const guessed = guessedLetters.filter(l => l === letter).length;
    const keyBtn = document.getElementById(`key-${letter}`);

    if (count > 0) {
        if (guessed < count) {
            initSynthMusic();
            guessedLetters.push(letter);
            playSound(clickSound);
            if (keyBtn) {
                keyBtn.classList.add("correct");
                keyBtn.classList.remove("pop-active");
                void keyBtn.offsetWidth;
                keyBtn.classList.add("pop-active");
            }
            updateDisplay();
            checkWinCondition();
        } else {
            playSound(clickSound);
            if (keyBtn) {
                keyBtn.classList.remove("pop-active");
                void keyBtn.offsetWidth;
                keyBtn.classList.add("pop-active");
            }
        }
    } else {
        if (guessed === 0) {
            initSynthMusic();
            guessedLetters.push(letter);
            playSound(clickSound);
            if (keyBtn) keyBtn.classList.add("wrong");
            chances--;
            incorrectGuessesCount++;
            
            const card = document.querySelector(".container");
            if (card) {
                card.classList.remove("shake");
                void card.offsetWidth;
                card.classList.add("shake");
                setTimeout(() => card.classList.remove("shake"), 400);
            }
            updateDisplay();
            updateHangman();

            if (audioCtx && !isMuted && isMusicPlaying) { clearTimeout(synthInterval); runBeat(); }
            if (chances <= 0) handleLose();
        } else {
            playSound(clickSound);
            const card = document.querySelector(".container");
            if (card) {
                card.classList.remove("shake");
                void card.offsetWidth;
                card.classList.add("shake");
                setTimeout(() => card.classList.remove("shake"), 400);
            }
        }
    }
}

const checkWinCondition = () => {
    if ([...document.querySelectorAll("#word .letter-slot")].every(s => s.innerText !== "_")) handleWin();
};

// Win & Lose States
function handleWin() {
    gameOver = true;
    clearInterval(timerInterval);
    stopSynthMusic();
    playSound(winSound);
    disableKeyboard();
    document.getElementById("solveInput").disabled = document.getElementById("solveBtn").disabled = true;

    document.getElementById("message").innerText = "🎉 Congratulations! You Won!";
    document.getElementById("message").className = "win";
    speakText("Congratulations! You won!");

    const nextBtn = document.getElementById("nextWordBtn");
    if (nextBtn) nextBtn.style.display = "inline-block";

    confetti({ particleCount: 200, spread: 180, origin: { y: 0.6 } });

    let reward = currentDifficulty === "Medium" ? 20 : currentDifficulty === "Hard" ? 30 : 10;
    if (timerEnabled) reward += 10;
    if (stats.currentStreak >= 3) reward += 5;

    stats.coins += reward;
    stats.score += (currentDifficulty === "Hard" ? 20 : currentDifficulty === "Medium" ? 10 : 5) + (timerEnabled ? 5 : 0);
    stats.played++;
    stats.won++;
    stats.currentStreak++;
    if (stats.currentStreak > stats.maxStreak) stats.maxStreak = stats.currentStreak;

    checkAchievements();
    saveStats();
    updateStatsUI();
}

function triggerNextWord() {
    playSound(clickSound);
    clearTimeout(autoWinTimeout);
    startNewGame();
}

function handleLose(customMsg) {
    gameOver = true;
    clearInterval(timerInterval);
    stopSynthMusic();
    playSound(loseSound);
    disableKeyboard();
    document.getElementById("solveInput").disabled = document.getElementById("solveBtn").disabled = true;

    let reveal = "";
    for (let char of randomWord) reveal += `<span class="letter-slot revealed-wrong">${char.toUpperCase()}</span>`;
    document.getElementById("word").innerHTML = reveal;

    const msg = customMsg || `Game Over! Word was: ${randomWord.toUpperCase()}`;
    document.getElementById("message").innerText = `😢 ${msg}`;
    document.getElementById("message").className = "lose";
    speakText(`Game Over. The word was ${randomWord}`);

    const parts = ["head", "body", "leftArm", "rightArm", "leftLeg", "rightLeg"];
    parts.forEach(p => document.getElementById(p).classList.add("show"));

    const figure = document.getElementById("hangmanFigure");
    if (figure) figure.classList.add("fall-down");

    stats.played++;
    stats.lost++;
    stats.currentStreak = 0;
    saveStats();
    updateStatsUI();
}

const disableKeyboard = () => document.querySelectorAll(".key-btn").forEach(btn => btn.disabled = true);

// Shop Actions
function buyPowerup(type) {
    playSound(clickSound);
    if (gameOver) return alert("Game is already over! Start a new game first.");
    initSynthMusic();

    if (type === "revealLetter") {
        if (stats.coins < 25) return alert("Not enough coins! You need 25 coins.");
        const unrev = [];
        const counts = {};
        guessedLetters.forEach(c => counts[c] = (counts[c] || 0) + 1);
        const rev = {};
        for (let char of randomWord) {
            if (counts[char] && (!rev[char] || rev[char] < counts[char])) {
                rev[char] = (rev[char] || 0) + 1;
            } else {
                unrev.push(char);
            }
        }
        if (unrev.length === 0) return;

        stats.coins -= 25;
        saveStats();
        updateStatsUI();
        const char = unrev[Math.floor(Math.random() * unrev.length)];
        handleLetterGuess(char);
        speakText(`Powerup bought. Revealed letter ${char.toUpperCase()}`);
    } 
    else if (type === "zapKeys") {
        if (stats.coins < 15) return alert("Not enough coins! You need 15 coins.");
        const wrong = [];
        "abcdefghijklmnopqrstuvwxyz".split("").forEach(l => {
            if (!randomWord.includes(l) && !guessedLetters.includes(l)) wrong.push(l);
        });
        if (wrong.length < 3) return alert("Not enough wrong letters left to eliminate!");

        stats.coins -= 15;
        saveStats();
        updateStatsUI();
        for (let i = 0; i < 3; i++) {
            const char = wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0];
            guessedLetters.push(char);ggit
            const btn = document.getElementById(`key-${char}`);
            if (btn) { btn.disabled = true; btn.classList.add("wrong"); }
        }
        speakText("Powerup bought. Eliminated three wrong keys.");
    } 
    else if (type === "extraLife") {
        if (stats.coins < 50) return alert("Not enough coins! You need 50 coins.");
        if (chances === maxChances) return alert("You already have maximum lives!");

        stats.coins -= 50;
        chances++;
        saveStats();
        updateStatsUI();
        updateDisplay();
        updateHangman();
        if (audioCtx && !isMuted && isMusicPlaying) { clearTimeout(synthInterval); runBeat(); }
        speakText("Powerup bought. Restored one life.");
    }
}

// Achievements
function checkAchievements() {
    if (!stats.unlockedAchievements) stats.unlockedAchievements = [];
    achievementsList.forEach(ach => {
        if (stats.unlockedAchievements.includes(ach.id)) return;
        let ok = false;
        if (ach.id === "first_win" && stats.won >= 1) ok = true;
        if (ach.id === "streak_5" && stats.currentStreak >= 5) ok = true;
        if (ach.id === "flawless" && incorrectGuessesCount === 0 && !isCustomPassPlay) ok = true;
        if (ach.id === "timer_clutch" && timerEnabled && timeRemaining <= 5) ok = true;
        if (ach.id === "rich" && stats.coins >= 200) ok = true;
        if (ok) { stats.unlockedAchievements.push(ach.id); showToast(ach.title); }
    });
}

function showToast(title) {
    const toast = document.getElementById("toastNotification");
    document.getElementById("toastDesc").innerText = title;
    speakText(`Achievement unlocked. ${title}!`);
    toast.style.display = "flex";
    toast.classList.add("slide-in");
    setTimeout(() => {
        toast.classList.remove("slide-in");
        toast.classList.add("slide-out");
        setTimeout(() => {
            toast.style.display = "none";
            toast.classList.remove("slide-out");
        }, 500);
    }, 4000);
}



function startPassAndPlay() {
    const input = document.getElementById("passPlayInput"), word = input.value.trim().toLowerCase();
    if (!word || !/^[a-z]+$/.test(word)) return alert("Please enter a valid secret word (letters only, no spaces).");
    
    clearInterval(timerInterval);
    stopSynthMusic();
    chances = maxChances = 6;
    gameOver = false;
    guessedLetters = [];
    incorrectGuessesCount = 0;
    isCustomPassPlay = true;
    randomWord = word;

    document.getElementById("hint").innerText = "Category: Pass & Play Challenge 👥";
    document.getElementById("message").innerText = "";
    document.getElementById("message").className = "";

    buildVirtualKeyboard();
    updateDisplay();
    updateHangman();
    document.getElementById("timerContainer").style.display = "none";
    input.value = "";
    toggleCustomWordModal(false);
    speakText("Secret word challenge loaded. Hand the keyboard to your friend!");
}

function submitSolve() {
    if (gameOver) return;
    const val = document.getElementById("solveInput").value.trim().toLowerCase();
    if (!val) return;
    initSynthMusic();
    playSound(clickSound);

    if (val === randomWord) {
        guessedLetters = randomWord.split("");
        updateDisplay();
        handleWin();
    } else {
        chances = Math.max(0, chances - 2);
        incorrectGuessesCount += 2;
        updateDisplay();
        updateHangman();
        document.getElementById("solveInput").value = "";
        const card = document.querySelector(".container");
        if (card) {
            card.classList.add("shake");
            setTimeout(() => card.classList.remove("shake"), 400);
        }
        if (chances <= 0) {
            handleLose(`Wrong Solution Guess! Word was: ${randomWord.toUpperCase()}`);
        } else {
            document.getElementById("message").innerText = "❌ Incorrect solution! Lost 2 lives.";
            document.getElementById("message").className = "error-flash";
            setTimeout(() => {
                if (!gameOver && document.getElementById("message").className === "error-flash") {
                    document.getElementById("message").innerText = "";
                    document.getElementById("message").className = "";
                }
            }, 3000);
        }
    }
}

// Stats & Persistence
const saveStats = () => {
    localStorage.setItem("gameStats", JSON.stringify(stats));
    localStorage.setItem("gameStats_" + username, JSON.stringify(stats));
};

function updateStatsUI() {
    document.getElementById("coinCount").innerText = stats.coins;
    document.getElementById("shopCoinBalance").innerText = stats.coins;
    document.getElementById("scoreDisplay").innerText = stats.score;
    document.getElementById("statScore").innerText = stats.score;
    document.getElementById("statPlayed").innerText = stats.played;
    document.getElementById("statWon").innerText = stats.won;
    const rate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
    document.getElementById("statWinRate").innerText = `${rate}%`;
    document.getElementById("statStreak").innerText = stats.currentStreak;
    document.getElementById("statMaxStreak").innerText = stats.maxStreak;
    renderAchievementsList();
}

function renderAchievementsList() {
    const grid = document.getElementById("achievementsGrid");
    if (!grid) return;
    grid.innerHTML = "";
    if (!stats.unlockedAchievements) stats.unlockedAchievements = [];
    achievementsList.forEach(ach => {
        const unlocked = stats.unlockedAchievements.includes(ach.id);
        const card = document.createElement("div");
        card.className = `achievement-card ${unlocked ? 'unlocked' : 'locked'}`;
        card.innerHTML = `
            <div class="ach-icon">${ach.icon}</div>
            <div class="ach-details">
                <h5>${ach.title}</h5>
                <p>${ach.desc}</p>
            </div>
            <div class="ach-status">${unlocked ? '✅' : '🔒'}</div>
        `;
        grid.appendChild(card);
    });
}

function resetStats() {
    if (confirm("Are you sure you want to reset all your stats, achievements, and coins?")) {
        playSound(clickSound);
        stats = { score: 0, played: 0, won: 0, lost: 0, currentStreak: 0, maxStreak: 0, coins: 50, unlockedAchievements: [] };
        saveStats();
        updateStatsUI();
    }
}

// Navigation & Modals Toggles
const goToDashboard = () => { playSound(clickSound); stopSynthMusic(); setTimeout(() => window.location.href = "dashboard.html", 200); };
const toggleStatsModal = show => { playSound(clickSound); document.getElementById("statsModal").style.display = show ? "flex" : "none"; };
const toggleShopModal = show => { playSound(clickSound); document.getElementById("shopModal").style.display = show ? "flex" : "none"; if (show) document.getElementById("shopCoinBalance").innerText = stats.coins; };
const toggleCustomWordModal = show => { playSound(clickSound); document.getElementById("customWordModal").style.display = show ? "flex" : "none"; };
const applyTheme = name => { document.body.className = `theme-${name}`; localStorage.setItem("gameTheme", name); activeTheme = name; };
const changeTheme = e => { playSound(clickSound); applyTheme(e.target.value); };

function toggleMute() {
    isMuted = !isMuted;
    localStorage.setItem("isMuted", isMuted);
    updateMuteButtonUI();
    playSound(clickSound);
    if (isMuted) stopSynthMusic();
    else if (audioCtx) startSynthLoop();
}

function updateMuteButtonUI() {
    const btn = document.getElementById("muteBtn");
    btn.innerHTML = isMuted ? "🔇 Muted" : "🔊 Sound On";
    btn.classList.toggle("muted", isMuted);
}

const onTtsToggleChange = e => { playSound(clickSound); ttsEnabled = e.target.checked; localStorage.setItem("ttsEnabled", ttsEnabled); };
const logout = () => { playSound(clickSound); stopSynthMusic(); window.location.href = "login.html"; };
const onCategoryChange = e => { playSound(clickSound); currentCategory = e.target.value; startNewGame(); };
const onTimerToggleChange = e => { playSound(clickSound); timerEnabled = e.target.checked; startNewGame(); };

// Listeners
window.addEventListener("keypress", e => {
    if (!gameOver && document.activeElement.tagName !== "INPUT") {
        const char = e.key.toLowerCase();
        if (char >= 'a' && char <= 'z') handleLetterGuess(char);
    }
});

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("solveInput").addEventListener("keypress", e => e.key === "Enter" && submitSolve());
});

window.onload = function () {
    initGame();
    const container = document.querySelector(".container");
    if (container) {
        container.addEventListener("mousemove", e => {
            const rect = container.getBoundingClientRect();
            container.style.setProperty("--x", (e.clientX - rect.left) + "px");
            container.style.setProperty("--y", (e.clientY - rect.top) + "px");
        });
    }
};