const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

const rooms = new Map();
const COLORS = ["red", "yellow", "green", "blue"];
const MAX_PLAYERS = 10;

function code() {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}
function makeDeck() {
  const deck = [];
  for (const color of COLORS) {
    deck.push({ color, value: "0" });
    for (let n = 1; n <= 9; n++) {
      deck.push({ color, value: String(n) }, { color, value: String(n) });
    }
    for (const value of ["skip", "reverse", "draw2"]) {
      deck.push({ color, value }, { color, value });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ color: "wild", value: "wild" });
    deck.push({ color: "wild", value: "draw4" });
  }
  return shuffle(deck);
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function drawCards(room, player, count) {
  for (let i = 0; i < count; i++) {
    if (!room.deck.length) {
      const top = room.discard.pop();
      room.deck = shuffle(room.discard);
      room.discard = [top];
    }
    if (room.deck.length) player.hand.push(room.deck.pop());
  }
}
function current(room) {
  return room.players[room.turnIndex];
}
function nextIndex(room, steps = 1) {
  return (room.turnIndex + room.direction * steps + room.players.length * 2) % room.players.length;
}
function isStack(card) {
  return card.value === "draw2" || card.value === "draw4";
}
function canPlay(room, card) {
  const top = room.discard[room.discard.length - 1];
  if (room.pendingDraw > 0) return isStack(card); // house rule: +2 and +4 can stack on either
  return card.color === "wild" || card.color === room.activeColor || card.value === top.value;
}
function publicState(room, socketId) {
  return {
    code: room.code,
    players: room.players.map(p => ({
      id: p.id, name: p.name, count: p.hand.length,
      isYou: p.id === socketId
    })),
    hand: room.players.find(p => p.id === socketId)?.hand || [],
    top: room.discard[room.discard.length - 1],
    activeColor: room.activeColor,
    turnId: current(room)?.id,
    turnName: current(room)?.name,
    direction: room.direction,
    pendingDraw: room.pendingDraw,
    message: room.message,
    started: room.started,
    winner: room.winner || null
  };
}
function emitRoom(room) {
  for (const p of room.players) io.to(p.id).emit("state", publicState(room, p.id));
}
function removePlayer(socket) {
  for (const room of rooms.values()) {
    const idx = room.players.findIndex(p => p.id === socket.id);
    if (idx === -1) continue;
    room.players.splice(idx, 1);
    socket.leave(room.code);
    if (room.players.length === 0) {
      rooms.delete(room.code);
      return;
    }
    if (room.turnIndex >= room.players.length) room.turnIndex = 0;
    if (room.started && room.players.length < 2) {
      room.started = false;
      room.message = "Faltan jugadores para seguir. Esperando...";
    } else {
      room.message = "Un jugador salió de la sala.";
    }
    emitRoom(room);
    return;
  }
}
io.on("connection", socket => {
  socket.on("createRoom", ({ name }) => {
    name = String(name || "Jugador").trim().slice(0, 16) || "Jugador";
    let c = code();
    while (rooms.has(c)) c = code();
    const room = { code: c, players: [{ id: socket.id, name, hand: [] }],
      deck: [], discard: [], turnIndex: 0, direction: 1, activeColor: null,
      pendingDraw: 0, started: false, winner: null, message: "Esperando jugadores..." };
    rooms.set(c, room);
    socket.join(c);
    socket.emit("joined", { code: c });
    emitRoom(room);
  });

  socket.on("joinRoom", ({ code: c, name }) => {
    c = String(c || "").trim().toUpperCase();
    name = String(name || "Jugador").trim().slice(0, 16) || "Jugador";
    const room = rooms.get(c);
    if (!room) return socket.emit("errorMessage", "No existe esa sala. Revisá el código.");
    if (room.started) return socket.emit("errorMessage", "La partida ya empezó.");
    if (room.players.length >= MAX_PLAYERS) return socket.emit("errorMessage", "La sala está llena (máximo 10).");
    if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase()))
      name += Math.floor(Math.random() * 90 + 10);
    room.players.push({ id: socket.id, name, hand: [] });
    socket.join(c);
    socket.emit("joined", { code: c });
    room.message = `${name} se unió a la sala.`;
    emitRoom(room);
  });

  socket.on("startGame", () => {
    const room = [...rooms.values()].find(r => r.players.some(p => p.id === socket.id));
    if (!room || room.started) return;
    if (room.players.length < 2) return socket.emit("errorMessage", "Necesitan al menos 2 jugadores.");
    room.deck = makeDeck();
    room.discard = [];
    room.players.forEach(p => { p.hand = []; drawCards(room, p, 7); });
    let first = room.deck.pop();
    while (first.value === "draw4" || first.value === "wild" || first.value === "draw2" || first.value === "skip" || first.value === "reverse") {
      room.deck.unshift(first);
      first = room.deck.pop();
    }
    room.discard.push(first);
    room.activeColor = first.color;
    room.turnIndex = 0;
    room.direction = 1;
    room.pendingDraw = 0;
    room.started = true;
    room.winner = null;
    room.message = "¡Que empiece la partida!";
    emitRoom(room);
  });

  socket.on("playCard", ({ index, color }) => {
    const room = [...rooms.values()].find(r => r.players.some(p => p.id === socket.id));
    if (!room || !room.started || room.winner) return;
    const player = current(room);
    if (!player || player.id !== socket.id) return socket.emit("errorMessage", "Todavía no es tu turno.");
    const card = player.hand[Number(index)];
    if (!card || !canPlay(room, card)) return socket.emit("errorMessage", "No podés tirar esa carta ahora.");
    if (card.value === "draw4" && room.pendingDraw === 0) {
      // Simple house rule: +4 is playable whenever it's your turn.
    }
    player.hand.splice(Number(index), 1);
    room.discard.push(card);
    if (card.color === "wild") {
      if (!COLORS.includes(color)) return socket.emit("errorMessage", "Elegí un color válido.");
      room.activeColor = color;
    } else {
      room.activeColor = card.color;
    }
    room.message = `${player.name} jugó ${card.value === "draw2" ? "+2" : card.value === "draw4" ? "+4" : card.value === "skip" ? "Salta" : card.value === "reverse" ? "Reversa" : card.value === "wild" ? "Comodín" : card.value}.`;
    if (card.value === "draw2") {
      room.pendingDraw += 2;
      room.turnIndex = nextIndex(room);
    } else if (card.value === "draw4") {
      room.pendingDraw += 4;
      room.turnIndex = nextIndex(room);
    } else if (card.value === "skip") {
      room.turnIndex = nextIndex(room, 2);
    } else if (card.value === "reverse") {
      room.direction *= -1;
      room.turnIndex = nextIndex(room);
    } else {
      room.turnIndex = nextIndex(room);
    }
    if (player.hand.length === 0) {
      room.winner = player.name;
      room.message = `${player.name} ganó la partida. ¡Bien jugado!`;
    }
    emitRoom(room);
  });

  socket.on("drawCard", () => {
    const room = [...rooms.values()].find(r => r.players.some(p => p.id === socket.id));
    if (!room || !room.started || room.winner) return;
    const player = current(room);
    if (!player || player.id !== socket.id) return socket.emit("errorMessage", "Todavía no es tu turno.");
    const amount = room.pendingDraw > 0 ? room.pendingDraw : 1;
    drawCards(room, player, amount);
    room.message = room.pendingDraw > 0
      ? `${player.name} tomó ${amount} cartas y pierde el turno.`
      : `${player.name} tomó una carta.`;
    room.pendingDraw = 0;
    room.turnIndex = nextIndex(room);
    emitRoom(room);
  });

  socket.on("disconnect", () => removePlayer(socket));
});

server.listen(PORT, "0.0.0.0", () => console.log(`UNO Online listo en puerto ${PORT}`));
