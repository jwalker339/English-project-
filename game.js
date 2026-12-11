const names = ["You", "Vera", "Lombard", "Dr. Armstrong"];

const deckInfo = [
  ["Telegram", "✉"],
  ["Telegram", "✉"],
  ["Footprints", "◉"],
  ["Footprints", "◉"],
  ["Island Map", "◆"],
  ["Island Map", "◆"],
  ["Pocket Watch", "◷"],
  ["Pocket Watch", "◷"],
  ["Secret Note", "§"],
  ["Secret Note", "§"],
  ["Key", "⚿"],
  ["Key", "⚿"],
  ["The Last Guest", "♠"]
];

let players = [];
let turn = 0;
let discarded = 0;
let busy = false;
let finished = false;
let gameTimer = null;
let soundEnabled = true;
let audioContext = null;

const $ = id => document.getElementById(id);

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function makeDeck() {
  return deckInfo.map((item, id) => ({
    id,
    name: item[0],
    symbol: item[1],
    last: item[0] === "The Last Guest"
  }));
}

function removePairs(hand) {
  const counts = {};

  hand.forEach(card => {
    if (!card.last) {
      counts[card.name] = (counts[card.name] || 0) + 1;
    }
  });

  let pairsRemoved = 0;

  Object.keys(counts).forEach(name => {
    const pairCount = Math.floor(counts[name] / 2);
    let removeCount = pairCount * 2;

    for (let i = hand.length - 1; i >= 0 && removeCount > 0; i--) {
      if (hand[i].name === name) {
        hand.splice(i, 1);
        removeCount--;
      }
    }

    pairsRemoved += pairCount;
  });

  return pairsRemoved;
}

function totalCards() {
  return players.reduce((total, player) => total + player.hand.length, 0);
}

function nextWithCards(from) {
  if (!players.length) return -1;

  return nextAliveIndex(
    players.map(player => player.hand.length),
    from
  );
}

function nextAliveIndex(handLengths, from) {
  if (!handLengths.length) return -1;

  for (let step = 1; step <= handLengths.length; step++) {
    const index = (from + step) % handLengths.length;
    if (handLengths[index] > 0) return index;
  }

  return -1;
}

function playTone(frequency, duration = 0.07) {
  if (!soundEnabled) return;

  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.03, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    soundEnabled = false;
  }
}

function startGame() {
  clearTimeout(gameTimer);

  players = names.map(name => ({ name, hand: [] }));
  const deck = shuffle(makeDeck());

  deck.forEach((card, index) => {
    players[index % players.length].hand.push(card);
  });

  discarded = 0;
  players.forEach(player => {
    discarded += removePairs(player.hand);
  });

  turn = 0;
  busy = false;
  finished = false;

  $("result").classList.add("hidden");
  $("status").textContent = "The mystery begins...";
  $("hint").textContent = "Choose a card when it is your turn.";
  playTone(392, 0.1);

  render();
  advanceTurn();
}

function render() {
  $("pairs").textContent = discarded;
  $("remaining").textContent = totalCards();

  const opponentArea = $("opponents");
  opponentArea.innerHTML = "";

  const playerDrawTarget = nextWithCards(0);

  players.forEach((player, index) => {
    if (index === 0) return;

    const div = document.createElement("article");
    div.className = "opponent";
    if (turn === index && !finished) div.classList.add("active");
    if (player.hand.length === 0) div.classList.add("out");

    const heading = document.createElement("h3");
    heading.textContent = player.name;

    const count = document.createElement("div");
    count.className = "count";
    count.textContent = player.hand.length === 0
      ? "No cards"
      : player.hand.length === 1
        ? "1 card"
        : `${player.hand.length} cards`;

    div.append(heading, count);

    player.hand.forEach((card, cardIndex) => {
      const back = document.createElement("button");
      back.className = "back-card";
      back.type = "button";
      back.textContent = "♠";
      back.setAttribute("aria-label", `Draw a face-down card from ${player.name}`);

      if (
        turn === 0 &&
        playerDrawTarget === index &&
        !busy &&
        !finished
      ) {
        back.classList.add("draw-card");
        back.addEventListener("click", () => drawCard(index, 0, cardIndex));
      } else {
        back.disabled = true;
      }

      div.appendChild(back);
    });

    opponentArea.appendChild(div);
  });

  const handArea = $("hand");
  handArea.innerHTML = "";

  players[0].hand.forEach(card => {
    const cardElement = document.createElement("div");
    cardElement.className = "playing-card" + (card.last ? " last-card" : "");
    cardElement.setAttribute(
      "aria-label",
      card.last ? "The Last Guest" : card.name
    );

    const symbol = document.createElement("span");
    symbol.className = "symbol";
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = card.symbol;

    const label = document.createElement("span");
    label.textContent = card.name;

    cardElement.append(symbol, label);
    handArea.appendChild(cardElement);
  });
}

