import { canSwitchFinishRule, replay, switchFinishRule } from "./game.js";
import { texts } from "./texts.js";
import {
  checkoutText,
  element,
  playerCards,
  turnSlots,
  winnerText,
} from "./view.js";

const STORAGE_KEY = "darts";
const MAX_PLAYERS = 8;
const PRESET_SCORES = [301, 501, 701];
const MIN_START_SCORE = 2;

const $ = (id) => document.getElementById(id);

const defaults = {
  language: "fi",
  screen: "setup",
  players: ["Pelaaja 1", "Pelaaja 2"],
  startScore: 501,
  doubleOut: true,
  starter: 0,
  legs: [],
  darts: [],
};

let game = load();
let multiplier = 1;

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return { ...defaults };
  }
}

function save(changes) {
  game = { ...game, ...changes };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
  } catch (error) {
    console.warn("Saving the game failed", error);
  }
}

function update(changes) {
  save(changes);
  render();
}

const text = () => texts[game.language];

function renderTexts() {
  document.documentElement.lang = game.language;
  for (const node of document.querySelectorAll("[data-text]")) {
    node.textContent = text()[node.dataset.text];
  }
  $("custom-score").placeholder = text().other;
  $("custom-score").setAttribute("aria-label", text().otherStartScore);
}

function renderSetup() {
  for (const button of $("language").children) {
    button.ariaPressed = button.dataset.language === game.language;
  }
  $("names").replaceChildren(
    ...game.players.map((name, index) => {
      const row = element("div", "name-row");
      const input = element("input");
      input.value = name;
      input.maxLength = 16;
      input.autocomplete = "off";
      input.setAttribute("aria-label", text().nameLabel(index + 1));
      input.addEventListener("focus", () => input.select());
      input.addEventListener("input", () =>
        save({ players: game.players.with(index, input.value) }),
      );
      const remove = element("button", "remove", "×");
      remove.setAttribute("aria-label", text().remove(name));
      remove.disabled = game.players.length === 1;
      remove.addEventListener("click", () =>
        update({ players: game.players.toSpliced(index, 1) }),
      );
      row.append(dragHandle(row, name, index), input, remove);
      return row;
    }),
  );
  $("add-player").disabled = game.players.length >= MAX_PLAYERS;
  renderStartScore();
  for (const button of $("finish-rule").children) {
    button.ariaPressed = (button.dataset.double === "true") === game.doubleOut;
  }
}

function renderStartScore() {
  for (const button of $("start-score").querySelectorAll("button")) {
    button.ariaPressed = Number(button.dataset.score) === game.startScore;
  }
  const customScore = $("custom-score");
  const isCustom = !PRESET_SCORES.includes(game.startScore);
  customScore.classList.toggle("selected", isCustom);
  if (document.activeElement !== customScore) {
    customScore.value = isCustom ? game.startScore : "";
  }
}

function dragHandle(row, name, index) {
  const handle = element("button", "handle", "≡");
  handle.setAttribute("aria-label", text().move(name));
  handle.disabled = game.players.length === 1;
  handle.addEventListener("pointerdown", (event) => {
    handle.setPointerCapture(event.pointerId);
    startDrag(row, handle, event.clientY);
  });
  handle.addEventListener("keydown", (event) => {
    const target = index + { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!(target in game.players)) return;
    event.preventDefault();
    const moved = game.players[index];
    update({
      players: game.players.toSpliced(index, 1).toSpliced(target, 0, moved),
    });
    $("names").children[target].querySelector(".handle").focus();
  });
  return handle;
}

function startDrag(row, handle, pointerY) {
  let startY = pointerY;

  // The neighbors move around the dragged row, because a move of the row itself
  // in the document would end the pointer capture.
  const follow = ({ clientY }) => {
    const next = row.nextElementSibling;
    const previous = row.previousElementSibling;
    const toNext = next ? next.offsetTop - row.offsetTop : Infinity;
    const toPrevious = previous ? previous.offsetTop - row.offsetTop : -Infinity;
    const offset = clientY - startY;
    if (offset > toNext / 2) {
      row.before(next);
      startY += toNext;
      follow({ clientY });
    } else if (offset < toPrevious / 2) {
      row.after(previous);
      startY += toPrevious;
      follow({ clientY });
    } else {
      row.style.transform = `translateY(${offset}px)`;
    }
  };

  const drop = () => {
    const inputs = [...$("names").querySelectorAll("input")];
    update({ players: inputs.map((input) => input.value) });
  };

  row.classList.add("dragged");
  handle.addEventListener("pointermove", follow);
  handle.addEventListener("lostpointercapture", drop, { once: true });
}

function renderPlayers(state) {
  $("players").replaceChildren(...playerCards(state, game));
  $("players").querySelector(".active").scrollIntoView({ block: "nearest" });
}

function renderTurn(state) {
  $("turn").replaceChildren(...turnSlots(state, game));
  $("checkout").textContent = checkoutText(state, game);
}

