import { average, checkout, dartLabel, dartValue } from "./game.js";
import { texts } from "./texts.js";

const DART_SLOTS = [0, 1, 2];

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const dartText = (dart, { language }) =>
  dart.number === 0 ? texts[language].miss : dartLabel(dart);

const formatAverage = (value, { language }) =>
  value.toLocaleString(language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

function lastTurnText({ lastTurn }, { language }) {
  if (!lastTurn) return "";
  if (lastTurn.bust) return texts[language].bust;
  return `+${lastTurn.darts.reduce((sum, dart) => sum + dartValue(dart), 0)}`;
}

export function playerCards(state, game) {
  const text = texts[game.language];
  return state.players.map((player, index) => {
    const active = index === state.current;
    const card = element("div", active ? "player active" : "player");
    const info = element("div", "info");
    const playerAverage = average(player);
    const details = [
      text.legs(game.legs[index]),
      playerAverage === null
        ? ""
        : text.average(formatAverage(playerAverage, game)),
      lastTurnText(player, game),
    ];
    info.append(
      element("div", "name", player.name),
      element("div", "details", details.filter(Boolean).join(" · ")),
    );
    card.append(info, element("div", "score", player.remaining));
    return card;
  });
}

export const turnSlots = (state, game) =>
  DART_SLOTS.map((slot) => {
    const dart = state.turn[slot];
    return dart
      ? element("div", "dart thrown", dartText(dart, game))
      : element("div", "dart");
  });

export function checkoutText(state, game) {
  if (state.winner !== null) return "";
  const route = checkout(
    state.players[state.current].remaining,
    DART_SLOTS.length - state.turn.length,
    game.doubleOut,
  );
  if (!route) return "";
  return texts[game.language].checkout(
    route.map((dart) => dartText(dart, game)).join("  "),
  );
}

export const winnerText = (state, game) =>
  texts[game.language].legWon(state.players[state.winner].name);
