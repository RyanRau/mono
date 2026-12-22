// Gives every dev container its own subdomains on the host machine:
// http://tony.brave-otter.localhost reaches tony in the container named brave-otter, and
// http://mono/ (or http://localhost/) lists what is running.
//
// Runs in its own container, started once by hand (see dev/README.md). `mono dev`
// copies this file into the shared /router volume and writes a routes file
// there per dev container. No dependencies, so a stock Node image can run it.
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FILE = fileURLToPath(import.meta.url);
const DIR = path.dirname(FILE);
const LANDING_HOSTS = ["mono", "mono.localhost", "localhost", "127.0.0.1"];

/** Dev containers by name. Docker reuses IPs, so the latest claim to one wins. */
function containers() {
  const byIp = new Map();
  let files = [];
  try {
    files = fs.readdirSync(`${DIR}/routes`).filter((f) => f.endsWith(".json"));
  } catch {
    // Nothing has registered yet.
  }
  for (const file of files) {
    try {
      const entry = JSON.parse(fs.readFileSync(`${DIR}/routes/${file}`, "utf8"));
      if (!(byIp.get(entry.ip)?.updated > entry.updated)) byIp.set(entry.ip, entry);
    } catch {
      // Removed since the listing, or unreadable; the others still work.
    }
  }
  return new Map([...byIp.values()].map((entry) => [entry.name, entry]));
}

const hostOf = (req) => (req.headers.host ?? "").toLowerCase().replace(/:\d+$/, "");

/** "tony.brave-otter.localhost" → where to send it, or an `error` to show. */
function resolve(host) {
  const match = host.match(/^(?:([a-z0-9-]+)\.)?([a-z0-9-]+)\.localhost$/);
  if (!match) return { error: `Unknown address: ${host}` };
  const [, subdomain = "", name] = match;
  const container = containers().get(name);
  if (!container) return { error: `No dev container named ${name} is running.` };
  const route = container.routes[subdomain];
  if (!route) return { error: `${name} has no app at "${subdomain}".` };
  return { ip: container.ip, port: route.port, app: route.app, name };
}

function isListening(ip, port) {
  return new Promise((done) => {
    const socket = net.connect({ host: ip, port, timeout: 500 });
    const finish = (up) => {
      socket.destroy();
      done(up);
    };
    socket.on("connect", () => finish(true));
    socket.on("timeout", () => finish(false));
    socket.on("error", () => finish(false));
  });
}

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function page(res, status, body) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><meta name="viewport" content="width=device-width">
<title>mono</title><style>:root{color-scheme:light dark}
body{font:16px/1.6 system-ui;max-width:40rem;margin:4rem auto;padding:0 1rem}</style>${body}`);
}

const problem = (res, status, message) =>
  page(res, status, `<p>${escape(message)}</p><p><a href="http://localhost/">All apps</a></p>`);

async function landing(res) {
  const sections = await Promise.all(
    [...containers().values()]
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map(async ({ name, ip, id, routes }) => {
        const links = await Promise.all(
          Object.entries(routes).map(async ([subdomain, { app, port }]) => {
            if (!(await isListening(ip, port))) return "";
            const host = `${subdomain && `${subdomain}.`}${name}.localhost`;
            const url = `http://${host}/${app === "pocketbase" ? "_/" : ""}`;
            return `<li>${escape(app)}: <a href="${escape(url)}">${escape(host)}</a></li>`;
          })
        );
        return links.some(Boolean)
          ? `<h2>${escape(name)}</h2><p>Docker ID ${escape(id)}</p><ul>${links.join("")}</ul>`
          : "";
      })
  );
  const list =
    sections.join("") || "<p>Nothing is running. Start one with <code>mono dev</code>.</p>";
  page(res, 200, `<h1>mono</h1>${list}`);
}

const server = http.createServer((req, res) => {
  const host = hostOf(req);
  if (LANDING_HOSTS.includes(host)) {
    if (req.url === "/health") return res.end("mono-router");
    return landing(res);
  }
  const target = resolve(host);
  if (target.error) return problem(res, 404, target.error);

  const upstream = http.request(
    {
      host: target.ip,
      port: target.port,
      method: req.method,
      path: req.url,
      headers: req.headers,
    },
    (reply) => {
      res.writeHead(reply.statusCode, reply.rawHeaders);
      // Send headers now: a realtime stream may not have a body for a while.
      res.flushHeaders();
      reply.pipe(res);
      reply.on("error", () => res.destroy());
    }
  );
  upstream.on("error", () => {
    if (res.headersSent) return res.destroy();
    problem(res, 502, `${target.app} isn't running in ${target.name}. Start it with mono dev.`);
  });
  res.on("close", () => upstream.destroy());
  req.pipe(upstream);
});

// WebSockets, which is how hot reload arrives: replay the request, then relay.
server.on("upgrade", (req, socket, head) => {
  socket.on("error", () => socket.destroy());
  const target = resolve(hostOf(req));
  if (target.error) return socket.destroy();
  const upstream = net.connect(target.port, target.ip, () => {
    let request = `${req.method} ${req.url} HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      request += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    }
    upstream.write(`${request}\r\n`);
    upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  upstream.on("close", () => socket.destroy());
  socket.on("close", () => upstream.destroy());
});

server.listen(80, () => {
  // Tells `mono dev` where to find us; containers can't look each other up.
  const address = Object.values(os.networkInterfaces())
    .flat()
    .find((i) => i.family === "IPv4" && !i.internal)?.address;
  fs.writeFileSync(`${DIR}/address`, `${address}\n`);
  console.log(`mono router on ${address}:80`);
});

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit());
// When `mono dev` installs a newer copy, exit so Docker restarts us with it.
if (process.pid === 1) fs.watchFile(FILE, { interval: 2000 }, () => process.exit());