function renderKeypad(state) {
  for (const button of $("keypad").querySelectorAll("[data-number]")) {
    const number = Number(button.dataset.number);
    button.disabled =
      state.winner !== null || (number === 25 && multiplier === 3);
  }
  for (const button of $("keypad").querySelectorAll("[data-multiplier]")) {
    button.ariaPressed = Number(button.dataset.multiplier) === multiplier;
  }
  $("keypad").dataset.active = multiplier;
  $("undo").disabled = game.darts.length === 0;
}

function render() {
  renderTexts();
  const playing = game.screen === "game";
  $("setup").hidden = playing;
  $("game").hidden = !playing;
  if (!playing) {
    renderSetup();
    return;
  }
  const state = replay(game);
  $("title").textContent = game.startScore;
  $("switch-finish").textContent = text().finishRule(game.doubleOut);
  $("switch-finish").disabled = !canSwitchFinishRule(game, state);
  renderPlayers(state);
  renderTurn(state);
  renderKeypad(state);
  $("win").hidden = state.winner === null;
  if (state.winner !== null) {
    $("winner").textContent = winnerText(state, game);
  }
}

function throwDart(number) {
  const dart = { number, multiplier: number === 0 ? 1 : multiplier };
  multiplier = 1;
  update({ darts: [...game.darts, dart] });
}

function quit() {
  const started = game.darts.length > 0 || game.legs.some((count) => count > 0);
  if (!started || confirm(text().confirmQuit)) update({ screen: "setup" });
}

function undo() {
  multiplier = 1;
  update({ darts: game.darts.slice(0, -1) });
}

async function enableOfflineUse() {
  try {
    const registration = await navigator.serviceWorker.register(
      "service-worker.js",
    );
    registration.active?.postMessage("refresh");
  } catch (error) {
    console.warn("Registering the service worker failed", error);
  }
}

function buildKeypad() {
  const numbers = Array.from({ length: 20 }, (_, i) => i + 1);
  const keys = [...numbers, 25, 0].map((number) => {
    const button = element("button", "key", number);
    button.dataset.number = number;
    if (number === 0) button.dataset.text = "miss";
    button.addEventListener("click", () => throwDart(number));
    return button;
  });
  const multipliers = [
    [2, "double"],
    [3, "triple"],
  ].map(([value, textKey]) => {
    const button = element("button", "key multiplier");
    button.dataset.multiplier = value;
    button.dataset.text = textKey;
    button.addEventListener("click", () => {
      multiplier = multiplier === value ? 1 : value;
      render();
    });
    return button;
  });
  const undoButton = element("button", "key undo");
  undoButton.id = "undo";
  undoButton.dataset.text = "undo";
  undoButton.addEventListener("click", undo);
  $("keypad").append(...keys, ...multipliers, undoButton);
}

function translateDefaultName(name, from, to) {
  const number = name.match(/\d+$/)?.[0];
  return name === from.defaultName(number) ? to.defaultName(number) : name;
}

$("language").addEventListener("click", ({ target }) => {
  const { language } = target.dataset;
  if (!language) return;
  update({
    language,
    players: game.players.map((name) =>
      translateDefaultName(name, text(), texts[language]),
    ),
  });
});
$("add-player").addEventListener("click", () =>
  update({
    players: [
      ...game.players,
      text().defaultName(game.players.length + 1),
    ],
  }),
);
$("start-score").addEventListener("click", ({ target }) => {
  if (!target.dataset.score) return;
  // Safari on iOS keeps the focus in the text field when a button is tapped.
  $("custom-score").blur();
  update({ startScore: Number(target.dataset.score) });
});
$("custom-score").addEventListener("input", ({ target }) => {
  target.value = target.value.replace(/\D/g, "");
  const score = Number(target.value);
  update({
    startScore: score >= MIN_START_SCORE ? score : defaults.startScore,
  });
});
$("custom-score").addEventListener("blur", renderStartScore);
$("finish-rule").addEventListener("click", ({ target }) => {
  if (target.dataset.double) update({ doubleOut: target.dataset.double === "true" });
});
$("start").addEventListener("click", () =>
  update({
    screen: "game",
    players: game.players.map(
      (name, index) => name.trim() || text().defaultName(index + 1),
    ),
    starter: 0,
    legs: game.players.map(() => 0),
    darts: [],
  }),
);
$("switch-finish").addEventListener("click", () => {
  if (confirm(text().confirmFinishRule(!game.doubleOut))) {
    update(switchFinishRule(game));
  }
});
$("quit").addEventListener("click", quit);
$("next-leg").addEventListener("click", () => {
  const { winner } = replay(game);
  update({
    legs: game.legs.with(winner, game.legs[winner] + 1),
    starter: (game.starter + 1) % game.players.length,
    darts: [],
  });
});
$("undo-win").addEventListener("click", undo);
$("quit-after-win").addEventListener("click", quit);

buildKeypad();
render();

if ("serviceWorker" in navigator) {
  // A refresh during the page load could mix old and new files.
  window.addEventListener("load", enableOfflineUse);
}
