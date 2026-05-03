const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
const SUITS = ["S", "H", "D", "C"];
const SUIT_SYMBOLS = { S: "♠", H: "♥", D: "♦", C: "♣" };
const SUIT_CLASSES = { S: "spade", H: "heart", D: "diamond", C: "club" };
const RANK_TO_VALUE = Object.fromEntries(RANKS.map((rank, idx) => [rank, idx + 2]));

const STARTING_STACK = 900;
const DEFAULT_BLINDS = { small: 10, big: 20 };
const DEAL_DELAY = 540;
const ACTION_DELAY = 650;
const STREET_DELAY = 900;
const SHOWDOWN_DELAY = 900;
const HAND_RESTART_DELAY = 1400;

const OPPONENTS = [
  { id: "hana", name: "하나", style: "타이트-어그레시브", avatar: "하", tags: ["밸런스", "압박", "가치지향"], desc: "불필요한 싸움은 피하지만, 강한 패를 잡으면 빠르게 압박합니다.", profile: { aggression: 0.56, caution: 0.72, bluff: 0.22, tilt: 0.18, patience: 0.78, creativity: 0.34 } },
  { id: "minho", name: "민호", style: "루즈-어그레시브", avatar: "민", tags: ["폭발형", "블러프", "가변적"], desc: "범위를 넓게 잡고, 보드가 열리면 과감하게 흔듭니다.", profile: { aggression: 0.76, caution: 0.32, bluff: 0.46, tilt: 0.42, patience: 0.31, creativity: 0.72 } },
  { id: "sora", name: "소라", style: "컴팩트 컨트롤", avatar: "소", tags: ["정확", "저변동", "가치추구"], desc: "작은 팟은 천천히, 큰 팟은 실수 없이. 수학적인 라인을 선호합니다.", profile: { aggression: 0.44, caution: 0.84, bluff: 0.16, tilt: 0.12, patience: 0.88, creativity: 0.24 } },
  { id: "jun", name: "준", style: "감정 기복형", avatar: "준", tags: ["변동성", "틸트", "예측불가"], desc: "리듬을 타면 강하지만, 잃기 시작하면 판단이 흔들립니다.", profile: { aggression: 0.61, caution: 0.44, bluff: 0.39, tilt: 0.74, patience: 0.43, creativity: 0.51 } },
  { id: "yuna", name: "유나", style: "전략적 혼합형", avatar: "유", tags: ["균형", "적응", "압축적"], desc: "상대의 흐름을 읽어 공격과 방어를 섞는 쪽에 능합니다.", profile: { aggression: 0.58, caution: 0.58, bluff: 0.31, tilt: 0.24, patience: 0.63, creativity: 0.46 } },
  { id: "daeho", name: "대호", style: "하이-롤러", avatar: "대", tags: ["대형팟", "과감", "보상추구"], desc: "강한 판을 보면 팟을 키우는 데 주저하지 않습니다.", profile: { aggression: 0.88, caution: 0.26, bluff: 0.36, tilt: 0.34, patience: 0.22, creativity: 0.65 } },
];

const ui = {
  walletAmount: document.getElementById("walletAmount"),
  potValue: document.getElementById("potValue"),
  potValueInner: document.getElementById("potValueInner"),
  stageLabel: document.getElementById("stageLabel"),
  blindLabel: document.getElementById("blindLabel"),
  statusMessage: document.getElementById("statusMessage"),
  actionToast: document.getElementById("actionToast"),
  resultBanner: document.getElementById("resultBanner"),
  resultTitle: document.querySelector("#resultBanner .result-title"),
  resultSubtitle: document.querySelector("#resultBanner .result-subtitle"),
  boardCards: document.getElementById("boardCards"),
  heroCards: document.getElementById("heroCards"),
  opponentCards: document.getElementById("opponentCards"),
  opponentAvatar: document.getElementById("opponentAvatar"),
  opponentName: document.getElementById("opponentName"),
  opponentStyle: document.getElementById("opponentStyle"),
  opponentStack: document.getElementById("opponentStack"),
  opponentAction: document.getElementById("opponentAction"),
  heroAction: document.getElementById("heroAction"),
  openOpponentPicker: document.getElementById("openOpponentPicker"),
  opponentSheet: document.getElementById("opponentSheet"),
  closeOpponentPicker: document.getElementById("closeOpponentPicker"),
  sheetCloseButton: document.getElementById("sheetCloseButton"),
  randomOpponentMode: document.getElementById("randomOpponentMode"),
  manualOpponentMode: document.getElementById("manualOpponentMode"),
  opponentGrid: document.getElementById("opponentGrid"),
  foldButton: document.getElementById("foldButton"),
  callButton: document.getElementById("callButton"),
  raiseButton: document.getElementById("raiseButton"),
  allInButton: document.getElementById("allInButton"),
  betInput: document.getElementById("betInput"),
  betAmount: document.getElementById("betAmount"),
};

const state = {
  hero: null,
  opponent: null,
  blinds: { ...DEFAULT_BLINDS },
  betAmount: 50,
  deck: [],
  board: new Array(5).fill(null),
  pot: 0,
  stage: "idle",
  roundComplete: true,
  currentBet: 0,
  currentActor: null,
  roundStarter: null,
  buttonIsHero: Math.random() < 0.5,
  handCount: 0,
  handToken: 0,
  revealOpponent: false,
  opponentMode: "random",
  selectedOpponentId: null,
  toastTimer: null,
  flowTimer: null,
  restartTimer: null,
  opponentTimer: null,
};

const boardCardEls = [];
const heroCardEls = [];

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function formatChips(amount) { return `$${Math.max(0, Math.floor(amount)).toLocaleString("ko-KR")}`; }
function nextSeat(seat) { return seat === "hero" ? "opponent" : "hero"; }
function nextStreetName(street) { return street === "preflop" ? "flop" : street === "flop" ? "turn" : street === "turn" ? "river" : null; }
function currentPlayer() { return state[state.currentActor]; }
function activePlayers() { return [state.hero, state.opponent].filter((p) => p.active); }
function countActive() { return activePlayers().length; }
function currentToCall(player) { return Math.max(0, state.currentBet - player.committed); }
function anyAllIn() { return activePlayers().some((p) => p.allIn); }

function createCardElement() {
  const el = document.createElement("div");
  el.className = "card empty";
  const rank = document.createElement("span"); rank.className = "rank";
  const suit = document.createElement("span"); suit.className = "suit";
  el.append(rank, suit);
  return el;
}

function renderCardElement(cardEl, card, faceDown = false) {
  const rankEl = cardEl.querySelector(".rank");
  const suitEl = cardEl.querySelector(".suit");
  if (!card) {
    cardEl.className = "card empty"; rankEl.textContent = ""; suitEl.textContent = ""; return;
  }
  if (faceDown) {
    cardEl.className = "card back"; rankEl.textContent = ""; suitEl.textContent = ""; return;
  }
  cardEl.className = `card face ${SUIT_CLASSES[card.suit]}`;
  rankEl.textContent = card.rank;
  suitEl.textContent = SUIT_SYMBOLS[card.suit];
}

