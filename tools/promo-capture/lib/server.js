import { spawn } from "node:child_process";
import http from "node:http";

/**
 * @param {{ port: number, host?: string, command: string, args?: string[], cwd: string, readyPath?: string, readyTimeoutMs?: number }} opts
 */
export async function startManagedServer(opts) {
  const host = opts.host || "127.0.0.1";
  const readyPath = opts.readyPath ?? "/";
  const readyTimeoutMs = opts.readyTimeoutMs ?? 30_000;

  const child = spawn(opts.command, opts.args || [], {
    cwd: opts.cwd,
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
    env: { ...process.env, PORT: String(opts.port) },
  });

  let stderr = "";
  child.stderr?.on("data", (chunk) => {
    stderr += String(chunk);
  });

  const stop = () => {
    if (child.killed) return;
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/f", "/t"], { shell: true });
    } else {
      child.kill("SIGTERM");
    }
  };

  try {
    await waitForHttp(host, opts.port, readyPath, readyTimeoutMs);
  } catch (err) {
    stop();
    throw new Error(
      `Server did not become ready on http://${host}:${opts.port}${readyPath}: ${err.message}\n${stderr}`.trim(),
    );
  }

  return { child, stop, baseUrl: `http://${host}:${opts.port}` };
}

function waitForHttp(host, port, path, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      if (Date.now() > deadline) {
        reject(new Error("timeout"));
        return;
      }
      const req = http.request(
        { host, port, path, method: "GET", timeout: 2000 },
        (res) => {
          res.resume();
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 500) resolve();
          else setTimeout(tryOnce, 250);
        },
      );
      req.on("error", () => setTimeout(tryOnce, 250));
      req.on("timeout", () => {
        req.destroy();
        setTimeout(tryOnce, 250);
      });
      req.end();
    };
    tryOnce();
  });
}