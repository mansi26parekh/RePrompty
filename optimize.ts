import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { runOptimize } from "@/lib/optimize.server";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const Body = z.object({ text: z.string().trim().min(1).max(5000), format: z.enum(["universal", "chatgpt", "claude"]).default("universal") });

export const Route = createFileRoute("/api/public/optimize")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ prompt: "", error: "Please enter a request." }, { status: 400, headers: CORS });
        const r = await runOptimize(parsed.data.text, parsed.data.format);
        return Response.json(r, { status: r.error ? 502 : 200, headers: CORS });
      },
    },
  },
});