function buildDeck() {
  const deck = [];
  for (const rank of RANKS) {
    for (const suit of SUITS) deck.push({ rank, suit, value: RANK_TO_VALUE[rank], code: `${rank}${suit}` });
  }
  return deck;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function drawCard() { return state.deck.pop() || null; }
function codeKey(card) { return `${card.rank}${card.suit}`; }

function updateWalletDisplay() { ui.walletAmount.textContent = formatChips(state.hero.stack); }
function updatePotDisplay() { const t = formatChips(state.pot); ui.potValue.textContent = t; ui.potValueInner.textContent = t; }
function updateBlindLabel() { ui.blindLabel.textContent = `${state.blinds.small} / ${state.blinds.big}`; }
function updateStageLabel() {
  ui.stageLabel.textContent = ({ idle: "대기", preflop: "프리플랍", flop: "플랍", turn: "턴", river: "리버", showdown: "쇼다운" })[state.stage] || "대기";
}
function setStatus(text) { ui.statusMessage.textContent = text; }
function clearLine(lineEl) { lineEl.textContent = ""; lineEl.removeAttribute("data-type"); }
function setLine(lineEl, text, type) { lineEl.textContent = text; if (type) lineEl.dataset.type = type; }
function clearActionToast() { ui.actionToast.textContent = ""; ui.actionToast.classList.remove("show"); ui.actionToast.removeAttribute("data-type"); }
function showActionToast(text, type) { clearTimeout(state.toastTimer); ui.actionToast.textContent = text; if (type) ui.actionToast.dataset.type = type; ui.actionToast.classList.add("show"); state.toastTimer = setTimeout(() => ui.actionToast.classList.remove("show"), 1200); }
function showResultBanner(title, subtitle, outcome) { ui.resultBanner.classList.remove("show", "win", "lose"); if (!title) return; ui.resultTitle.textContent = title; ui.resultSubtitle.textContent = subtitle; if (outcome === "win") ui.resultBanner.classList.add("win"); if (outcome === "lose") ui.resultBanner.classList.add("lose"); ui.resultBanner.classList.add("show"); }
function clearResultBanner() { showResultBanner("", "", null); }

function createPlayer(name, isHero, profile = null) {
  return { name, isHero, profile, stack: STARTING_STACK, committed: 0, cards: [], active: true, allIn: false, mood: { tilt: 0, confidence: 0.5, focus: 0.5, pressure: 0.2 } };
}

function resetPlayersForHand() {
  [state.hero, state.opponent].forEach((p) => { p.active = true; p.allIn = false; p.committed = 0; p.cards = []; });
  clearLine(ui.heroAction);
  clearLine(ui.opponentAction);
}

function updateSeatPanels() {
  ui.opponentAvatar.textContent = state.opponent.avatar;
  ui.opponentName.textContent = state.opponent.name;
  ui.opponentStyle.textContent = state.opponent.style;
  ui.opponentStack.textContent = formatChips(state.opponent.stack);
}

function renderBoard() { boardCardEls.forEach((el, i) => renderCardElement(el, state.board[i], false)); }
function renderHeroCards() { heroCardEls.forEach((el, i) => renderCardElement(el, state.hero.cards[i], false)); }
function renderOpponentCards(faceDown = true) { state.opponent.cards.forEach((card, i) => renderCardElement(ui.opponentCards.children[i], card, faceDown)); }

function updateControls() {
  const heroTurn = state.stage !== "idle" && state.currentActor === "hero" && !state.roundComplete;
  const toCall = currentToCall(state.hero);
  ui.foldButton.disabled = !heroTurn;
  ui.callButton.disabled = !heroTurn;
  ui.raiseButton.disabled = !heroTurn;
  ui.allInButton.disabled = !heroTurn;
  ui.callButton.textContent = toCall > 0 ? "체크/콜" : "체크";
}

function setBetAmount(amount) {
  const heroMax = state.hero.stack + state.hero.committed;
  state.betAmount = Math.max(state.blinds.big, Math.min(Math.floor(amount), heroMax));
  ui.betAmount.textContent = `${state.betAmount}`;
  ui.betInput.value = `${state.betAmount}`;
}

function applyPayment(player, amount) {
  const pay = Math.max(0, Math.min(player.stack, amount));
  player.stack -= pay;
  player.committed += pay;
  state.pot += pay;
  if (player.stack === 0) player.allIn = true;
  updateWalletDisplay();
  updatePotDisplay();
  updateSeatPanels();
  return pay;
}

function usedCardMap(heroCards, boardCards, villainCards = []) {
  const map = new Set();
  [...heroCards, ...boardCards, ...villainCards].forEach((card) => map.add(codeKey(card)));
  return map;
}

function sampleRemainingCards(excludedCodes) { return buildDeck().filter((card) => !excludedCodes.has(card.code)); }

function detectStraight(values) {
  const unique = [...new Set(values)].sort((a, b) => b - a);
  if (unique.includes(14)) unique.push(1);
  for (let i = 0; i <= unique.length - 5; i += 1) {
    const seq = unique.slice(i, i + 5);
    const ok = seq[0] - seq[4] === 4 && seq.every((v, idx) => idx === 0 || seq[idx - 1] - v === 1);
    if (ok) return seq[0] === 5 ? 5 : seq[0];
  }
  return null;
}

function evaluateFive(cards) {
  const values = cards.map((c) => c.value).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const counts = new Map(); values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  const grouped = [...counts.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || b.value - a.value);
  const flush = suits.every((s) => s === suits[0]);
  const straightHigh = detectStraight(values);
  const countsSorted = grouped.map((g) => g.count).sort((a, b) => b - a);
  const encode = (category, kickers) => { const p = [...kickers]; while (p.length < 5) p.push(0); let score = category * 15 ** 5; p.slice(0, 5).forEach((v, i) => { score += v * 15 ** (4 - i); }); return score; };

  if (flush && straightHigh) return { category: 8, score: encode(8, [straightHigh]), name: straightHigh === 14 ? "로열 스트레이트 플러시" : "스트레이트 플러시", ranks: [straightHigh] };
  if (countsSorted[0] === 4) { const quad = grouped[0].value; const kicker = grouped.find((g) => g.value !== quad)?.value || 0; return { category: 7, score: encode(7, [quad, kicker]), name: "포카드", ranks: [quad, kicker] }; }
  if (countsSorted[0] === 3 && countsSorted[1] === 2) return { category: 6, score: encode(6, [grouped[0].value, grouped[1].value]), name: "풀하우스", ranks: [grouped[0].value, grouped[1].value] };
  if (flush) return { category: 5, score: encode(5, values), name: "플러시", ranks: values };
  if (straightHigh) return { category: 4, score: encode(4, [straightHigh]), name: "스트레이트", ranks: [straightHigh] };
  if (countsSorted[0] === 3) { const trip = grouped[0].value; const kickers = grouped.filter((g) => g.value !== trip).map((g) => g.value).sort((a, b) => b - a); return { category: 3, score: encode(3, [trip, ...kickers]), name: "트리플", ranks: [trip, ...kickers] }; }
  if (countsSorted[0] === 2 && countsSorted[1] === 2) { const pairs = grouped.filter((g) => g.count === 2).map((g) => g.value).sort((a, b) => b - a); const kicker = grouped.find((g) => g.count === 1)?.value || 0; return { category: 2, score: encode(2, [pairs[0], pairs[1], kicker]), name: "투페어", ranks: [pairs[0], pairs[1], kicker] }; }
  if (countsSorted[0] === 2) { const pair = grouped.find((g) => g.count === 2)?.value || 0; const kickers = grouped.filter((g) => g.count === 1).map((g) => g.value).sort((a, b) => b - a); return { category: 1, score: encode(1, [pair, ...kickers]), name: "원페어", ranks: [pair, ...kickers] }; }
  return { category: 0, score: encode(0, values), name: "하이카드", ranks: values };
}

function combinationsOfFive(cards) {
  const out = [];
  for (let a = 0; a < cards.length - 4; a += 1) for (let b = a + 1; b < cards.length - 3; b += 1) for (let c = b + 1; c < cards.length - 2; c += 1) for (let d = c + 1; d < cards.length - 1; d += 1) for (let e = d + 1; e < cards.length; e += 1) out.push([cards[a], cards[b], cards[c], cards[d], cards[e]]);
  return out;
}

function evaluateBestHand(cards) {
  if (!cards || cards.length < 5) return { category: -1, score: -1, name: "미완성", ranks: [] };
  let best = null;
  for (const combo of combinationsOfFive(cards)) { const hand = evaluateFive(combo); if (!best || hand.score > best.score) best = hand; }
  return best;
}

function evaluateKnownStrength(hole, board) {
  const cards = [...hole, ...board];
  if (cards.length >= 5) return evaluateBestHand(cards).category;
  const values = hole.map((c) => c.value).sort((a, b) => b - a);
  let score = 0;
  if (hole[0].value === hole[1].value) score += 3.5;
  if (hole[0].suit === hole[1].suit) score += 0.35;
  score += (values[0] + values[1]) / 30;
  score += Math.max(0, 0.8 - Math.abs(values[0] - values[1]) * 0.08);
  if ([values[0], values[1]].some((v) => v >= 11)) score += 0.4;
  if (Math.abs(values[0] - values[1]) <= 2) score += 0.3;
  return score;
}

function boardTexture(board) {
  if (!board.length) return 0;
  const values = board.map((c) => c.value).sort((a, b) => b - a);
  const suits = board.map((c) => c.suit);
  const suitCounts = suits.reduce((acc, s) => ((acc[s] = (acc[s] || 0) + 1), acc), {});
  const paired = new Set(values).size < values.length;
  const flushPressure = Math.max(0, ...Object.values(suitCounts)) / 5;
  const connectedness = values.length >= 2 ? 1 - Math.min(1, (values[0] - values[values.length - 1]) / 12) : 0;
  return (paired ? 0.2 : 0) + flushPressure * 0.35 + connectedness * 0.25;
}

function calculateDrawPotential(hole, board) {
  const cards = [...hole, ...board];
  const suitCounts = cards.reduce((acc, card) => ((acc[card.suit] = (acc[card.suit] || 0) + 1), acc), {});
  const maxSuit = Math.max(0, ...Object.values(suitCounts));
  const flushDraw = maxSuit === 4 ? 0.65 : maxSuit >= 3 ? 0.25 : 0;
  const values = [...new Set(cards.map((c) => c.value))].sort((a, b) => a - b);
  let straightDraw = 0;
  for (let start = 2; start <= 10; start += 1) {
    const seq = [start, start + 1, start + 2, start + 3, start + 4];
    const hits = seq.filter((v) => values.includes(v)).length;
    if (hits >= 4) straightDraw = Math.max(straightDraw, hits === 4 ? 0.3 : 0.15);
  }
  const overcards = hole.filter((c) => board.every((b) => c.value > b.value)).length >= 1 ? 0.12 : 0;
  return flushDraw + straightDraw + overcards;
}

function estimateEquityVsRandom(hole, board, iterations = 80) {
  const excluded = usedCardMap(hole, board);
  const baseDeck = sampleRemainingCards(excluded);
  const neededBoard = 5 - board.length;
  let wins = 0;
  let ties = 0;
  for (let i = 0; i < iterations; i += 1) {
    const deck = baseDeck.slice(); shuffle(deck);
    const runout = board.slice(); for (let j = 0; j < neededBoard; j += 1) runout.push(deck.pop());
    const heroHole = [deck.pop(), deck.pop()];
    const heroBest = evaluateBestHand([...hole, ...runout]);
    const oppBest = evaluateBestHand([...heroHole, ...runout]);
    if (heroBest.score > oppBest.score) wins += 1; else if (heroBest.score === oppBest.score) ties += 1;
  }
  return (wins + ties * 0.5) / Math.max(1, iterations);
}

function villainPersonalityBias() {
  const p = state.opponent.profile;
  const m = state.opponent.mood;
  return {
    aggression: clamp(p.aggression + m.confidence * 0.12 + m.tilt * 0.16 - m.pressure * 0.08, 0, 1),
    caution: clamp(p.caution + (1 - m.confidence) * 0.08 + m.pressure * 0.15, 0, 1),
    bluff: clamp(p.bluff + m.tilt * 0.15 + p.creativity * 0.05, 0, 1),
    creativity: clamp(p.creativity + Math.random() * 0.12, 0, 1),
  };
}

function updateOpponentMood(lossPressure = 0, gainPressure = 0) {
  const p = state.opponent.profile;
  const m = state.opponent.mood;
  m.tilt = clamp(m.tilt + lossPressure - gainPressure * 0.4, 0, 1);
  m.confidence = clamp(m.confidence + gainPressure * 0.2 - lossPressure * 0.08, 0, 1);
  m.focus = clamp(0.4 + p.patience * 0.4 - m.tilt * 0.2 + Math.random() * 0.1, 0, 1);
  m.pressure = clamp(0.3 + m.tilt * 0.5 + lossPressure * 0.2, 0, 1);
}

function villainActionText(action, amount = 0) {
  if (action === "fold") return { text: `${state.opponent.name} 폴드`, type: "fold" };
  if (action === "call") return { text: amount > 0 ? `${state.opponent.name} 콜 ${formatChips(amount)}` : `${state.opponent.name} 체크`, type: amount > 0 ? "call" : "check" };
  if (action === "raise") return { text: `${state.opponent.name} 레이즈 ${formatChips(amount)}`, type: "raise" };
  if (action === "bet") return { text: `${state.opponent.name} 베팅 ${formatChips(amount)}`, type: "bet" };
  if (action === "allin") return { text: `${state.opponent.name} 올인 ${formatChips(amount)}`, type: "allin" };
  return { text: "", type: "" };
}

function heroActionText(action, amount = 0) {
  if (action === "fold") return { text: "당신 폴드", type: "fold" };
  if (action === "call") return { text: amount > 0 ? `당신 콜 ${formatChips(amount)}` : "당신 체크", type: amount > 0 ? "call" : "check" };
  if (action === "raise") return { text: `당신 레이즈 ${formatChips(amount)}`, type: "raise" };
  if (action === "allin") return { text: `당신 올인 ${formatChips(amount)}`, type: "allin" };
  return { text: "", type: "" };
}

function buildOpponentFromSelection() {
  const base = state.opponentMode === "random" ? OPPONENTS[Math.floor(Math.random() * OPPONENTS.length)] : (OPPONENTS.find((x) => x.id === state.selectedOpponentId) || OPPONENTS[0]);
  state.opponent = createPlayer(base.name, false, base);
  state.opponent.style = base.style;
  state.opponent.avatar = base.avatar;
  state.opponent.tags = base.tags;
  state.opponent.description = base.desc;
  state.opponent.profile = base.profile;
  state.opponent.mood = { tilt: Math.random() * base.profile.tilt * 0.35, confidence: 0.45 + base.profile.aggression * 0.1, focus: 0.45 + base.profile.patience * 0.15, pressure: 0.2 };
  updateSeatPanels();
}

function renderOpponentGrid() {
  ui.opponentGrid.innerHTML = "";
  OPPONENTS.forEach((opponent) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `opponent-card${state.opponentMode === "manual" && state.selectedOpponentId === opponent.id ? " active" : ""}`;
    card.innerHTML = `<h4>${opponent.name}</h4><div class="sheet-subtitle">${opponent.style}</div><p>${opponent.desc}</p><div class="tags">${opponent.tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>`;
    card.addEventListener("click", () => {
      state.opponentMode = "manual";
      state.selectedOpponentId = opponent.id;
      syncOpponentModeButtons();
      buildOpponentFromSelection();
      closeOpponentPicker();
      restartTableSoon();
    });
    ui.opponentGrid.append(card);
  });
}

