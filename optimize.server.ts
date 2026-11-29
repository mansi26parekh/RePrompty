import { z } from "zod";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";

const INSTRUCTIONS = `You are a prompt optimizer. Rewrite the user's request as a prompt for an AI model, following these rules strictly:
- Optimize for minimum tokens without losing intent.
- Remove filler, greetings, politeness, repetition and unnecessary headings or labels (no "Goal:", "Context:", tags or lists unless essential).
- Preserve the task, scope, constraints and expected outcome.
- Combine related instructions into compact sentences.
- Retain any clarification requirements and critical restrictions the user stated.
- Never add assumptions, details or requirements the user did not give.
- Avoid expanding short prompts unnecessarily.
- Rephrase into clear, correct, natural English in imperative voice; fix grammar and spelling.
- SUMMARIZE: condense the request to its essentials; merge everything into one or two tight sentences where possible. Drop background that does not change what the AI must produce, and drop narrative, examples and explanations the AI doesn't need.
- The result must be clearly shorter than the input (aim for half the words or fewer on longer requests).
- Generate the shortest clear, actionable version.
Return only the optimized prompt text in the "prompt" field.`;

const TARGET: Record<string, string> = {
  universal: "Target: any AI model. Use neutral plain sentences.",
  chatgpt: "Target: ChatGPT/Gemini. Use direct imperative sentences; terse markdown-friendly phrasing; put the key ask first.",
  claude: "Target: Claude. Use clear explicit instructions, state the purpose behind the ask in a few words, and keep facts factual and compact.",
};

export async function runOptimize(text: string, format: string) {
  try {
    const res = await generateResponse({
      model: "openai/gpt-6-astra",
      instructions: `${INSTRUCTIONS}\n${TARGET[format] ?? ""}`,
      input: text,
      text: { format: { type: "json_schema", name: "optimized_prompt", strict: true, schema: { type: "object", properties: { prompt: { type: "string" } }, required: ["prompt"], additionalProperties: false } } },
    });
    let out = "";
    for (const item of res.output ?? []) {
      if (item.type === "message") for (const c of item.content) if (c.type === "output_text") out += c.text;
    }
    const parsed = z.object({ prompt: z.string() }).parse(JSON.parse(out));
    return { ...parsed, error: null as string | null };
  } catch (e) {
    console.error("optimize failed", e instanceof GatewayError ? e.code : e);
    return { prompt: "", error: "The AI optimizer is unavailable right now. Please try again." };
  }
}
