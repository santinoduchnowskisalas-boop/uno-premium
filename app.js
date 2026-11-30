const socket = io();
const $ = id => document.getElementById(id);
let roomCode = "";
let state = null;
let pendingWildIndex = null;

function name() { return $("name").value.trim() || "Jugador"; }
function showGame() { $("lobby").classList.add("hidden"); $("game").classList.remove("hidden"); }
function showError(msg) { $("lobbyMsg").textContent = msg; $("status").textContent = msg; }
$("create").onclick = () => socket.emit("createRoom", { name: name() });
$("join").onclick = () => socket.emit("joinRoom", { code: $("roomCode").value, name: name() });
$("start").onclick = () => socket.emit("startGame");
$("draw").onclick = () => socket.emit("drawCard");
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(roomCode); $("copy").textContent = "¡Copiado!"; }
  catch { $("copy").textContent = roomCode; }
};
socket.on("joined", data => { roomCode = data.code; $("codeText").textContent = roomCode; showGame(); });
socket.on("errorMessage", showError);
socket.on("connect_error", () => showError("No se pudo conectar al servidor. Revisá que esté iniciado."));

function label(card) {
  return ({draw2:"+2",draw4:"+4",skip:"SALTA",reverse:"REV",wild:"COMODÍN"})[card.value] || card.value;
}
function colorClass(card) { return card.color === "wild" ? "wild" : card.color; }
function render() {
  if (!state) return;
  $("codeText").textContent = state.code;
  $("turnText").textContent = state.turnName || "—";
  $("pending").textContent = state.pendingDraw ? `ACUMULADO: +${state.pendingDraw}` : "";
  $("status").textContent = state.message || "";
  $("players").innerHTML = state.players.map(p =>
    `<div class="player ${p.id === state.turnId ? "active" : ""}">${escapeHtml(p.name)}${p.isYou ? " (vos)" : ""}<small>${p.count} cartas</small></div>`
  ).join("");
  const top = $("topCard");
  top.className = `uno-card big ${colorClass(state.top)}`;
  top.textContent = label(state.top);
  $("handCount").textContent = `${state.hand.length} cartas`;
  $("start").classList.toggle("hidden", state.started);
  $("draw").disabled = !state.started || state.winner || state.turnId !== socket.id;
  $("hand").innerHTML = "";
  state.hand.forEach((card, i) => {
    const b = document.createElement("button");
    b.className = `handcard ${colorClass(card)}`;
    b.textContent = label(card);
    b.title = `${card.color} ${card.value}`;
    b.disabled = !state.started || state.winner || state.turnId !== socket.id;
    b.onclick = () => {
      if (card.color === "wild") {
        pendingWildIndex = i;
        $("colorModal").classList.remove("hidden");
      } else socket.emit("playCard", { index: i });
    };
    $("hand").appendChild(b);
  });
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
document.querySelectorAll("[data-color]").forEach(b => b.onclick = () => {
  if (pendingWildIndex !== null) socket.emit("playCard", { index: pendingWildIndex, color: b.dataset.color });
  pendingWildIndex = null;
  $("colorModal").classList.add("hidden");
});
$("colorModal").onclick = e => { if (e.target.id === "colorModal") $("colorModal").classList.add("hidden"); };
socket.on("state", s => { state = s; render(); });