function syncOpponentModeButtons() {
  ui.randomOpponentMode.classList.toggle("active", state.opponentMode === "random");
  ui.manualOpponentMode.classList.toggle("active", state.opponentMode === "manual");
  renderOpponentGrid();
}

function openOpponentPicker() { ui.opponentSheet.classList.add("open"); ui.opponentSheet.setAttribute("aria-hidden", "false"); }
function closeOpponentPicker() { ui.opponentSheet.classList.remove("open"); ui.opponentSheet.setAttribute("aria-hidden", "true"); }

function resetTableVisuals() {
  state.board = new Array(5).fill(null);
  state.pot = 0;
  state.currentBet = 0;
  state.stage = "idle";
  state.roundComplete = true;
  state.currentActor = null;
  state.revealOpponent = false;
  state.deck = [];
  resetPlayersForHand();
  clearActionToast();
  clearResultBanner();
  updatePotDisplay();
  updateStageLabel();
  renderBoard();
  renderHeroCards();
  renderOpponentCards(true);
  updateControls();
  updateSeatPanels();
}

function postBlinds() {
  const small = state.buttonIsHero ? state.hero : state.opponent;
  const big = state.buttonIsHero ? state.opponent : state.hero;
  const sbPaid = applyPayment(small, state.blinds.small);
  const bbPaid = applyPayment(big, state.blinds.big);
  setLine(small.isHero ? ui.heroAction : ui.opponentAction, `${small.isHero ? "당신" : state.opponent.name} SB ${formatChips(sbPaid)}`, "blind");
  setLine(big.isHero ? ui.heroAction : ui.opponentAction, `${big.isHero ? "당신" : state.opponent.name} BB ${formatChips(bbPaid)}`, "blind");
  state.currentBet = state.blinds.big;
  state.roundStarter = small.isHero ? "hero" : "opponent";
  state.currentActor = state.roundStarter;
  state.roundComplete = false;
}

