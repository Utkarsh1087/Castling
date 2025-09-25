const express = require("express");
const socket = require("socket.io");
const http = require("http");
const { Chess } = require("chess.js");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = socket(server);

app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

let chess = new Chess();
let players = {};
// No need for currentPlayer variable, use chess.turn() directly

app.get("/", (req, res) => {
  res.render("index", { title: "Chess Game" });
});

io.on("connection", (socket) => {
  console.log("New client connected:", socket.id);

  // Assign roles
  if (!players.white) {
    players.white = socket.id;
    socket.emit("playerRole", "w");
  } else if (!players.black) {
    players.black = socket.id;
    socket.emit("playerRole", "b");
  } else {
    socket.emit("spectatorRole");
  }

  // Send current board state to new user
  socket.emit("boardState", chess.fen());

  socket.on("disconnect", () => {
    if (socket.id === players.white) {
      delete players.white;
      console.log("White player disconnected");
    } else if (socket.id === players.black) {
      delete players.black;
      console.log("Black player disconnected");
    }
  });

  socket.on("move", (move) => {
    try {
      // Validate player move turn
      if (chess.turn() === "w" && socket.id !== players.white) return;
      if (chess.turn() === "b" && socket.id !== players.black) return;

      // Try to make the move
      const result = chess.move(move);

      if (result) {
        // Broadcast move and updated board state to all clients
        io.emit("move", move);
        io.emit("boardState", chess.fen());

        // Check game status
        if (chess.game_over()) {
          let statusMsg = "Game over: ";
          if (chess.in_checkmate()) statusMsg += "Checkmate!";
          else if (chess.in_stalemate()) statusMsg += "Stalemate!";
          else if (chess.in_draw()) statusMsg += "Draw!";
          else if (chess.in_threefold_repetition())
            statusMsg += "Threefold repetition!";
          else statusMsg += "Game ended.";
          io.emit("gameOver", statusMsg);
          // Optionally reset the game or do something else here
        }
      } else {
        socket.emit("invalidMove", move);
      }
    } catch (err) {
      console.log("Invalid move error:", err);
      socket.emit("invalidMove", move);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
