const socket = io();
const chess = new Chess();
const boardElement = document.querySelector(".chessboard");

let draggedPiece = null;
let sourceSquare = null;
let playerRole = null;

const renderBoard = () => {
  const board = chess.board();
  boardElement.innerHTML = "";

  if (playerRole === "b") {
    boardElement.classList.add("flipped");
  } else {
    boardElement.classList.remove("flipped");
  }

  const rows = playerRole === "b" ? [...board].reverse() : board;

  rows.forEach((row, rowIndex) => {
    const actualRow = playerRole === "b" ? 7 - rowIndex : rowIndex;
    const cols = playerRole === "b" ? [...row].reverse() : row;

    cols.forEach((square, colIndex) => {
      const actualCol = playerRole === "b" ? 7 - colIndex : colIndex;

      const squareElement = document.createElement("div");
      squareElement.classList.add(
        "square",
        (actualRow + actualCol) % 2 === 0 ? "light" : "dark"
      );
      squareElement.dataset.row = actualRow;
      squareElement.dataset.col = actualCol;

      if (square) {
        const pieceElement = document.createElement("div");
        pieceElement.classList.add(
          "piece",
          square.color === "w" ? "white" : "black"
        );
        pieceElement.innerText = getPieceUnicode(square);
        // Draggable only if player owns the piece and it's their turn
        pieceElement.draggable =
          playerRole === square.color && chess.turn() === square.color;

        pieceElement.addEventListener("dragstart", (e) => {
          if (!pieceElement.draggable) {
            e.preventDefault();
            return;
          }
          draggedPiece = pieceElement;
          sourceSquare = { row: actualRow, col: actualCol };
          pieceElement.classList.add("dragging");
          e.dataTransfer.setData("text/plain", "");
        });

        pieceElement.addEventListener("dragend", (e) => {
          draggedPiece = null;
          sourceSquare = null;
          pieceElement.classList.remove("dragging");
        });

        squareElement.appendChild(pieceElement);
      }

      squareElement.addEventListener("dragover", (e) => {
        e.preventDefault();
      });

      squareElement.addEventListener("drop", (e) => {
        e.preventDefault();
        if (draggedPiece && sourceSquare) {
          const targetSquare = {
            row: parseInt(squareElement.dataset.row),
            col: parseInt(squareElement.dataset.col),
          };
          handleMove(sourceSquare, targetSquare);
        }
      });

      boardElement.appendChild(squareElement);
    });
  });
};

const handleMove = (source, target) => {
  // Build move in chess.js notation
  const move = {
    from: `${String.fromCharCode(97 + source.col)}${8 - source.row}`,
    to: `${String.fromCharCode(97 + target.col)}${8 - target.row}`,
    promotion: "q", // auto promote to queen (can be improved)
  };

  // Only allow move if it's player's turn
  if (playerRole !== chess.turn()) {
    alert("Not your turn!");
    return;
  }

  // Try move locally first to give immediate feedback
  const result = chess.move(move);

  if (result) {
    renderBoard();
    socket.emit("move", move);
  } else {
    alert("Invalid move");
    renderBoard();
  }
};

const getPieceUnicode = (piece) => {
  const unicodePieces = {
    K: "♔",
    Q: "♕",
    R: "♖",
    B: "♗",
    N: "♘",
    P: "♙",
    k: "♚",
    q: "♛",
    r: "♜",
    b: "♝",
    n: "♞",
    p: "♟",
  };
  return unicodePieces[piece.color === "w" ? piece.type.toUpperCase() : piece.type];
};

// Socket events

socket.on("playerRole", (role) => {
  playerRole = role;
  alert(`You are player: ${role === "w" ? "White" : "Black"}`);
  renderBoard();
});

socket.on("spectatorRole", () => {
  playerRole = null;
  alert("You are a spectator");
  renderBoard();
});

socket.on("boardState", (fen) => {
  chess.load(fen);
  renderBoard();
});

socket.on("move", (move) => {
  // Move already validated on server, update locally
  chess.move(move);
  renderBoard();
});

socket.on("invalidMove", (move) => {
  alert("Invalid move attempted!");
  renderBoard();
});


socket.on("gameOver", (message) => {
  alert(message);
  // Optionally reset game here or disable board
});

renderBoard();