function prepareStreet(street) {
  state.stage = street;
  state.roundComplete = false;
  state.currentBet = 0;
  state.hero.committed = 0;
  state.opponent.committed = 0;
  state.roundStarter = state.buttonIsHero ? "opponent" : "hero";
  state.currentActor = state.roundStarter;
  clearLine(ui.heroAction);
  clearLine(ui.opponentAction);
  updateStageLabel();
  updateControls();
}

function dealStreetCard(street) {
  if (street === "flop") { state.board[0] = drawCard(); state.board[1] = drawCard(); state.board[2] = drawCard(); setStatus("플랍이 열렸습니다."); }
  else if (street === "turn") { state.board[3] = drawCard(); setStatus("턴 카드가 공개되었습니다."); }
  else if (street === "river") { state.board[4] = drawCard(); setStatus("리버 카드가 공개되었습니다."); }
  renderBoard();
}

function opponentBetSizing(equity, toCall) {
  const pot = Math.max(1, state.pot);
  const base = toCall > 0 ? Math.max(state.blinds.big, Math.round(pot * (0.6 + equity * 0.9))) : Math.max(state.blinds.big, Math.round(pot * (0.35 + equity * 0.55)));
  return Math.min(state.opponent.stack + state.opponent.committed, base);
}

function chooseOpponentAction() {
  const actor = state.opponent;
  const toCall = currentToCall(actor);
  const iterations = state.stage === "preflop" ? 60 : 90;
  const equity = estimateEquityVsRandom(actor.cards, state.board, iterations);
  const draw = calculateDrawPotential(actor.cards, state.board);
  const texture = boardTexture(state.board);
  const bias = villainPersonalityBias();
  const potOdds = toCall > 0 ? toCall / (state.pot + toCall) : 0;
  const made = evaluateKnownStrength(actor.cards, state.board);
  const madeBonus = typeof made === "number" ? made / 8 : 0;
  const adjusted = clamp(equity * 0.58 + draw * 0.18 + texture * 0.08 + madeBonus * 0.16 + (Math.random() - 0.5) * 0.14 + (bias.creativity - 0.5) * 0.08 + bias.aggression * 0.08 - bias.caution * 0.05, 0, 1);

  if (toCall === 0) {
    const attack = clamp(0.12 + bias.aggression * 0.38 + bias.bluff * 0.22 + texture * 0.1, 0, 0.75);
    if (adjusted > 0.72 && Math.random() < attack) return { action: "raise", amount: opponentBetSizing(equity, 0) };
    if (adjusted > 0.52 && Math.random() < attack) return { action: "raise", amount: opponentBetSizing(equity, 0) };
    if (adjusted < 0.18 && Math.random() < bias.bluff * 0.85) return { action: "raise", amount: opponentBetSizing(equity, 0) };
    return { action: "call", amount: 0 };
  }

  const strong = adjusted > Math.max(0.68, potOdds + 0.18);
  const okayCall = adjusted >= potOdds - 0.04;
  const bluffRaise = adjusted < 0.32 && Math.random() < bias.bluff * 0.75 && toCall / Math.max(1, actor.stack) < 0.22;
  if (strong && actor.stack > toCall) {
    if (Math.random() < bias.aggression * 0.68) return { action: "raise", amount: opponentBetSizing(equity, toCall) };
    return { action: "call", amount: toCall };
  }
  if (bluffRaise) return { action: "raise", amount: opponentBetSizing(equity, toCall) };
  if (okayCall) { if (adjusted > 0.62 && Math.random() < bias.aggression * 0.35) return { action: "raise", amount: opponentBetSizing(equity, toCall) }; return { action: "call", amount: toCall }; }
  if (adjusted < 0.24) return { action: "fold", amount: 0 };
  if (Math.random() < 0.25 + bias.creativity * 0.2) return { action: "call", amount: toCall };
  return { action: "fold", amount: 0 };
}

function applyOpponentAction(action, amount = 0) {
  const actor = state.opponent;
  const toCall = currentToCall(actor);
  if (action === "fold") { actor.active = false; setLine(ui.opponentAction, `${state.opponent.name} 폴드`, "fold"); showActionToast(`${state.opponent.name} 폴드`, "fold"); finishAction(); return; }
  if (action === "call") { const paid = applyPayment(actor, toCall); setLine(ui.opponentAction, paid > 0 ? `${state.opponent.name} 콜 ${formatChips(paid)}` : `${state.opponent.name} 체크`, paid > 0 ? "call" : "check"); showActionToast(paid > 0 ? `${state.opponent.name} 콜 ${formatChips(paid)}` : `${state.opponent.name} 체크`, paid > 0 ? "call" : "check"); updateOpponentMood(0, paid > 0 ? 0.05 : 0.01); advanceActor(); return; }
  if (action === "raise") { const target = Math.min(actor.stack + actor.committed, Math.max(amount, state.currentBet + state.blinds.big)); const paid = applyPayment(actor, target - actor.committed); state.currentBet = actor.committed; setLine(ui.opponentAction, toCall > 0 ? `${state.opponent.name} 레이즈 ${formatChips(paid)}` : `${state.opponent.name} 베팅 ${formatChips(paid)}`, toCall > 0 ? "raise" : "bet"); showActionToast(toCall > 0 ? `${state.opponent.name} 레이즈 ${formatChips(paid)}` : `${state.opponent.name} 베팅 ${formatChips(paid)}`, toCall > 0 ? "raise" : "bet"); updateOpponentMood(0, 0.08); advanceActor(); return; }
  if (action === "allin") { const paid = applyPayment(actor, actor.stack); if (actor.committed > state.currentBet) state.currentBet = actor.committed; setLine(ui.opponentAction, `${state.opponent.name} 올인 ${formatChips(paid)}`, "allin"); showActionToast(`${state.opponent.name} 올인 ${formatChips(paid)}`, "allin"); updateOpponentMood(0, 0.1); advanceActor(); }
}

