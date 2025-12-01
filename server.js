const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

// Middlewares
app.use(cors());
app.use(express.json());

// Usuários simulados (pode migrar para MongoDB no futuro)
const USUARIOS = [
  { usuario: "admin", senha: "1234" },
  { usuario: "juvenalchalale", senha: "speedcuber0" }
];

// Estado inicial do robô
let estadoAtual = {
  residuos: 4,
  area: 3,
  bateria: 76,
  tempo: "5min",
  latitude: -8.90241,
  longitude: 13.36394,
  videoURL: "http://192.168.103.237/stream"
};

// Variáveis de controle
let inicioMissao = null;
let ultimaLatitude = estadoAtual.latitude;
let ultimaLongitude = estadoAtual.longitude;

/**
 * Calcula a distância entre dois pontos geográficos usando a fórmula de Haversine.
 */
function calcularDistancia(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const toRad = deg => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Rota de login
app.post("/api/login", (req, res) => {
  const { usuario, senha } = req.body;
  const valido = USUARIOS.find(u => u.usuario === usuario && u.senha === senha);

  if (valido) {
    return res.json({ sucesso: true, mensagem: "Login efetuado com sucesso" });
  }

  return res.status(401).json({ sucesso: false, mensagem: "Usuário ou senha inválidos" });
});

// Rota para atualizar estado do robô
app.post("/api/atualizar", (req, res) => {
  const { residuos, bateria, latitude, longitude, coleta } = req.body;

  if (!inicioMissao) inicioMissao = Date.now();
  if (coleta) estadoAtual.residuos += 1;

  const distancia = calcularDistancia(ultimaLatitude, ultimaLongitude, latitude, longitude);
  estadoAtual.area += parseFloat((distancia * 1.2).toFixed(2)); // Fator de cobertura

  ultimaLatitude = latitude;
  ultimaLongitude = longitude;

  estadoAtual.latitude = latitude;
  estadoAtual.longitude = longitude;
  estadoAtual.bateria = bateria;

  const tempoSegundos = Math.floor((Date.now() - inicioMissao) / 1000);
  estadoAtual.tempo = `${Math.floor(tempoSegundos / 60)}m ${tempoSegundos % 60}s`;

  // 🔴 Emite atualização em tempo real para todos os clientes conectados
  io.emit("estadoAtualizado", estadoAtual);

  return res.json({ status: "Estável", estadoAtual });
});

// Rota para obter estado atual
app.get("/api/estado", (req, res) => {
  res.json(estadoAtual);
});

// Conexão via WebSocket
io.on("connection", (socket) => {
  console.log("🟢 Novo cliente conectado via WebSocket");
  socket.emit("estadoAtualizado", estadoAtual); // envia estado inicial

  socket.on("disconnect", () => {
    console.log("🔴 Cliente desconectado");
  });
});

// Inicialização do servidor
server.listen(3000, () => {
  console.log("🚀 Servidor rodando em http://localhost:3000");
});
