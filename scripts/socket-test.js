const { io } = require("socket.io-client");

const socket = io("http://localhost:5000", {
  reconnection: false,
  timeout: 5000,
});

socket.on("connect", () => {
  console.log("Connected successfully!");
  console.log("Socket ID:", socket.id);
});

socket.on("notification", (data) => {
  console.log("Notification received from backend:");
  console.log(data);

  socket.disconnect();
});

socket.on("disconnect", (reason) => {
  console.log("Disconnected:", reason);
});

socket.on("connect_error", (error) => {
  console.error("Connection failed:", error.message);
  process.exitCode = 1;
});