import { action, duration, begin, tick } from "./engine.js";
import { world } from "./world.js";
// Run the same simulation, without account creation or a network connection.
export function localGame(receive) {
  let room;
  const deliver = (data) => receive({ data: JSON.stringify(data) });
  const player = {
    id: "local",
    profile: { name: "Khách", color: 0, hat: 1 },
    ws: { readyState: 1, send: (data) => receive({ data }) },
  };
  setInterval(() => {
    if (room) tick(room, Date.now());
  }, 50);
  return (d) => {
    if (d.cmd === "solo") {
      room = {
        m: world(d),
        host: player.id,
        role: d.role,
        duration: duration(d.duration),
        players: [player],
        code: "Offline",
      };
      for (let i = 1; i <= Math.max(1, Math.min(11, d.bots)); i++)
        room.players.push({
          id: "cpu" + i,
          profile: { name: "Máy " + i, color: i % 6, hat: i % 4 },
        });
      begin(room);
    } else if (d.cmd === "pick" || d.cmd === "use") action(room, player, d);
    else if (d.cmd === "start" && room?.phase === "wait") begin(room);
    else if (d.cmd === "move")
      Object.assign(player, { dx: d.x, dz: d.z, yaw: d.yaw });
    else if (d.cmd === "leave") {
      room = null;
      deliver({ home: true });
    }
  };
}
