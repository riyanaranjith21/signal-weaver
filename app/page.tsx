"use client";

import { useEffect, useState } from "react";

type Memory = {
  id?: string;
  topic: string;
  decision?: string;
  reason?: string;
  createdAt?: string;
};

type Post = {
  id: string;
  createdAt: string;
  text: string;
  rationale: string;
  sources: string[];
};

export default function Home() {
  const [name, setName] = useState("Ada");
  const [domain, setDomain] = useState("AI Security");
  const [agentId, setAgentId] = useState("");

  const [signal, setSignal] = useState("");
  const [memories, setMemories] = useState<Memory[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);

  const [status, setStatus] = useState("IDLE");
  const [statusMessage, setStatusMessage] = useState("");
  const [actionPlan, setActionPlan] = useState("");

  const [loadingAgent, setLoadingAgent] = useState(false);
  const [loadingSignal, setLoadingSignal] = useState(false);
  const [loadingProcess, setLoadingProcess] = useState(false);
  const [loadingFeed, setLoadingFeed] = useState(false);

  useEffect(() => {
    const savedAgentId = localStorage.getItem("signal-weaver-agent-id");

    if (savedAgentId) {
      setAgentId(savedAgentId);
      loadAgentData(savedAgentId);
    }
  }, []);

  async function initializeAgent() {
    setLoadingAgent(true);
    setStatus("INITIALIZING");
    setStatusMessage("");

    try {
      const res = await fetch("/api/agent/init", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          persona: {
            name,
            domain,
          },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setStatusMessage(
          "Error: " + (data.error || "Failed to initialize agent")
        );
        setStatus("ERROR");
        return;
      }

      setAgentId(data.agentId);

      localStorage.setItem(
        "signal-weaver-agent-id",
        data.agentId
      );

      setStatus("READY");

      setStatusMessage(
        `Agent ${data.name || name} initialized successfully.`
      );

      await loadAgentData(data.agentId);
    } catch (error) {
      console.error(error);

      setStatus("ERROR");
      setStatusMessage("Unable to connect to the agent API.");
    } finally {
      setLoadingAgent(false);
    }
  }
  async function feedSignal() {
  if (!agentId) {
    setStatusMessage("Initialize an agent before feeding a signal.");
    return;
  }

  if (!signal.trim()) {
    setStatusMessage("Enter a signal first.");
    return;
  }

  setLoadingSignal(true);
  setStatus("PROCESSING");

  try {
    const res = await fetch("/api/agent/memory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agentId,
        topic: signal.trim(),
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error("API Error Response:", errorText);
      setStatusMessage(`Error ${res.status}: Check /api/agent/memory.`);
      setStatus("ERROR");
      return;
    }

    const data = await res.json();
    
    // Add the new memory record directly to state so Signals Stored updates to 1 instantly
    if (data.memory) {
      setMemories((prev) => [data.memory, ...prev]);
    } else {
      setMemories((prev) => [
        { topic: signal.trim(), decision: "received" },
        ...prev,
      ]);
    }

    setSignal("");
    setStatus("READY");
    setStatusMessage("Signal added to agent memory.");
  } catch (error) {
    console.error(error);
    setStatus("ERROR");
    setStatusMessage("Unable to feed signal.");
  } finally {
    setLoadingSignal(false);
  }
}
  async function executeDecisionLoop() {
    if (!agentId) {
      setStatusMessage(
        "Initialize an agent before executing the decision loop."
      );
      return;
    }

    setLoadingProcess(true);
    setStatus("ANALYZING");
    setStatusMessage("");

    try {
      const res = await fetch("/api/agent/process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          agentId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setStatusMessage(
          "Error: " + (data.error || "Decision loop failed")
        );
        setStatus("ERROR");
        return;
      }

      setActionPlan(data.actionPlan || "");
      setStatus("READY");

      setStatusMessage(
        "Autonomous decision cycle completed successfully."
      );

      await loadAgentData(agentId);
    } catch (error) {
      console.error(error);

      setStatus("ERROR");
      setStatusMessage("Unable to execute decision loop.");
    } finally {
      setLoadingProcess(false);
    }
  }

  async function loadAgentData(id: string = agentId) {
    if (!id) {
      return;
    }

    setLoadingFeed(true);

    try {
      const res = await fetch(
        `/api/agent/feed?agentId=${encodeURIComponent(id)}`,
        {
          cache: "no-store",
        }
      );

      const data = await res.json();

      if (!res.ok) {
        return;
      }

      setPosts(data.posts || []);

      if (data.memories) {
        setMemories(data.memories);
      }

      setStatusMessage(
        `Feed loaded. ${(data.posts || []).length} post(s) found.`
      );
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingFeed(false);
    }
  }

  function clearSession() {
    localStorage.removeItem("signal-weaver-agent-id");

    setAgentId("");
    setMemories([]);
    setPosts([]);
    setActionPlan("");

    setStatus("IDLE");
    setStatusMessage("Browser session cleared.");
  }

  const publishedCount = posts.length;

  const rejectedCount = memories.filter(
    (memory) => memory.decision === "rejected"
  ).length;

  return (
    <main className="min-h-screen bg-[#060b1c] text-slate-100">
      <div className="mx-auto max-w-6xl px-6 py-12">

        <header className="mb-10">
          <div className="mb-4 flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-cyan-400 shadow-[0_0_20px_#22d3ee]" />

            <span className="text-sm font-bold tracking-[0.35em] text-cyan-300">
              AUTONOMOUS SIGNAL INTELLIGENCE
            </span>
          </div>

          <h1 className="text-5xl font-bold tracking-tight">
            Signal Weaver
          </h1>

          <p className="mt-4 text-lg text-slate-400">
            Monitor signals, build agent memory, evaluate emerging risks,
            and publish autonomous intelligence.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-sm">
              <span className="mr-2 text-slate-400">Status</span>

              <span
                className={
                  status === "READY"
                    ? "font-bold text-emerald-400"
                    : status === "ERROR"
                    ? "font-bold text-red-400"
                    : "font-bold text-cyan-400"
                }
              >
                {status}
              </span>
            </div>

            {statusMessage && (
              <div className="text-sm text-slate-400">
                {statusMessage}
              </div>
            )}
          </div>
        </header>

        {/* LIVE METRICS */}

        <section className="mb-8 grid gap-4 md:grid-cols-4">
          <MetricCard
            label="Signals Stored"
            value={memories.length}
            description="Agent memory records"
          />

          <MetricCard
            label="Published"
            value={publishedCount}
            description="Autonomous intelligence posts"
          />

          <MetricCard
            label="Rejected"
            value={rejectedCount}
            description="Below publication threshold"
          />

          <MetricCard
            label="Agent State"
            value={agentId ? "ACTIVE" : "IDLE"}
            description={
              agentId
                ? "Browser session connected"
                : "Initialize an agent"
            }
          />
        </section>

        {/* 01 AGENT */}

        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
          <SectionTitle
            number="01"
            title="Agent Configuration"
            subtitle="Configure the autonomous intelligence persona."
          />

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <Field
              label="Agent Name"
              value={name}
              onChange={setName}
              placeholder="Ada"
            />

            <Field
              label="Domain"
              value={domain}
              onChange={setDomain}
              placeholder="AI Security"
            />

            <div className="flex items-end">
              <button
                onClick={initializeAgent}
                disabled={loadingAgent}
                className="w-full rounded-xl bg-cyan-500 px-5 py-3 font-bold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loadingAgent
                  ? "Initializing..."
                  : "Initialize Agent"}
              </button>
            </div>
          </div>

          {agentId && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Active Agent ID
                </div>

                <code className="mt-2 block text-sm text-cyan-300">
                  {agentId}
                </code>
              </div>

              <button
                onClick={clearSession}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-red-500 hover:text-red-400"
              >
                Clear Browser Session
              </button>
            </div>
          )}
        </section>

        {/* 02 SIGNAL INGESTION */}

        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
          <SectionTitle
            number="02"
            title="Signal Ingestion"
            subtitle="Feed observations directly into agent memory."
          />

          <div className="mt-6 flex gap-3">
            <input
              value={signal}
              onChange={(event) =>
                setSignal(event.target.value)
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  feedSignal();
                }
              }}
              placeholder="Enter threat signal or event..."
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-cyan-400"
            />

            <button
              onClick={feedSignal}
              disabled={loadingSignal}
              className="rounded-xl bg-emerald-500 px-6 py-3 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loadingSignal
                ? "Saving..."
                : "Feed Signal"}
            </button>
          </div>

          <div className="mt-7">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Agent Memory Store
              </h3>

              <div className="rounded-full bg-slate-800 px-3 py-1 text-sm font-bold text-cyan-300">
                {memories.length}
              </div>
            </div>

            {memories.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-500">
                No signals recorded yet.
              </div>
            ) : (
              <div className="max-h-[420px] space-y-3 overflow-y-auto pr-2">
                {memories.map((memory, index) => (
                  <div
                    key={memory.id || index}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex items-start gap-4">
                      <span className="rounded-lg bg-cyan-500/10 px-3 py-1 text-sm font-bold text-cyan-300">
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="text-slate-200">
                          {memory.topic}
                        </p>

                        {memory.decision && (
                          <span
                            className={
                              memory.decision === "published"
                                ? "mt-2 inline-block text-xs font-bold text-emerald-400"
                                : memory.decision === "rejected"
                                ? "mt-2 inline-block text-xs font-bold text-red-400"
                                : "mt-2 inline-block text-xs font-bold text-cyan-400"
                            }
                          >
                            {memory.decision.toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 03 DECISION ENGINE */}

        <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
          <SectionTitle
            number="03"
            title="Autonomous Decision Engine"
            subtitle="Analyze recent memory and live technology signals, score candidates, reject duplicates, and publish the strongest qualifying signal."
          />

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              onClick={executeDecisionLoop}
              disabled={loadingProcess}
              className="rounded-xl bg-violet-500 px-6 py-3 font-bold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loadingProcess
                ? "Analyzing..."
                : "Execute Decision Loop"}
            </button>

            <div className="text-sm text-slate-500">
              AI Provider:{" "}
              <span className="font-bold text-amber-400">
                FALLBACK / GEMINI
              </span>
            </div>
          </div>

          {actionPlan && (
            <div className="mt-6 rounded-xl border border-violet-500/20 bg-violet-500/5 p-5">
              <div className="mb-3 text-sm font-bold uppercase tracking-wider text-violet-300">
                Action Plan Output
              </div>

              <p className="whitespace-pre-wrap leading-7 text-slate-300">
                {actionPlan}
              </p>
            </div>
          )}
        </section>

        {/* 04 PUBLISHED FEED */}

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <SectionTitle
              number="04"
              title="Published Signal Feed"
              subtitle="Autonomous intelligence published by the agent."
            />

            <button
              onClick={() => loadAgentData()}
              disabled={loadingFeed}
              className="rounded-xl border border-slate-700 px-5 py-3 font-bold text-slate-200 transition hover:border-cyan-400 hover:text-cyan-300 disabled:opacity-50"
            >
              {loadingFeed ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {posts.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-500">
              No published posts yet.
              <br />
              Execute the decision loop to generate one.
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {posts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-6"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Published Signal
                    </span>

                    <time className="text-sm text-slate-500">
                      {new Date(
                        post.createdAt
                      ).toLocaleString()}
                    </time>
                  </div>

                  <p className="whitespace-pre-wrap leading-7 text-slate-200">
                    {post.text}
                  </p>

                  <div className="mt-6 border-t border-slate-800 pt-5">
                    <h4 className="mb-2 text-sm font-bold uppercase tracking-wider text-cyan-300">
                      Editorial Rationale
                    </h4>

                    <p className="leading-7 text-slate-400">
                      {post.rationale}
                    </p>
                  </div>

                  {post.sources?.length > 0 && (
                    <div className="mt-6 border-t border-slate-800 pt-5">
                      <h4 className="mb-3 text-sm font-bold uppercase tracking-wider text-cyan-300">
                        Sources
                      </h4>

                      <div className="space-y-2">
                        {post.sources.map(
                          (source, index) => (
                            <a
                              key={index}
                              href={source}
                              target="_blank"
                              rel="noreferrer"
                              className="block break-all text-sm text-cyan-400 underline decoration-cyan-500/40 underline-offset-4 hover:text-cyan-300"
                            >
                              {source}
                            </a>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="py-10 text-center text-sm text-slate-600">
          Signal Weaver · Autonomous Signal Intelligence Platform
        </footer>
      </div>
    </main>
  );
}

function SectionTitle({
  number,
  title,
  subtitle,
}: {
  number: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 font-bold text-cyan-300">
        {number}
      </div>

      <div>
        <h2 className="text-2xl font-bold">
          {title}
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </span>

      <input
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-cyan-400"
      />
    </label>
  );
}

function MetricCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string | number;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>

      <div className="mt-3 text-3xl font-bold text-cyan-300">
        {value}
      </div>

      <div className="mt-2 text-sm text-slate-500">
        {description}
      </div>
    </div>
  );
}