import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { optimizeRequest } from "@/lib/optimize.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RePrompty — Turn rough ideas into structured & Optimized AI prompts to save tokens." },
      {
        name: "description",
        content: "Type what you want and get a clear prompt with Goal, Context and Clarification sections.",
      },
      { property: "og:title", content: "RePrompty — Structured +organized  AI prompts" },
      {
        property: "og:description",
        content: "Turn rough ideas into organized AI prompts with Goal, Context and Clarification to save your tokens.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Format = "universal" | "chatgpt" | "claude";

function splitSentences(t: string) {
  return (
    t
      .replace(/\s+/g, " ")
      .trim()
      .match(/[^.!?]+[.!?]?/g)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? []
  );
}

const FILLERS = [
  /\b(hi|hello|hey)( there)?[,!.]?\s*/gi,
  /\b(can|could|would) you (please )?/gi,
  /\bi (would like|want|need) (you )?to\b\s*/gi,
  /\bi('d| would) like\b\s*/gi,
  /\b(please|kindly|basically|actually|really|very|just|simply|literally|totally|somehow|maybe)\b\s*/gi,
  /\b(thank you|thanks)( so much| in advance)?[.!]?\s*/gi,
  /\bin order to\b/gi,
  /\bthat is\b/gi,
];

export function optimize(text: string) {
  let t = text;
  for (const r of FILLERS)
    t = t.replace(r, (m) => (/in order to/i.test(m) ? "to" : /that is/i.test(m) ? "that's" : ""));
  return t
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export const estimateTokens = (t: string) => Math.max(1, Math.ceil(t.trim().length / 4));

export function checkMissing(text: string) {
  const sentences = splitSentences(text);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const missing: string[] = [];
  if (words < 5) missing.push("Goal (what you want and what it's for)");
  if (words < 12 || (sentences.length < 2 && words < 20))
    missing.push("Context (who it's for, what you already have, what good looks like)");
  return missing;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const LONG_CLARIFY =
  "Before building or completing the task, if any important information is missing, please ask me the necessary questions first. Do not make assumptions.";
const SHORT_CLARIFY = "If key info is missing, ask me first. Don't assume.";

export function buildPrompt(prompt: string) {
  const p = prompt.trim();
  return /ask (me )?(first|questions)|don't assume|do not (make )?assum/i.test(p) ? p : `${p}\n${SHORT_CLARIFY}`;
}

const FORMATS: { id: Format; label: string; sub: string }[] = [
  { id: "universal", label: "Universal", sub: "Any AI" },
  { id: "chatgpt", label: "ChatGPT / Gemini", sub: "Plain, terse" },
  { id: "claude", label: "Claude", sub: "Explicit, compact" },
];

// Extension section is on hold — flip to true to show the download again.
const SHOW_EXTENSION: boolean = false;

function downloadExtension() {
  fetch("/RePrompty-extension.zip")
    .then((r) => {
      if (!r.ok) throw new Error(`Download failed: ${r.status}`);
      return r.blob();
    })
    .then((b) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "RePrompty-extension.zip";
      a.click();
      URL.revokeObjectURL(a.href);
    })
    .catch((e) => alert(e.message));
}

function Index() {
  const [text, setText] = useState("");
  const [format, setFormat] = useState<Format>("universal");
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [stats, setStats] = useState<{ o: number; n: number } | null>(null);

  const optimizeFn = useServerFn(optimizeRequest);
  const [parts, setParts] = useState<{ prompt: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const render = (p: { prompt: string }) => {
    const out = buildPrompt(p.prompt);
    setOutput(out);
    setStats({ o: estimateTokens(`${text} ${LONG_CLARIFY}`), n: estimateTokens(out) });
  };
  const make = async (f: Format = format) => {
    setMissing([]);
    setCopied(false);
    setError("");
    setLoading(true);
    try {
      const r = await optimizeFn({ data: { text, format: f } });
      if (r.error) {
        setError(r.error);
        return;
      }
      setParts(r);
      render(r);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  const build = () => {
    if (!text.trim()) return;
    const m = checkMissing(text);
    if (m.length) {
      setMissing(m);
      return;
    }
    void make();
  };
  const copy = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
  };

  const origTokens = stats?.o ?? (text.trim() ? estimateTokens(`${text} ${LONG_CLARIFY}`) : 0);
  const optTokens = stats?.n ?? 0;
  const savedPct = origTokens && optTokens ? Math.max(0, Math.round((1 - optTokens / origTokens) * 100)) : 0;

  return (
    <div className="app-bg min-h-screen text-foreground">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <header className="mb-8 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-xl font-bold text-primary-foreground">
              R
            </span>
            <span className="text-2xl font-bold tracking-tight">RePrompty</span>
          </div>
          <span className="hidden h-6 w-px bg-border sm:block" />
          <p className="hidden text-sm text-muted-foreground sm:block">Turn rough ideas into structured AI prompts.</p>
          <span className="ml-auto hidden items-center gap-1.5 rounded-full border border-primary/40 px-3 py-1 text-xs font-semibold text-primary sm:inline-flex">
            ⚡RePrompty
          </span>
        </header>

        <section className="panel mb-6 grid gap-6 p-6 md:grid-cols-[1fr_220px]">
          <div>
            <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold">
              <span className="grid size-8 place-items-center rounded-full bg-primary text-sm text-primary-foreground">
                1
              </span>
              What do you want AI to do?
            </h2>
            <div className="relative">
              <textarea
                aria-label="Your request"
                value={text}
                maxLength={5000}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  'Describe what you want in simple English...\nExample: "Create a website for my bakery. It is for local families. I have a logo and menu. Good looks like more online orders."'
                }
                className="h-40 w-full resize-none rounded-xl border border-border bg-input/40 p-4 text-sm outline-hidden placeholder:text-muted-foreground focus:border-primary"
              />
              <span className="absolute bottom-3 right-4 text-xs text-muted-foreground">{text.length} / 5000</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Tip: start with what you want, then add who it's for, what you already have and what good looks like.
            </p>
            <div className="mt-4 flex gap-3">
              <button
                onClick={() => {
                  setText("");
                  setOutput("");
                  setMissing([]);
                  setStats(null);
                  setParts(null);
                  setError("");
                }}
                className="rounded-xl border border-border px-5 py-2.5 text-sm hover:bg-accent"
              >
                Clear
              </button>
              <button
                onClick={build}
                disabled={!text.trim() || loading}
                className="btn-primary flex-1 rounded-xl px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-70 md:max-w-xs"
              >
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                    Optimizing…
                  </span>
                ) : (
                  "✦ Build Prompt →"
                )}
              </button>
            </div>
            {error && (
              <p role="status" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
            {missing.length > 0 && (
              <div role="alert" className="fade-in mt-4 rounded-xl border border-warning bg-warning/10 p-4 text-sm">
                <p className="font-semibold text-warning">Your request is missing important details:</p>
                <ul className="mt-2 list-disc pl-5 text-muted-foreground">
                  {missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => setMissing([])}
                    className="rounded-lg border border-border px-4 py-2 hover:bg-accent"
                  >
                    Add details
                  </button>
                  <button
                    onClick={() => void make()}
                    className="rounded-lg bg-warning px-4 py-2 font-semibold text-warning-foreground"
                  >
                    Build anyway
                  </button>
                </div>
              </div>
            )}
          </div>
          <div>
            <h3 className="mb-3 font-semibold">AI format</h3>
            <div className="flex flex-col gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    setFormat(f.id);
                    if (parts) void make(f.id);
                  }}
                  className={`rounded-xl border px-4 py-3 text-left text-sm transition duration-300 hover:-translate-y-0.5 ${format === f.id ? "btn-primary border-transparent text-primary-foreground" : "border-border hover:bg-accent"}`}
                >
                  <div className="font-semibold">{f.label}</div>
                  <div className="text-xs opacity-75">{f.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="panel p-6 [animation-delay:120ms]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-lg font-semibold">
              <span className="grid size-8 place-items-center rounded-full bg-primary text-sm text-primary-foreground">
                2
              </span>
              Your Optimized Prompt
            </h2>
            <button
              onClick={copy}
              disabled={!output}
              className="shrink-0 rounded-xl border border-primary px-4 py-2 text-sm font-semibold text-primary transition hover:bg-accent disabled:opacity-60"
            >
              {copied ? "Copied ✓" : "Copy Prompt"}
            </button>
          </div>
          <pre
            key={output}
            className="fade-in min-h-32 whitespace-pre-wrap rounded-xl border-l-4 border-primary bg-secondary p-5 font-mono text-sm leading-relaxed"
          >
            {output || <span className="text-muted-foreground">Your short, token-saving prompt will appear here.</span>}
          </pre>
          <div className="fade-in mt-5 rounded-2xl border border-primary/40 bg-secondary/60 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-primary text-lg text-primary-foreground">
                ⚡
              </span>
              <div className="min-w-0">
                <div className="text-base font-bold">TokenLite</div>
                <div className="text-xs text-muted-foreground">
                  Live token diet — how much shorter your prompt gets before you paste it into ChatGPT or Claude
                </div>
              </div>
              <div className="ml-auto rounded-xl bg-success/15 px-4 py-2 text-center text-lg font-bold text-success">
                {optTokens ? `${savedPct}% Saved` : "—"}
              </div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-input/40 p-4">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Original prompt</div>
                <div className="text-2xl font-bold">
                  ~{origTokens || 0} <span className="text-sm font-medium text-muted-foreground">tokens</span>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-input/40 p-4">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Optimized prompt</div>
                <div className="text-2xl font-bold">
                  {optTokens ? `~${optTokens}` : "—"}{" "}
                  <span className="text-sm font-medium text-muted-foreground">tokens</span>
                </div>
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${savedPct}%`,
                  background: "linear-gradient(90deg, var(--primary), var(--primary-deep))",
                }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {optTokens
                ? `Saves about ${Math.max(0, origTokens - optTokens)} input tokens every time you send this prompt.`
                : "Type a request and press Build Prompt to see your token savings."}
            </p>
          </div>
        </section>
        {SHOW_EXTENSION && (
          <section className="panel mt-6 p-6 [animation-delay:200ms]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="grid size-10 place-items-center rounded-xl bg-primary text-xl text-primary-foreground">
                🧩
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold">Get the browser extension</h2>
                <p className="text-sm text-muted-foreground">
                  Use RePrompty from your toolbar in Chrome, Brave, Edge or any Chromium browser.
                </p>
              </div>
              <button
                onClick={downloadExtension}
                className="btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                ⬇ Download extension
              </button>
            </div>
            <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Unzip the downloaded file.</li>
              <li>
                Open <code>chrome://extensions</code> (or <code>brave://extensions</code>).
              </li>
              <li>
                Turn on <strong>Developer mode</strong> (top-right).
              </li>
              <li>
                Click <strong>Load unpacked</strong> and pick the unzipped folder.
              </li>
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