function advanceTurn() {
  if (finished) return;
  busy = false;

  if (totalCards() <= 1) {
    endGame();
    return;
  }

  if (!players[turn] || players[turn].hand.length === 0) {
    turn = nextWithCards(turn);
  }

  if (turn === -1) {
    endGame();
    return;
  }

  render();

  if (turn === 0) {
    playerTurn();
  } else {
    computerTurn();
  }
}

function playerTurn() {
  const target = nextWithCards(0);

  if (target === -1) {
    endGame();
    return;
  }

  busy = false;
  $("status").textContent =
    "YOUR TURN — Draw from " + players[target].name + ".";
  $("hint").textContent =
    "Tap one of " + players[target].name + "'s face-down cards.";
  playTone(523, 0.07);
  render();
}

function drawCard(from, to, index) {
  if (busy || finished) return;
  if (!players[from] || !players[from].hand[index]) return;
  if (turn !== to) return;

  busy = true;
  clearTimeout(gameTimer);

  const card = players[from].hand.splice(index, 1)[0];
  players[to].hand.push(card);

  const pairsMade = removePairs(players[to].hand);
  discarded += pairsMade;
  playTone(pairsMade > 0 ? 659 : 330, 0.08);

  if (pairsMade > 0) {
    $("status").textContent =
      players[to].name + (pairsMade === 1
        ? " discarded a matching pair!"
        : ` discarded ${pairsMade} matching pairs!`);
    $("hint").textContent = "A clue pair has vanished from the case.";
  } else {
    $("status").textContent =
      players[to].name + " drew a mystery card.";
    $("hint").textContent = "No matching pair. The mystery continues...";
  }

  if (totalCards() <= 1) {
    render();
    endGame();
    return;
  }

  turn = nextWithCards(to);
  render();

  gameTimer = setTimeout(advanceTurn, 450);
}

function computerTurn() {
  if (busy || finished) return;

  const current = turn;
  const target = nextWithCards(current);

  if (target === -1) {
    endGame();
    return;
  }

  busy = true;
  clearTimeout(gameTimer);

  $("status").textContent =
    players[current].name + " is choosing a card...";
  $("hint").textContent = "The guests are taking their turns.";
  render();

  gameTimer = setTimeout(() => {
    if (finished) return;

    const hand = players[target].hand;
    if (!hand || hand.length === 0) {
      turn = nextWithCards(current);
      advanceTurn();
      return;
    }

    const randomIndex = Math.floor(Math.random() * hand.length);
    busy = false;
    drawCard(target, current, randomIndex);
  }, 450);
}

function endGame() {
  clearTimeout(gameTimer);
  finished = true;
  busy = false;

  const loser = players.find(player =>
    player.hand.some(card => card.last)
  );

  const title = $("result-title");
  const message = $("result-text");

  if (loser && loser.name === "You") {
    title.textContent = "THE LAST GUEST";
    message.textContent =
      "You are left holding The Last Guest. The mystery has caught you this time.";
  } else if (loser) {
    title.textContent = "MYSTERY SOLVED";
    message.textContent =
      loser.name + " was left holding The Last Guest. You escaped the mystery and won!";
  } else {
    title.textContent = "THE MYSTERY ENDS";
    message.textContent = "The cards have settled, but the truth remains unseen.";
  }

  playTone(loser && loser.name === "You" ? 196 : 784, 0.22);
  $("result").classList.remove("hidden");
  $("status").textContent = "THE GAME IS OVER";
  $("hint").textContent = "Start another game to play again.";
  render();
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  const button = $("sound-toggle");
  button.setAttribute("aria-pressed", String(soundEnabled));
  button.setAttribute("aria-label", soundEnabled ? "Turn sound off" : "Turn sound on");
  button.innerHTML = soundEnabled ? '<span aria-hidden="true">♪</span>' : '<span aria-hidden="true">×</span>';
  if (soundEnabled) playTone(523, 0.07);
}

function openRules() {
  const dialog = $("rules-dialog");
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function closeRules() {
  const dialog = $("rules-dialog");
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

function bindEvents() {
  $("new-game").addEventListener("click", startGame);
  $("play-again").addEventListener("click", startGame);
  $("how-to-play").addEventListener("click", openRules);
  $("close-rules").addEventListener("click", closeRules);
  $("start-from-rules").addEventListener("click", closeRules);
  $("sound-toggle").addEventListener("click", toggleSound);

  $("rules-dialog").addEventListener("click", event => {
    if (event.target === $("rules-dialog")) closeRules();
  });
}

if (typeof document !== "undefined") {
  bindEvents();
  startGame();
}

if (typeof module !== "undefined") {
  module.exports = {
    makeDeck,
    removePairs,
    shuffle,
    nextWithCards,
    nextAliveIndex,
    deckInfo
  };
}
