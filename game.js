const DARTS_PER_TURN = 3;
const FAVORITE_DOUBLES = [20, 16, 18, 12, 10, 8, 14, 4, 6, 2];

export const dartValue = (dart) => dart.number * dart.multiplier;

export function dartLabel(dart) {
  if (dart.number === 25) return dart.multiplier === 2 ? "Bull" : "25";
  return ["", "", "D", "T"][dart.multiplier] + dart.number;
}

export function replay({ players, startScore, doubleOut, starter, darts }) {
  const state = {
    players: players.map((name) => ({
      name,
      remaining: startScore,
      scored: 0,
      dartsThrown: 0,
      lastTurn: null,
    })),
    current: starter,
    turn: [],
    turnStart: startScore,
    winner: null,
  };

  const endTurn = (player, bust) => {
    player.lastTurn = { darts: state.turn, bust };
    state.current = (state.current + 1) % players.length;
    state.turn = [];
    state.turnStart = state.players[state.current].remaining;
  };

  for (const dart of darts) {
    const player = state.players[state.current];
    const needsDouble = dart.doubleOut ?? doubleOut;
    state.turn.push(dart);
    player.remaining -= dartValue(dart);

    const finished =
      player.remaining === 0 && (!needsDouble || dart.multiplier === 2);
    const bust =
      !finished && player.remaining < (needsDouble ? 2 : 1);

    if (bust) {
      player.remaining = state.turnStart;
      player.dartsThrown += DARTS_PER_TURN;
      endTurn(player, true);
    } else if (finished || state.turn.length === DARTS_PER_TURN) {
      player.dartsThrown += state.turn.length;
      player.scored += state.turnStart - player.remaining;
      if (finished) {
        state.winner = state.current;
        break;
      }
      endTurn(player, false);
    }
  }
  return state;
}

// Darts already thrown keep their rule, so that an earlier bust does not become a win.
export function switchFinishRule({ doubleOut, darts }) {
  return {
    doubleOut: !doubleOut,
    darts: darts.map((dart) => ({ doubleOut, ...dart })),
  };
}

// A player with 1 point left cannot finish with a double.
export function canSwitchFinishRule({ doubleOut }, { players }) {
  return doubleOut || players.every((player) => player.remaining > 1);
}

export function average(player) {
  if (player.dartsThrown === 0) return null;
  return (player.scored / player.dartsThrown) * DARTS_PER_TURN;
}

const ALL_DARTS = [25, ...Array.from({ length: 20 }, (_, i) => 20 - i)].flatMap(
  (number) =>
    (number === 25 ? [1, 2] : [1, 2, 3]).map((multiplier) => ({
      number,
      multiplier,
    })),
);

const setupCost = ({ number, multiplier }) => {
  if (number === 25) return multiplier === 1 ? 3 : 8;
  return [0, 0, 6, 2][multiplier] + (20 - number) * 0.1;
};

const finishCost = (dart) => {
  if (dart.multiplier === 1) return dart.number === 25 ? 3 : 0;
  if (dart.multiplier === 3) return 2;
  if (dart.number === 25) return 8;
  const rank = FAVORITE_DOUBLES.indexOf(dart.number);
  return 1 + (rank === -1 ? FAVORITE_DOUBLES.length : rank) * 0.3;
};

function cheapestRoute(remaining, dartCount, finishers) {
  if (dartCount === 1) {
    return finishers
      .filter((dart) => dartValue(dart) === remaining)
      .map((dart) => ({ darts: [dart], cost: finishCost(dart) }))
      .sort((a, b) => a.cost - b.cost)[0];
  }
  let best;
  for (const dart of ALL_DARTS) {
    if (dartValue(dart) >= remaining) continue;
    const rest = cheapestRoute(
      remaining - dartValue(dart),
      dartCount - 1,
      finishers,
    );
    if (!rest) continue;
    const cost = setupCost(dart) + rest.cost;
    if (!best || cost < best.cost) best = { darts: [dart, ...rest.darts], cost };
  }
  return best;
}

export function checkout(remaining, dartsLeft, doubleOut) {
  if (remaining > (doubleOut ? 170 : 180)) return null;
  const finishers = doubleOut
    ? ALL_DARTS.filter((dart) => dart.multiplier === 2)
    : ALL_DARTS;
  for (let count = 1; count <= dartsLeft; count++) {
    const route = cheapestRoute(remaining, count, finishers);
    if (route) return route.darts;
  }
  return null;
}
