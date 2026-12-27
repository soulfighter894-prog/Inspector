const json = (data, status = 200) =>
  new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer"
    }
  });

function parseLines(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function parseHttpsUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.hostname.endsWith(".") ||
    !url.hostname.includes(".")
  ) return null;
  return url;
}

async function readAsset(env, pathname) {
  const response = await env.ASSETS.fetch(new Request(`https://assets.local${pathname}`));
  if (!response.ok) throw new Error(`Missing configuration file: ${pathname}`);
  return response.text();
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Keep the plain-text source lists private; the Worker reads them through ASSETS internally.
    if (url.pathname === "/allowlist.txt" || url.pathname === "/services.txt") {
      return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
    }

    if (url.pathname === "/api/health") {
      return json({ ok: true, service: "Inspector", mode: "read-only-test-config" });
    }

    if (url.pathname.startsWith("/api/")) {
      if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
      if (!env.ADMIN_TOKEN) return json({ error: "Admin authentication is not configured" }, 503);

      const supplied = request.headers.get("authorization") || "";
      const token = supplied.startsWith("Bearer ") ? supplied.slice(7) : "";
      if (!constantTimeEqual(token, env.ADMIN_TOKEN)) {
        return json({ error: "Unauthorized" }, 401);
      }

      if (url.pathname === "/api/config") {
        try {
          const [allowText, servicesText] = await Promise.all([
            readAsset(env, "/allowlist.txt"),
            readAsset(env, "/services.txt")
          ]);
          const allowLines = parseLines(allowText);
          const serviceLines = parseLines(servicesText);

          // Fail closed: missing or malformed allowlist means no configuration is usable.
          if (!allowLines.length) {
            return json({ error: "Allowlist is empty; configuration blocked." }, 503);
          }

          const allowedHosts = new Set();
          for (const line of allowLines) {
            const parsed = parseHttpsUrl(line);
            if (!parsed || parsed.pathname !== "/" || parsed.search || parsed.hash) {
              return json({ error: "Invalid allowlist entry; configuration blocked." }, 503);
            }
            allowedHosts.add(parsed.hostname.toLowerCase());
          }

          if (!serviceLines.length) {
            return json({ error: "Service list is empty; configuration blocked." }, 503);
          }

          const services = [];
          for (const line of serviceLines) {
            const parsed = parseHttpsUrl(line);
            if (!parsed || !allowedHosts.has(parsed.hostname.toLowerCase())) {
              return json({ error: "A service URL is invalid or outside the allowlist; configuration blocked." }, 503);
            }
            services.push({ url: parsed.toString(), host: parsed.hostname });
          }

          return json({
            mode: "read-only-test-config",
            executionEnabled: false,
            allowlist: [...allowedHosts].map((host) => `https://${host}/`),
            services,
            counts: { allowedHosts: allowedHosts.size, services: services.length }
          });
        } catch {
          return json({ error: "Unable to load configuration; execution blocked." }, 503);
        }
      }
      return json({ error: "Not found" }, 404);
    }

    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set("x-content-type-options", "nosniff");
    headers.set("referrer-policy", "no-referrer");
    headers.set("x-frame-options", "DENY");
    headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
    return new Response(response.body, { status: response.status, headers });
  }
};