function heroAction(action) {
  if (state.stage === "idle" || state.currentActor !== "hero" || state.roundComplete) return;
  const hero = state.hero;
  const toCall = currentToCall(hero);
  if (action === "fold") { hero.active = false; setLine(ui.heroAction, "당신 폴드", "fold"); showActionToast("당신 폴드", "fold"); finishAction(); return; }
  if (action === "call") { const paid = applyPayment(hero, toCall); const info = heroActionText("call", paid); setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); advanceActor(); return; }
  if (action === "raise") {
    const raiseTo = state.currentBet === 0 ? Math.min(hero.stack + hero.committed, state.betAmount) : Math.min(hero.stack + hero.committed, Math.max(state.currentBet + state.betAmount, state.currentBet + state.blinds.big));
    if (raiseTo <= state.currentBet && state.currentBet > 0) { setStatus("레이즈 금액이 부족합니다."); return; }
    const paid = applyPayment(hero, raiseTo - hero.committed); state.currentBet = hero.committed; setLine(ui.heroAction, `당신 레이즈 ${formatChips(paid)}`, "raise"); showActionToast(`당신 레이즈 ${formatChips(paid)}`, "raise"); advanceActor(); return;
  }
  if (action === "allin") { const paid = applyPayment(hero, hero.stack); if (hero.committed > state.currentBet) state.currentBet = hero.committed; setLine(ui.heroAction, `당신 올인 ${formatChips(paid)}`, "allin"); showActionToast(`당신 올인 ${formatChips(paid)}`, "allin"); advanceActor(); }
}

function finishAction() {
  updateControls();
  renderHeroCards();
  renderOpponentCards(!state.revealOpponent);
  if (countActive() === 1) return endByFold(state.hero.active ? state.hero : state.opponent);
  if (anyAllIn() && state.stage !== "showdown") { state.roundComplete = true; setStatus("올인 상황입니다. 남은 카드를 자동으로 공개합니다."); clearTimeout(state.flowTimer); state.flowTimer = setTimeout(() => runOutBoardAndShowdown(), DEAL_DELAY); return; }
  if (state.currentActor === state.roundStarter && activePlayers().every((p) => p.allIn || p.committed >= state.currentBet)) { state.roundComplete = true; if (state.stage === "river") { setStatus("액션 종료. 자동으로 쇼다운합니다."); clearTimeout(state.flowTimer); state.flowTimer = setTimeout(() => showdown(), SHOWDOWN_DELAY); return; } const ns = nextStreetName(state.stage); setStatus("액션 종료. 다음 카드를 공개합니다."); clearTimeout(state.flowTimer); state.flowTimer = setTimeout(() => { if (state.stage === "idle") return; prepareStreet(ns); dealStreetCard(ns); renderHeroCards(); renderOpponentCards(true); updateControls(); scheduleTurn(); }, STREET_DELAY); return; }
  scheduleTurn();
}

function advanceActor() { state.currentActor = nextSeat(state.currentActor); finishAction(); }

function endByFold(winner) {
  winner.stack += state.pot;
  updateWalletDisplay();
  updateSeatPanels();
  state.stage = "showdown";
  state.roundComplete = true;
  updateStageLabel();
  updateControls();
  showResultBanner(winner.isHero ? "당신 승리" : "상대 승리", `${winner.isHero ? "당신" : state.opponent.name}가 팟 ${formatChips(state.pot)}를 가져갑니다.`, winner.isHero ? "win" : "lose");
  setStatus(winner.isHero ? "당신이 이겼습니다." : `${state.opponent.name}가 이겼습니다.`);
  clearTimeout(state.restartTimer); state.restartTimer = setTimeout(() => startHand(), HAND_RESTART_DELAY);
}

function splitPotOnTie() {
  const half = Math.floor(state.pot / 2);
  const remainder = state.pot - half * 2;
  state.hero.stack += half;
  state.opponent.stack += half;
  if (remainder > 0) (state.buttonIsHero ? state.hero : state.opponent).stack += remainder;
  updateWalletDisplay();
  updateSeatPanels();
}

function compareShowdown() {
  const heroBest = evaluateBestHand([...state.hero.cards, ...state.board]);
  const villainBest = evaluateBestHand([...state.opponent.cards, ...state.board]);
  if (heroBest.score > villainBest.score) return { winner: state.hero, heroBest, villainBest, result: "hero" };
  if (villainBest.score > heroBest.score) return { winner: state.opponent, heroBest, villainBest, result: "villain" };
  return { winner: null, heroBest, villainBest, result: "tie" };
}

function showdown() {
  if (state.stage !== "river" || !state.roundComplete) return;
  state.revealOpponent = true;
  state.stage = "showdown";
  updateStageLabel();
  renderOpponentCards(false);
  const { winner, heroBest, villainBest, result } = compareShowdown();
  const handText = `${heroBest.name} vs ${villainBest.name}`;
  if (result === "hero") { winner.stack += state.pot; showResultBanner("당신 승리", `${handText} — 팟 ${formatChips(state.pot)} 획득`, "win"); setStatus(`당신이 승리했습니다. ${handText}`); updateOpponentMood(state.pot / STARTING_STACK * 0.15, 0); }
  else if (result === "villain") { winner.stack += state.pot; showResultBanner("상대 승리", `${handText} — 팟 ${formatChips(state.pot)} 획득`, "lose"); setStatus(`${state.opponent.name}가 승리했습니다. ${handText}`); updateOpponentMood(state.pot / STARTING_STACK * 0.25, 0); }
  else { splitPotOnTie(); showResultBanner("무승부", `${handText} — 팟을 나누었습니다`, null); setStatus(`무승부입니다. ${handText}`); }
  updateWalletDisplay(); updateSeatPanels(); updateControls(); clearTimeout(state.restartTimer); state.restartTimer = setTimeout(() => startHand(), HAND_RESTART_DELAY);
}

async function runOutBoardAndShowdown() {
  const token = state.handToken;
  while (state.stage !== "river") {
    if (token !== state.handToken) return;
    const ns = nextStreetName(state.stage);
    if (!ns) break;
    prepareStreet(ns);
    dealStreetCard(ns);
    renderHeroCards();
    renderOpponentCards(true);
    updateControls();
    await sleep(STREET_DELAY);
  }
  await sleep(SHOWDOWN_DELAY);
  if (token !== state.handToken) return;
  showdown();
}

function scheduleTurn() {
  clearTimeout(state.opponentTimer);
  if (state.stage === "idle" || state.roundComplete) return;
  updateControls();
  if (state.currentActor === "hero") { setStatus(state.currentBet > 0 ? "당신 차례입니다. 콜, 레이즈, 올인을 선택하세요." : "당신 차례입니다. 체크, 베팅, 올인이 가능합니다."); return; }
  setStatus(`${state.opponent.name}가 생각 중입니다.`);
  state.opponentTimer = setTimeout(async () => { if (state.stage === "idle" || state.roundComplete || state.currentActor !== "opponent") return; await sleep(ACTION_DELAY + Math.random() * 300); if (state.stage === "idle" || state.roundComplete || state.currentActor !== "opponent") return; const decision = chooseOpponentAction(); applyOpponentAction(decision.action, decision.amount); }, 60);
}

function dealHoleCards() { state.hero.cards = [drawCard(), drawCard()]; state.opponent.cards = [drawCard(), drawCard()]; }

