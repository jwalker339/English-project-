const assert = require("node:assert/strict");
const {
  makeDeck,
  removePairs,
  shuffle,
  nextAliveIndex,
  deckInfo
} = require("./game.js");

assert.equal(makeDeck().length, 13, "The deck has 13 cards");
assert.equal(deckInfo.filter(card => card[0] !== "The Last Guest").length, 12,
  "The clue deck has 12 cards");

const grouped = {};
makeDeck().forEach(card => {
  grouped[card.name] = (grouped[card.name] || 0) + 1;
});
assert.equal(grouped["The Last Guest"], 1, "There is exactly one Last Guest");
Object.entries(grouped).forEach(([name, count]) => {
  if (name !== "The Last Guest") assert.equal(count, 2, `${name} is a pair`);
});

const pairHand = makeDeck().slice(0, 3);
assert.equal(removePairs(pairHand), 1, "A matching pair is removed");
assert.deepEqual(pairHand.map(card => card.name), ["Footprints"],
  "Only the non-pair card remains");

const lastHand = makeDeck().filter(card => card.last);
assert.equal(removePairs(lastHand), 0, "The Last Guest is never paired away");
assert.equal(lastHand.length, 1, "The Last Guest remains in the hand");

const shuffled = shuffle(makeDeck());
assert.equal(shuffled.length, 13, "Shuffling preserves every card");

assert.equal(nextAliveIndex([3, 0, 2, 4], 0), 2,
  "Turn search skips eliminated players");
assert.equal(nextAliveIndex([0, 0, 0, 0], 3), -1,
  "Turn search reports no remaining player");
assert.equal(nextAliveIndex([1, 1, 1, 1], 3), 0,
  "Turn search wraps to the first player");

console.log("All game logic tests passed.");
