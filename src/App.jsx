
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const SERVER_URL = "https://padel-retro-1.onrender.com";

export default function App() {
  const canvasRef = useRef(null);
  const socketRef = useRef(null);
  const joystickRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [inputCode, setInputCode] = useState("");
  const [players, setPlayers] = useState([]);
  const [ball, setBall] = useState({
    x: 300, y: 300, z: 15, moving: false, bounces: 0
  });
  const [score, setScore] = useState([0, 0]);
  const [started, setStarted] = useState(false);
  const [notice, setNotice] = useState("Conectando al servidor...");
  const [hitting, setHitting] = useState(false);

  useEffect(() => {
    const socket = io(SERVER_URL);
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      setNotice("¡Conectado! A jugar.");
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setNotice("Conexión perdida. Reconectando...");
    });

    socket.on("connect_error", () => {
      setConnected(false);
      setNotice("No se puede conectar con el servidor.");
    });

    socket.on("room-updated", data => {
      if (!data) return;
      if (data.code) setRoomCode(String(data.code));
      if (data.players) setPlayers(data.players);
      if (data.started !== undefined) setStarted(data.started);
    });

    socket.on("game-start", () => {
      setStarted(true);
      setNotice("¡Partida iniciada!");
    });

    socket.on("game-state", data => {
      if (!data) return;
      if (data.players) setPlayers(data.players);
      if (data.ball) setBall(data.ball);
      if (data.score) setScore(data.score);
    });

    socket.on("point-scored", data => {
      if (data.score) setScore(data.score);
      setNotice(
        data.team === "blue"
          ? "¡PUNTO PARA AZUL!"
          : "¡PUNTO PARA ROJO!"
      );
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // PERSPECTIVA CORREGIDA:
  // x=955 queda abajo, cerca de nuestra cámara.
  // x=45 queda arriba, al fondo de la pista.
  
function project(x, y, z = 0) {
  // x=45: nuestro lado, cerca de la cámara.
  // x=955: lado rival, al fondo.
  const depth = Math.max(0, Math.min(1, (x - 45) / 910));

  // Los objetos cercanos se ven más grandes.
  const scale = 1 - depth * 0.42;

  return {
    x: 500 + (y - 300) * 1.75 * scale,
    y: 555 - depth * 440 - z * 1.4,
    scale
  };
}


  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const W = 1000;
    const H = 600;

    ctx.clearRect(0, 0, W, H);

    // FONDO ARCADE
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#102d38");
    bg.addColorStop(1, "#071b21");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // ESQUINAS: A-B al fondo, C-D cerca de nosotros
    const A = project(45, 25);
    const B = project(45, 575);
    const C = project(955, 575);
    const D = project(955, 25);

    // SUELO
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(D.x, D.y);
    ctx.closePath();

    const court = ctx.createLinearGradient(0, 100, 0, 570);
    court.addColorStop(0, "#267b42");
    court.addColorStop(1, "#43a653");
    ctx.fillStyle = court;
    ctx.fill();

    ctx.strokeStyle = "#b4e6f0";
    ctx.lineWidth = 12;
    ctx.globalAlpha = 0.22;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // CRISTALES
    function drawGlass(p1, p2, opacity = 0.12) {
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p2.x, p2.y - 85);
      ctx.lineTo(p1.x, p1.y - 85);
      ctx.closePath();

      const glass = ctx.createLinearGradient(0, 0, 0, 150);
      glass.addColorStop(0, `rgba(130,220,245,${opacity})`);
      glass.addColorStop(1, "rgba(180,240,255,0.02)");
      ctx.fillStyle = glass;
      ctx.fill();

      ctx.strokeStyle = "rgba(200,245,255,0.7)";
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Pared del fondo y pared del extremo cercano
    drawGlass(A, B, 0.16);
    drawGlass(D, C, 0.10);

    // Laterales largos de la pista
    drawGlass(A, D, 0.08);
    drawGlass(B, C, 0.08);

    // LÍNEAS DE LA PISTA
    function line(x1, y1, x2, y2, color = "white", width = 4) {
      const p1 = project(x1, y1);
      const p2 = project(x2, y2);

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    line(45, 25, 45, 575);
    line(955, 25, 955, 575);
    line(45, 25, 955, 25);
    line(45, 575, 955, 575);

    line(45, 170, 955, 170, "#ffffff", 3);
    line(45, 430, 955, 430, "#ffffff", 3);
    line(500, 25, 500, 170, "#ffffff", 3);
    line(500, 430, 500, 575, "#ffffff", 3);

    // RED CENTRAL
    const N1 = project(500, 25);
    const N2 = project(500, 575);

    ctx.beginPath();
    ctx.moveTo(N1.x, N1.y);
    ctx.lineTo(N2.x, N2.y);
    ctx.strokeStyle = "#eeeeee";
    ctx.lineWidth = 9;
    ctx.stroke();

    ctx.strokeStyle = "rgba(20,20,20,0.6)";
    ctx.lineWidth = 2;

    for (let i = 0; i <= 20; i++) {
      const yy = 25 + i * 27.5;
      const p = project(500, yy);

      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - 14);
      ctx.stroke();
    }

    // JUGADORES
    players.forEach((player, index) => {
      const p = project(player.x, player.y);

      // Sombra
      ctx.beginPath();
      ctx.ellipse(
        p.x, p.y + 7,
        20 * p.scale, 8 * p.scale,
        0, 0, Math.PI * 2
      );
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fill();

      // Cuerpo
      const gradient = ctx.createRadialGradient(
        p.x - 6, p.y - 9, 2, p.x, p.y, 22
      );

      if (player.team === "red") {
        gradient.addColorStop(0, "#ff9999");
        gradient.addColorStop(1, "#b91628");
      } else {
        gradient.addColorStop(0, "#a9dcff");
        gradient.addColorStop(1, "#0755bd");
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y - 8, 19 * p.scale, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = "white";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "white";
      ctx.font = "bold 15px Arial";
      ctx.textAlign = "center";
      ctx.fillText(
        player.name || `J${index + 1}`,
        p.x,
        p.y - 35
      );
    });

    // PELOTA 3D
    if (ball) {
      const bx = Number(ball.x ?? 500);
      const by = Number(ball.y ?? 300);
      const bz = Math.max(0, Number(ball.z ?? 0));

      const ground = project(bx, by, 0);
      const actual = project(bx, by, bz);
      const radius = 9 * ground.scale;

      // Sombra de la pelota
      ctx.beginPath();
      ctx.ellipse(
        ground.x,
        ground.y + 3,
        radius * (1 + bz * 0.015),
        radius * 0.42,
        0, 0, Math.PI * 2
      );

      ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.35 - bz * 0.012)})`;
      ctx.fill();

      // Estela
      if (ball.moving) {
        ctx.beginPath();
        ctx.arc(actual.x, actual.y, radius * 1.6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(244,237,53,0.16)";
        ctx.fill();
      }

      // Esfera
      const sphere = ctx.createRadialGradient(
        actual.x - radius * 0.35,
        actual.y - radius * 0.45,
        1,
        actual.x,
        actual.y,
        radius * 1.2
      );

      sphere.addColorStop(0, "#ffffff");
      sphere.addColorStop(0.3, "#fff96b");
      sphere.addColorStop(1, "#c8bb00");

      ctx.beginPath();
      ctx.arc(actual.x, actual.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = sphere;
      ctx.fill();

      ctx.strokeStyle = "#5b5500";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // INDICADOR DE BOTES
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(15, 15, 190, 48);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 19px Arial";
    ctx.textAlign = "left";

    const bounces = Number(ball?.bounces ?? 0);
    ctx.fillText(
      bounces === 0 ? "BOTES: 0 / 1" : "BOTES: 1 / 1",
      28, 46
    );

  }, [players, ball]);

  function createRoom() {
    if (!socketRef.current?.connected) {
      setNotice("Espera a que se conecte el servidor.");
      return;
    }

    socketRef.current.emit("create-room");
    setNotice("Creando sala...");
  }

  function joinRoom() {
    if (!socketRef.current?.connected) return;

    const code = inputCode.trim();

    if (!/^\d{5}$/.test(code)) {
      setNotice("Introduce un código de 5 números.");
      return;
    }

    socketRef.current.emit("join-room", { code });
    setNotice("Entrando en la sala...");
  }

  function hitBall() {
    if (!socketRef.current?.connected || !roomCode || hitting) return;

    setHitting(true);

    socketRef.current.emit("player-hit", response => {
      setHitting(false);
      setNotice(
        response?.ok
          ? "¡Buen golpe!"
          : response?.message || "Acércate a la pelota."
      );
    });

    setTimeout(() => setHitting(false), 1500);
  }

  function moveJoystick(event) {
    if (!joystickRef.current || !socketRef.current || !roomCode) return;

    const rect = joystickRef.current.getBoundingClientRect();

    const x = Math.max(-1, Math.min(1,
      (event.clientX - rect.left - rect.width / 2) / (rect.width / 2)
    ));

    const y = Math.max(-1, Math.min(1,
      (event.clientY - rect.top - rect.height / 2) / (rect.height / 2)
    ));

    socketRef.current.emit("player-input", { x, y });
  }

  function stopJoystick() {
    if (socketRef.current && roomCode) {
      socketRef.current.emit("player-input", { x: 0, y: 0 });
    }
  }

  function leaveRoom() {
    socketRef.current?.emit("leave-room");
    setRoomCode("");
    setPlayers([]);
    setStarted(false);
    setScore([0, 0]);
    setNotice("Has salido de la sala.");
  }

  const buttonStyle = {
    padding: "12px 18px",
    margin: "5px",
    border: "none",
    borderRadius: "9px",
    fontWeight: "bold",
    fontSize: "15px",
    cursor: "pointer"
  };

  return (
    <main style={{
      minHeight: "100vh",
      background: "#10251a",
      color: "white",
      fontFamily: "Arial, sans-serif",
      padding: "16px",
      textAlign: "center",
      boxSizing: "border-box"
    }}>
      <h1 style={{ color: "#f4ed35" }}>🎾 PÁDEL RETRO 3D</h1>

      <p>{connected ? "🟢 Conectado" : "🔴 Desconectado"}</p>

      <div style={{
        background: "#263c30",
        padding: "14px",
        borderRadius: "12px",
        maxWidth: "600px",
        margin: "0 auto 16px"
      }}>
        <p>{notice}</p>

        {!roomCode ? (
          <>
            <button
              onClick={createRoom}
              disabled={!connected}
              style={{ ...buttonStyle, background: "#f4ed35" }}
            >
              CREAR PARTIDA
            </button>

            <div style={{ marginTop: 15 }}>
              <input
                value={inputCode}
                onChange={e => setInputCode(
                  e.target.value.replace(/\D/g, "").slice(0, 5)
                )}
                placeholder="Código de sala"
                inputMode="numeric"
                maxLength={5}
                style={{
                  padding: 12,
                  width: 145,
                  borderRadius: 8,
                  textAlign: "center",
                  fontSize: 16
                }}
              />

              <button
                onClick={joinRoom}
                disabled={!connected}
                style={{
                  ...buttonStyle,
                  background: "#258cff",
                  color: "white"
                }}
              >
                ENTRAR
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>
              Sala: <span style={{ color: "#f4ed35" }}>{roomCode}</span>
            </h2>
            <p>Jugadores: {players.length} / 4</p>
            <p>
              {started
                ? "🏆 PARTIDA EN JUEGO"
                : "Esperando a los 4 jugadores..."}
            </p>

            <button
              onClick={leaveRoom}
              style={{
                ...buttonStyle,
                background: "#b83232",
                color: "white"
              }}
            >
              SALIR DE LA SALA
            </button>
          </>
        )}
      </div>

      {roomCode && (
        <>
          <div style={{
            display: "flex",
            justifyContent: "center",
            gap: 35,
            fontSize: 24,
            fontWeight: "bold",
            margin: 12
          }}>
            <span style={{ color: "#258cff" }}>
              AZUL {score[0] ?? 0}
            </span>
            <span style={{ color: "#ff4949" }}>
              ROJO {score[1] ?? 0}
            </span>
          </div>

          <canvas
            ref={canvasRef}
            width={1000}
            height={600}
            style={{
              width: "100%",
              maxWidth: 650,
              height: "auto",
              border: "3px solid white",
              borderRadius: 8,
              display: "block",
              margin: "0 auto",
              background: "#176b3a"
            }}
          />

          {started && (
            <div style={{
              maxWidth: 600,
              margin: "18px auto",
              display: "flex",
              justifyContent: "space-around",
              alignItems: "center",
              gap: 20
            }}>
              <div>
                <p style={{ fontWeight: "bold" }}>JOYSTICK</p>

                <div
                  ref={joystickRef}
                  onPointerDown={e => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    moveJoystick(e);
                  }}
                  onPointerMove={e => {
                    if (e.buttons === 1) moveJoystick(e);
                  }}
                  onPointerUp={stopJoystick}
                  onPointerCancel={stopJoystick}
                  style={{
                    width: 125,
                    height: 125,
                    borderRadius: "50%",
                    background: "#344d3c",
                    border: "4px solid #a7c5a9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    touchAction: "none"
                  }}
                >
                  <div style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    background: "#f4ed35",
                    border: "3px solid white"
                  }} />
                </div>
              </div>

              <button
                onClick={hitBall}
                disabled={hitting}
                style={{
                  width: 115,
                  height: 115,
                  borderRadius: "50%",
                  background: hitting ? "#888" : "#e83c32",
                  color: "white",
                  border: "4px solid white",
                  fontSize: 18,
                  fontWeight: "bold",
                  cursor: "pointer"
                }}
              >
                {hitting ? "..." : "GOLPEAR"}
              </button>
            </div>
          )}
        </>
      )}

      <p style={{ fontSize: 12, opacity: 0.7, marginTop: 25 }}>
        PÁDEL RETRO ONLINE · ARCADE 3D
      </p>
    </main>
  );
}