function startHandBase() {
  clearTimeout(state.restartTimer);
  clearTimeout(state.flowTimer);
  clearTimeout(state.opponentTimer);
  state.handToken += 1;
  state.stage = "preflop";
  state.roundComplete = false;
  state.revealOpponent = false;
  state.pot = 0;
  state.board = new Array(5).fill(null);
  state.deck = buildDeck();
  shuffle(state.deck);
  resetPlayersForHand();
  clearActionToast();
  clearResultBanner();
  updatePotDisplay();
  updateStageLabel();
  renderBoard();
  updateSeatPanels();
}

async function startHand() {
  startHandBase();
  if (state.handCount === 0) state.buttonIsHero = Math.random() < 0.5; else state.buttonIsHero = !state.buttonIsHero;
  state.handCount += 1;
  dealHoleCards();
  renderHeroCards();
  renderOpponentCards(true);
  updateControls();
  setStatus("카드를 섞는 중입니다.");
  const token = state.handToken;
  await sleep(DEAL_DELAY);
  if (token !== state.handToken) return;
  postBlinds();
  updateStageLabel();
  renderHeroCards();
  renderOpponentCards(true);
  updateControls();
  setStatus(`${state.buttonIsHero ? "당신" : state.opponent.name}가 버튼입니다. 프리플랍이 시작됩니다.`);
  scheduleTurn();
}

function restartTableSoon() { clearTimeout(state.restartTimer); state.restartTimer = setTimeout(() => startHand(), 180); }

function heroActionText(action, amount = 0) { if (action === "fold") return { text: "당신 폴드", type: "fold" }; if (action === "call") return { text: amount > 0 ? `당신 콜 ${formatChips(amount)}` : "당신 체크", type: amount > 0 ? "call" : "check" }; if (action === "raise") return { text: `당신 레이즈 ${formatChips(amount)}`, type: "raise" }; if (action === "allin") return { text: `당신 올인 ${formatChips(amount)}`, type: "allin" }; return { text: "", type: "" }; }

function heroAction(action) {
  if (state.stage === "idle" || state.currentActor !== "hero" || state.roundComplete) return;
  const hero = state.hero;
  const toCall = currentToCall(hero);
  if (action === "fold") { hero.active = false; const info = heroActionText("fold"); setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); finishAction(); return; }
  if (action === "call") { const paid = applyPayment(hero, toCall); const info = heroActionText("call", paid); setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); advanceActor(); return; }
  if (action === "raise") {
    const raiseTo = state.currentBet === 0 ? Math.min(hero.stack + hero.committed, state.betAmount) : Math.min(hero.stack + hero.committed, Math.max(state.currentBet + state.betAmount, state.currentBet + state.blinds.big));
    if (raiseTo <= state.currentBet && state.currentBet > 0) { setStatus("레이즈 금액이 부족합니다."); return; }
    const paid = applyPayment(hero, raiseTo - hero.committed);
    state.currentBet = hero.committed;
    const info = heroActionText("raise", paid);
    setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); advanceActor(); return;
  }
  if (action === "allin") { const paid = applyPayment(hero, hero.stack); if (hero.committed > state.currentBet) state.currentBet = hero.committed; const info = heroActionText("allin", paid); setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); advanceActor(); }
}

function finishAction() {
  updateControls();
  renderHeroCards();
  renderOpponentCards(!state.revealOpponent);
  if (countActive() === 1) return endByFold(state.hero.active ? state.hero : state.opponent);
  if (anyAllIn() && state.stage !== "showdown") { state.roundComplete = true; setStatus("올인 상황입니다. 남은 카드를 자동으로 공개합니다."); clearTimeout(state.flowTimer); state.flowTimer = setTimeout(() => runOutBoardAndShowdown(), DEAL_DELAY); return; }
  if (state.currentActor === state.roundStarter && activePlayers().every((p) => p.allIn || p.committed >= state.currentBet)) {
    state.roundComplete = true;
    if (state.stage === "river") { setStatus("액션 종료. 자동으로 쇼다운합니다."); clearTimeout(state.flowTimer); state.flowTimer = setTimeout(() => showdown(), SHOWDOWN_DELAY); return; }
    const ns = nextStreetName(state.stage);
    setStatus("액션 종료. 다음 카드를 공개합니다.");
    clearTimeout(state.flowTimer);
    state.flowTimer = setTimeout(() => { if (state.stage === "idle") return; prepareStreet(ns); dealStreetCard(ns); renderHeroCards(); renderOpponentCards(true); updateControls(); scheduleTurn(); }, STREET_DELAY);
    return;
  }
  scheduleTurn();
}

function advanceActor() { state.currentActor = nextSeat(state.currentActor); finishAction(); }

function endByFold(winner) {
  winner.stack += state.pot;
  updateWalletDisplay(); updateSeatPanels();
  state.stage = "showdown"; state.roundComplete = true; updateStageLabel(); updateControls();
  showResultBanner(winner.isHero ? "당신 승리" : "상대 승리", `${winner.isHero ? "당신" : state.opponent.name}가 팟 ${formatChips(state.pot)}를 가져갑니다.`, winner.isHero ? "win" : "lose");
  setStatus(winner.isHero ? "당신이 이겼습니다." : `${state.opponent.name}가 이겼습니다.`);
  clearTimeout(state.restartTimer); state.restartTimer = setTimeout(() => startHand(), HAND_RESTART_DELAY);
}

function splitPotOnTie() { const half = Math.floor(state.pot / 2); const rem = state.pot - half * 2; state.hero.stack += half; state.opponent.stack += half; if (rem > 0) (state.buttonIsHero ? state.hero : state.opponent).stack += rem; updateWalletDisplay(); updateSeatPanels(); }

function compareShowdown() {
  const heroBest = evaluateBestHand([...state.hero.cards, ...state.board]);
  const villainBest = evaluateBestHand([...state.opponent.cards, ...state.board]);
  if (heroBest.score > villainBest.score) return { winner: state.hero, heroBest, villainBest, result: "hero" };
  if (villainBest.score > heroBest.score) return { winner: state.opponent, heroBest, villainBest, result: "villain" };
  return { winner: null, heroBest, villainBest, result: "tie" };
}

function showdown() {
  if (state.stage !== "river" || !state.roundComplete) return;
  state.revealOpponent = true;
  state.stage = "showdown";
  updateStageLabel();
  renderOpponentCards(false);
  const { winner, heroBest, villainBest, result } = compareShowdown();
  const handText = `${heroBest.name} vs ${villainBest.name}`;
  if (result === "hero") { winner.stack += state.pot; showResultBanner("당신 승리", `${handText} — 팟 ${formatChips(state.pot)} 획득`, "win"); setStatus(`당신이 승리했습니다. ${handText}`); updateOpponentMood(state.pot / STARTING_STACK * 0.15, 0); }
  else if (result === "villain") { winner.stack += state.pot; showResultBanner("상대 승리", `${handText} — 팟 ${formatChips(state.pot)} 획득`, "lose"); setStatus(`${state.opponent.name}가 승리했습니다. ${handText}`); updateOpponentMood(state.pot / STARTING_STACK * 0.25, 0); }
  else { splitPotOnTie(); showResultBanner("무승부", `${handText} — 팟을 나누었습니다`, null); setStatus(`무승부입니다. ${handText}`); }
  updateWalletDisplay(); updateSeatPanels(); updateControls(); clearTimeout(state.restartTimer); state.restartTimer = setTimeout(() => startHand(), HAND_RESTART_DELAY);
}

function villainAction(action, amount = 0) {
  const info = villainActionText(action, amount);
  setLine(ui.opponentAction, info.text, info.type);
  showActionToast(info.text, info.type);
}

