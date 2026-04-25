import react from "@vitejs/plugin-react";
import type { ServerResponse } from "node:http";
import { defineConfig, loadEnv, type Connect } from "vite";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

function readJsonBody(req: Connect.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 200_000) {
        reject(new Error("Request body is too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Request body must be valid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function isChatRequest(body: unknown): body is { messages: unknown[]; jsonMode?: boolean } {
  return (
    typeof body === "object" &&
    body !== null &&
    Array.isArray((body as { messages?: unknown }).messages)
  );
}

function groqMiddleware(apiKey: string | undefined): Connect.NextHandleFunction {
  return async (req, res, next) => {
    if (req.url !== "/api/chat" || req.method !== "POST") {
      next();
      return;
    }

    if (!apiKey) {
      sendJson(res, 503, { error: "Groq API key is not configured." });
      return;
    }

    try {
      const body = await readJsonBody(req);
      if (!isChatRequest(body)) {
        sendJson(res, 400, { error: "Request must include a messages array." });
        return;
      }

      const jsonMode = body.jsonMode !== false;
      const groqRes = await fetch(GROQ_CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: body.messages,
          temperature: 0.65,
          max_tokens: jsonMode ? 1024 : 140,
          ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
        }),
      });

      const text = await groqRes.text();
      if (!groqRes.ok) {
        sendJson(res, groqRes.status, { error: "Groq request failed.", details: text });
        return;
      }

      const data = JSON.parse(text);
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        sendJson(res, 502, { error: "Groq response did not include message content." });
        return;
      }

      sendJson(res, 200, { content });
    } catch (error) {
      sendJson(res, 500, { error: error instanceof Error ? error.message : "AI request failed." });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiKey = env.GROQ_API_KEY || process.env.GROQ_API_KEY;

  return {
    plugins: [
      react(),
      {
        name: "mindcare-groq-proxy",
        configureServer(server) {
          server.middlewares.use(groqMiddleware(apiKey));
        },
        configurePreviewServer(server) {
          server.middlewares.use(groqMiddleware(apiKey));
        },
      },
    ],
  };
});
