import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runOptimize } from "./optimize.server";

export const optimizeRequest = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().min(1).max(5000), format: z.enum(["universal", "chatgpt", "claude"]) }).parse(d))
  .handler(async ({ data }) => runOptimize(data.text, data.format));
