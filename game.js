const names = ["You", "Vera", "Lombard", "Dr. Armstrong"];

const deckInfo = [
  ["Telegram", "✉️"],
  ["Telegram", "✉️"],
  ["Footprints", "👣"],
  ["Footprints", "👣"],
  ["Island Map", "🗺️"],
  ["Island Map", "🗺️"],
  ["Pocket Watch", "⌚"],
  ["Pocket Watch", "⌚"],
  ["Secret Note", "📜"],
  ["Secret Note", "📜"],
  ["Key", "🗝️"],
  ["Key", "🗝️"],
  ["The Last Guest", "♠️"]
];

let players = [];
let turn = 0;
let discarded = 0;
let busy = false;
let finished = false;
let gameTimer = null;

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
  for (let step = 1; step <= players.length; step++) {
    const index = (from + step) % players.length;

    if (players[index].hand.length > 0) {
      return index;
    }
  }

  return -1;
}

function startGame() {
  clearTimeout(gameTimer);

  players = names.map(name => ({
    name,
    hand: []
  }));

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
  $("hint").textContent = "Wait for your turn.";

  render();
  advanceTurn();
}

function render() {
  $("pairs").textContent = discarded;
  $("remaining").textContent = totalCards();

  const opponentArea = $("opponents");
  opponentArea.innerHTML = "";

  players.forEach((player, index) => {
    if (index === 0) return;

    const div = document.createElement("div");
    div.className = "opponent" + (turn === index ? " active" : "");

    const heading = document.createElement("h3");
    heading.textContent = player.name;

    const count = document.createElement("div");
    count.className = "count";
    count.textContent = player.hand.length + " cards";

    div.append(heading, count);

    player.hand.forEach((card, cardIndex) => {
      const back = document.createElement("button");
      back.className = "back-card";
      back.type = "button";
      back.textContent = "♠";
      back.setAttribute("aria-label", "Draw a mystery card");

      if (
        turn === 0 &&
        !busy &&
        !finished &&
        index === nextWithCards(0)
      ) {
        back.classList.add("draw-card");
        back.addEventListener("click", () => {
          drawCard(index, 0, cardIndex);
        });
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

    cardElement.className =
      "playing-card" + (card.last ? " last-card" : "");

    const symbol = document.createElement("span");
    symbol.className = "symbol";
    symbol.textContent = card.symbol;

    const label = document.createElement("span");
    label.textContent = card.name;

    cardElement.append(symbol, label);
    handArea.appendChild(cardElement);
  });
}

function advanceTurn() {
  if (finished || busy) return;

  if (totalCards() <= 1) {
    endGame();
    return;
  }

  if (players[turn].hand.length === 0) {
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

  $("status").textContent =
    "YOUR TURN — Draw from " + players[target].name + ".";

  $("hint").textContent =
    "Tap one of " + players[target].name + "'s face-down cards.";

  render();
}

function drawCard(from, to, index) {
  if (busy || finished) return;

  if (!players[from] || !players[from].hand[index]) return;

  busy = true;

  const card = players[from].hand.splice(index, 1)[0];
  players[to].hand.push(card);

  const pairsMade = removePairs(players[to].hand);
  discarded += pairsMade;

  if (pairsMade > 0) {
    $("status").textContent =
      players[to].name + " found a matching pair!";
    $("hint").textContent = "A pair has been discarded.";
  } else {
    $("status").textContent =
      players[to].name + " drew a card.";
    $("hint").textContent = "No matching pair. The mystery continues...";
  }

  if (totalCards() <= 1) {
    busy = false;
    render();
    endGame();
    return;
  }

  turn = nextWithCards(to);

  busy = false;
  render();

  gameTimer = setTimeout(advanceTurn, 850);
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

  $("status").textContent =
    players[current].name + " is choosing a card...";

  $("hint").textContent =
    "The guests are taking their turns.";

  render();

  gameTimer = setTimeout(() => {
    if (finished) return;

    const hand = players[target].hand;

    if (hand.length === 0) {
      busy = false;
      turn = nextWithCards(current);
      advanceTurn();
      return;
    }

    const randomIndex = Math.floor(Math.random() * hand.length);
    drawCard(target, current, randomIndex);
  }, 1000);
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
      "You are left holding The Last Guest. " +
      "The mystery has caught you this time!";
  } else if (loser) {
    title.textContent = "MYSTERY SOLVED";
    message.textContent =
      loser.name + " was left holding The Last Guest. " +
      "You escaped the mystery and won!";
  } else {
    title.textContent = "THE MYSTERY ENDS";
    message.textContent = "The game has ended.";
  }

  $("result").classList.remove("hidden");
  $("status").textContent = "THE GAME IS OVER";
  $("hint").textContent = "Start another game to play again.";

  render();
}

$("new-game").addEventListener("click", startGame);
$("play-again").addEventListener("click", startGame);

startGame();