function opponentBetAction(amount) {
  const actor = state.opponent;
  const toCall = currentToCall(actor);
  const target = Math.min(actor.stack + actor.committed, Math.max(amount, state.currentBet + state.blinds.big));
  const paid = applyPayment(actor, target - actor.committed);
  state.currentBet = actor.committed;
  const infoType = toCall > 0 ? "raise" : "bet";
  villainAction(infoType, paid);
  updateOpponentMood(0, 0.08);
  advanceActor();
}

function applyOpponentAction(action, amount = 0) {
  const actor = state.opponent;
  const toCall = currentToCall(actor);
  if (action === "fold") { actor.active = false; villainAction("fold"); finishAction(); return; }
  if (action === "call") { const paid = applyPayment(actor, toCall); villainAction(toCall > 0 ? "call" : "call", paid); updateOpponentMood(0, paid > 0 ? 0.05 : 0.01); advanceActor(); return; }
  if (action === "raise") { opponentBetAction(amount); return; }
  if (action === "allin") { const paid = applyPayment(actor, actor.stack); if (actor.committed > state.currentBet) state.currentBet = actor.committed; villainAction("allin", paid); updateOpponentMood(0, 0.1); advanceActor(); }
}

function chooseOpponentAction() {
  const actor = state.opponent;
  const toCall = currentToCall(actor);
  const iterations = state.stage === "preflop" ? 60 : 90;
  const equity = estimateEquityVsRandom(actor.cards, state.board, iterations);
  const draw = calculateDrawPotential(actor.cards, state.board);
  const texture = boardTexture(state.board);
  const bias = villainPersonalityBias();
  const potOdds = toCall > 0 ? toCall / (state.pot + toCall) : 0;
  const made = evaluateKnownStrength(actor.cards, state.board);
  const madeBonus = typeof made === "number" ? made / 8 : 0;
  const adjusted = clamp(equity * 0.58 + draw * 0.18 + texture * 0.08 + madeBonus * 0.16 + (Math.random() - 0.5) * 0.14 + (bias.creativity - 0.5) * 0.08 + bias.aggression * 0.08 - bias.caution * 0.05, 0, 1);

  if (toCall === 0) {
    const attack = clamp(0.12 + bias.aggression * 0.38 + bias.bluff * 0.22 + texture * 0.1, 0, 0.75);
    if (adjusted > 0.72 && Math.random() < attack) return { action: "raise", amount: opponentBetSizing(equity, 0) };
    if (adjusted > 0.52 && Math.random() < attack) return { action: "raise", amount: opponentBetSizing(equity, 0) };
    if (adjusted < 0.18 && Math.random() < bias.bluff * 0.85) return { action: "raise", amount: opponentBetSizing(equity, 0) };
    return { action: "call", amount: 0 };
  }

  const strong = adjusted > Math.max(0.68, potOdds + 0.18);
  const okayCall = adjusted >= potOdds - 0.04;
  const bluffRaise = adjusted < 0.32 && Math.random() < bias.bluff * 0.75 && toCall / Math.max(1, actor.stack) < 0.22;
  if (strong && actor.stack > toCall) return Math.random() < bias.aggression * 0.68 ? { action: "raise", amount: opponentBetSizing(equity, toCall) } : { action: "call", amount: toCall };
  if (bluffRaise) return { action: "raise", amount: opponentBetSizing(equity, toCall) };
  if (okayCall) return adjusted > 0.62 && Math.random() < bias.aggression * 0.35 ? { action: "raise", amount: opponentBetSizing(equity, toCall) } : { action: "call", amount: toCall };
  if (adjusted < 0.24) return { action: "fold", amount: 0 };
  return Math.random() < 0.25 + bias.creativity * 0.2 ? { action: "call", amount: toCall } : { action: "fold", amount: 0 };
}

async function runOutBoardAndShowdown() {
  const token = state.handToken;
  while (state.stage !== "river") {
    if (token !== state.handToken) return;
    const ns = nextStreetName(state.stage);
    if (!ns) break;
    prepareStreet(ns);
    dealStreetCard(ns);
    renderHeroCards();
    renderOpponentCards(true);
    updateControls();
    await sleep(STREET_DELAY);
  }
  await sleep(SHOWDOWN_DELAY);
  if (token !== state.handToken) return;
  showdown();
}

function scheduleTurn() {
  clearTimeout(state.opponentTimer);
  if (state.stage === "idle" || state.roundComplete) return;
  updateControls();
  if (state.currentActor === "hero") { setStatus(state.currentBet > 0 ? "당신 차례입니다. 콜, 레이즈, 올인을 선택하세요." : "당신 차례입니다. 체크, 베팅, 올인이 가능합니다."); return; }
  setStatus(`${state.opponent.name}가 생각 중입니다.`);
  state.opponentTimer = setTimeout(async () => {
    if (state.stage === "idle" || state.roundComplete || state.currentActor !== "opponent") return;
    await sleep(ACTION_DELAY + Math.random() * 300);
    if (state.stage === "idle" || state.roundComplete || state.currentActor !== "opponent") return;
    const decision = chooseOpponentAction();
    applyOpponentAction(decision.action, decision.amount);
  }, 60);
}

function finishAction() {
  updateControls();
  renderHeroCards();
  renderOpponentCards(!state.revealOpponent);
  if (countActive() === 1) return endByFold(state.hero.active ? state.hero : state.opponent);
  if (anyAllIn() && state.stage !== "showdown") {
    state.roundComplete = true;
    setStatus("올인 상황입니다. 남은 카드를 자동으로 공개합니다.");
    clearTimeout(state.flowTimer);
    state.flowTimer = setTimeout(() => runOutBoardAndShowdown(), DEAL_DELAY);
    return;
  }
  if (state.currentActor === state.roundStarter && activePlayers().every((p) => p.allIn || p.committed >= state.currentBet)) {
    state.roundComplete = true;
    if (state.stage === "river") {
      setStatus("액션 종료. 자동으로 쇼다운합니다.");
      clearTimeout(state.flowTimer);
      state.flowTimer = setTimeout(() => showdown(), SHOWDOWN_DELAY);
      return;
    }
    const ns = nextStreetName(state.stage);
    setStatus("액션 종료. 다음 카드를 공개합니다.");
    clearTimeout(state.flowTimer);
    state.flowTimer = setTimeout(() => {
      if (state.stage === "idle") return;
      prepareStreet(ns);
      dealStreetCard(ns);
      renderHeroCards();
      renderOpponentCards(true);
      updateControls();
      scheduleTurn();
    }, STREET_DELAY);
    return;
  }
  scheduleTurn();
}

function heroActionHandler(action) {
  if (state.stage === "idle" || state.currentActor !== "hero" || state.roundComplete) return;
  const hero = state.hero;
  const toCall = currentToCall(hero);
  if (action === "fold") { hero.active = false; const info = heroActionText("fold"); setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); finishAction(); return; }
  if (action === "call") { const paid = applyPayment(hero, toCall); const info = heroActionText("call", paid); setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); advanceActor(); return; }
  if (action === "raise") {
    const raiseTo = state.currentBet === 0 ? Math.min(hero.stack + hero.committed, state.betAmount) : Math.min(hero.stack + hero.committed, Math.max(state.currentBet + state.betAmount, state.currentBet + state.blinds.big));
    if (raiseTo <= state.currentBet && state.currentBet > 0) { setStatus("레이즈 금액이 부족합니다."); return; }
    const paid = applyPayment(hero, raiseTo - hero.committed);
    state.currentBet = hero.committed;
    const info = heroActionText("raise", paid);
    setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); advanceActor(); return;
  }
  if (action === "allin") { const paid = applyPayment(hero, hero.stack); if (hero.committed > state.currentBet) state.currentBet = hero.committed; const info = heroActionText("allin", paid); setLine(ui.heroAction, info.text, info.type); showActionToast(info.text, info.type); advanceActor(); }
}

function handleHandRestart() { clearTimeout(state.restartTimer); state.restartTimer = setTimeout(() => startHand(), HAND_RESTART_DELAY); }

function endByFold(winner) {
  winner.stack += state.pot;
  updateWalletDisplay();
  updateSeatPanels();
  state.stage = "showdown";
  state.roundComplete = true;
  updateStageLabel();
  updateControls();
  showResultBanner(winner.isHero ? "당신 승리" : "상대 승리", `${winner.isHero ? "당신" : state.opponent.name}가 팟 ${formatChips(state.pot)}를 가져갑니다.`, winner.isHero ? "win" : "lose");
  setStatus(winner.isHero ? "당신이 이겼습니다." : `${state.opponent.name}가 이겼습니다.`);
  handleHandRestart();
}

function compareShowdown() {
  const heroBest = evaluateBestHand([...state.hero.cards, ...state.board]);
  const villainBest = evaluateBestHand([...state.opponent.cards, ...state.board]);
  if (heroBest.score > villainBest.score) return { winner: state.hero, heroBest, villainBest, result: "hero" };
  if (villainBest.score > heroBest.score) return { winner: state.opponent, heroBest, villainBest, result: "villain" };
  return { winner: null, heroBest, villainBest, result: "tie" };
}

function splitPotOnTie() {
  const half = Math.floor(state.pot / 2);
  const rem = state.pot - half * 2;
  state.hero.stack += half;
  state.opponent.stack += half;
  if (rem > 0) (state.buttonIsHero ? state.hero : state.opponent).stack += rem;
  updateWalletDisplay();
  updateSeatPanels();
}

function showdown() {
  if (state.stage !== "river" || !state.roundComplete) return;
  state.revealOpponent = true;
  state.stage = "showdown";
  updateStageLabel();
  renderOpponentCards(false);
  const { winner, heroBest, villainBest, result } = compareShowdown();
  const handText = `${heroBest.name} vs ${villainBest.name}`;
  if (result === "hero") { winner.stack += state.pot; showResultBanner("당신 승리", `${handText} — 팟 ${formatChips(state.pot)} 획득`, "win"); setStatus(`당신이 승리했습니다. ${handText}`); updateOpponentMood(state.pot / STARTING_STACK * 0.15, 0); }
  else if (result === "villain") { winner.stack += state.pot; showResultBanner("상대 승리", `${handText} — 팟 ${formatChips(state.pot)} 획득`, "lose"); setStatus(`${state.opponent.name}가 승리했습니다. ${handText}`); updateOpponentMood(state.pot / STARTING_STACK * 0.25, 0); }
  else { splitPotOnTie(); showResultBanner("무승부", `${handText} — 팟을 나누었습니다`, null); setStatus(`무승부입니다. ${handText}`); }
  updateWalletDisplay();
  updateSeatPanels();
  updateControls();
  handleHandRestart();
}

function restartTableSoon() { clearTimeout(state.restartTimer); state.restartTimer = setTimeout(() => startHand(), 180); }

async function startHand() {
  clearTimeout(state.restartTimer);
  clearTimeout(state.flowTimer);
  clearTimeout(state.opponentTimer);
  state.handToken += 1;
  const token = state.handToken;
  state.stage = "preflop";
  state.roundComplete = false;
  state.revealOpponent = false;
  state.pot = 0;
  state.board = new Array(5).fill(null);
  state.deck = buildDeck();
  shuffle(state.deck);
  resetPlayersForHand();
  clearActionToast();
  clearResultBanner();
  updatePotDisplay();
  updateStageLabel();
  renderBoard();
  updateSeatPanels();

  state.buttonIsHero = state.handCount === 0 ? Math.random() < 0.5 : !state.buttonIsHero;
  state.handCount += 1;
  state.hero.cards = [drawCard(), drawCard()];
  state.opponent.cards = [drawCard(), drawCard()];
  renderHeroCards();
  renderOpponentCards(true);
  updateControls();
  setStatus("카드를 섞는 중입니다.");

  await sleep(DEAL_DELAY);
  if (token !== state.handToken) return;
  postBlinds();
  updateStageLabel();
  renderHeroCards();
  renderOpponentCards(true);
  updateControls();
  setStatus(`${state.buttonIsHero ? "당신" : state.opponent.name}가 버튼입니다. 프리플랍이 시작됩니다.`);
  scheduleTurn();
}

function attachListeners() {
  ui.foldButton.addEventListener("click", () => heroActionHandler("fold"));
  ui.callButton.addEventListener("click", () => heroActionHandler("call"));
  ui.raiseButton.addEventListener("click", () => heroActionHandler("raise"));
  ui.allInButton.addEventListener("click", () => heroActionHandler("allin"));
  document.querySelectorAll(".chip").forEach((button) => button.addEventListener("click", () => setBetAmount(parseInt(button.dataset.chip, 10))));
  ui.betInput.addEventListener("input", (event) => { const value = parseInt(event.target.value, 10); if (!Number.isNaN(value)) setBetAmount(value); });
  ui.openOpponentPicker.addEventListener("click", openOpponentPicker);
  ui.closeOpponentPicker.addEventListener("click", closeOpponentPicker);
  ui.sheetCloseButton.addEventListener("click", closeOpponentPicker);
  ui.opponentSheet.addEventListener("click", (event) => { if (event.target === ui.opponentSheet || event.target === ui.closeOpponentPicker) closeOpponentPicker(); });
  ui.randomOpponentMode.addEventListener("click", () => { state.opponentMode = "random"; state.selectedOpponentId = null; syncOpponentModeButtons(); buildOpponentFromSelection(); closeOpponentPicker(); restartTableSoon(); });
  ui.manualOpponentMode.addEventListener("click", () => { state.opponentMode = "manual"; if (!state.selectedOpponentId) state.selectedOpponentId = OPPONENTS[0].id; syncOpponentModeButtons(); renderOpponentGrid(); });
}

function initBoard() { ui.boardCards.innerHTML = ""; for (let i = 0; i < 5; i += 1) { const card = createCardElement(); boardCardEls.push(card); ui.boardCards.append(card); } }
function initHeroCards() { ui.heroCards.innerHTML = ""; for (let i = 0; i < 2; i += 1) { const card = createCardElement(); heroCardEls.push(card); ui.heroCards.append(card); } }

function initState() {
  state.hero = createPlayer("나", true);
  state.opponentMode = "random";
  state.selectedOpponentId = null;
  state.stage = "idle";
  state.roundComplete = true;
  state.buttonIsHero = Math.random() < 0.5;
  state.handCount = 0;
  state.handToken = 0;
  state.betAmount = 50;
  state.blinds = { ...DEFAULT_BLINDS };
  state.revealOpponent = false;
  state.pot = 0;
  state.board = new Array(5).fill(null);
  state.deck = [];
  state.currentBet = 0;
  state.currentActor = null;
  state.roundStarter = null;
  state.toastTimer = null;
  state.flowTimer = null;
  state.restartTimer = null;
  state.opponentTimer = null;
  buildOpponentFromSelection();
  updateWalletDisplay();
  updatePotDisplay();
  updateBlindLabel();
  setBetAmount(state.betAmount);
  syncOpponentModeButtons();
}

function init() {
  initBoard();
  initHeroCards();
  initState();
  attachListeners();
  renderOpponentGrid();
  updateSeatPanels();
  renderBoard();
  renderHeroCards();
  renderOpponentCards(true);
  updateControls();
  setStatus("상대를 정하면 자동으로 핸드가 시작됩니다.");
  startHand();
}

document.addEventListener("DOMContentLoaded", init);
