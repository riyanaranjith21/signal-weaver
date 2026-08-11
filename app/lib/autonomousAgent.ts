import { prisma } from "@/app/lib/prisma";

type Candidate = {
  topic: string;
  summary: string;
  source: string;
  feedName?: string;
};

type ScoredCandidate = {
  candidate: Candidate;
  score: number;
  reasons: string[];
};

const SOURCE_FEEDS = [
  {
    name: "OpenAI",
    url: "https://openai.com/news/rss.xml",
  },
  {
    name: "Hugging Face",
    url: "https://huggingface.co/blog/feed.xml",
  },
  {
    name: "Google AI",
    url: "https://blog.google/technology/ai/rss/",
  },
];

const PUBLICATION_THRESHOLD = 60;
const MAX_ITEMS_PER_FEED = 8;

function cleanText(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const match = block.match(
    new RegExp(
      `<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`,
      "i"
    )
  );

  return match ? cleanText(match[1]) : "";
}

function extractLink(block: string): string {
  const normalLink = block.match(
    /<link(?:\s[^>]*)?>([\s\S]*?)<\/link>/i
  );

  if (normalLink?.[1]) {
    return cleanText(normalLink[1]);
  }

  const atomLink = block.match(
    /<link[^>]+href=["']([^"']+)["'][^>]*\/?>/i
  );

  if (atomLink?.[1]) {
    return atomLink[1].trim();
  }

  const guid = extractTag(block, "guid");

  if (/^https?:\/\//i.test(guid)) {
    return guid;
  }

  return "";
}

function normalizeUrl(url: string): string {
  const cleaned = url
    .replace(/^\[/, "")
    .replace(/\]\([^)]*\)$/, "")
    .trim();

  return cleaned;
}

function normalizeTopic(topic: string): string {
  return topic
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function topicWords(topic: string): string[] {
  const stopWords = new Set([
    "about",
    "after",
    "again",
    "also",
    "and",
    "are",
    "been",
    "being",
    "from",
    "have",
    "into",
    "more",
    "that",
    "their",
    "there",
    "these",
    "they",
    "this",
    "those",
    "with",
    "what",
    "when",
    "where",
    "which",
    "while",
    "will",
    "your",
  ]);

  return normalizeTopic(topic)
    .split(" ")
    .filter(
      (word) => word.length >= 5 && !stopWords.has(word)
    );
}

function similarityScore(a: string, b: string): number {
  const aWords = new Set(topicWords(a));
  const bWords = new Set(topicWords(b));

  if (aWords.size === 0 || bWords.size === 0) {
    return 0;
  }

  let intersection = 0;

  for (const word of aWords) {
    if (bWords.has(word)) {
      intersection++;
    }
  }

  const union = new Set([...aWords, ...bWords]).size;

  return union === 0 ? 0 : intersection / union;
}

async function discoverTopics(): Promise<Candidate[]> {
  const candidates: Candidate[] = [];

  for (const feed of SOURCE_FEEDS) {
    try {
      const response = await fetch(feed.url, {
        headers: {
          "User-Agent": "Signal-Weaver/1.0",
          Accept:
            "application/rss+xml, application/atom+xml, application/xml, text/xml",
        },
        cache: "no-store",
      });

      if (!response.ok) {
        console.error(
          `[Signal Weaver] ${feed.name} returned ${response.status}`
        );
        continue;
      }

      const xml = await response.text();

      let items =
        xml.match(/<item[\s\S]*?<\/item>/gi) || [];

      if (items.length === 0) {
        items =
          xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];
      }

      for (const item of items.slice(0, MAX_ITEMS_PER_FEED)) {
        const title = extractTag(item, "title");

        const description =
          extractTag(item, "description") ||
          extractTag(item, "summary") ||
          extractTag(item, "content");

        const link = normalizeUrl(extractLink(item));

        if (!title || !link) {
          continue;
        }

        candidates.push({
          topic: title,
          summary: description.slice(0, 700),
          source: link,
          feedName: feed.name,
        });
      }
    } catch (error) {
      console.error(
        `[Signal Weaver] Failed to read ${feed.name}:`,
        error
      );
    }
  }

  return candidates;
}

function scoreCandidate(
  candidate: Candidate,
  domain: string,
  previousTopics: string[]
): ScoredCandidate {
  let score = 0;
  const reasons: string[] = [];

  const isManualSignal =
    candidate.feedName === "Agent Memory" ||
    candidate.source === "internal://agent-memory";

  if (isManualSignal) {
    score += 35;
    reasons.push("Direct signal ingested through agent dashboard");
  }

  const text =
    `${candidate.topic} ${candidate.summary}`.toLowerCase();

  const domainWords = topicWords(domain);

  const relevantKeywords = [
    "ai",
    "artificial intelligence",
    "machine learning",
    "model",
    "agent",
    "agents",
    "llm",
    "security",
    "cyber",
    "cybersecurity",
    "vulnerability",
    "vulnerabilities",
    "threat",
    "attack",
    "safety",
    "alignment",
    "red team",
    "red teaming",
    "open source",
    "robot",
    "robotics",
    "developer",
    "research",
    "inference",
    "reasoning",
    "privacy",
    "identity",
    "autonomous",
    "technology",
    "prompt",
    "injection",
    "mitigation",
    "standard",
  ];

  const matchedKeywords = relevantKeywords.filter(
    (keyword) => text.includes(keyword)
  );

  if (matchedKeywords.length > 0) {
    score += Math.min(35, 15 + matchedKeywords.length * 4);
    reasons.push(
      `Strong AI/technology relevance (${matchedKeywords
        .slice(0, 4)
        .join(", ")})`
    );
  }

  const matchedDomainWords = domainWords.filter((word) =>
    text.includes(word)
  );

  if (matchedDomainWords.length > 0) {
    score += Math.min(30, matchedDomainWords.length * 12);
    reasons.push(`Matches the ${domain} domain`);
  }

  if (candidate.summary.length >= 50) {
    score += 10;
    reasons.push("Has enough source context for analysis");
  }

  const highImpactWords = [
    "security",
    "cyber",
    "vulnerability",
    "attack",
    "breach",
    "risk",
    "model",
    "agent",
    "research",
    "launch",
    "release",
    "evaluation",
    "safety",
    "prompt",
    "injection",
    "mitigation",
    "standard",
  ];

  const impactMatches = highImpactWords.filter((word) =>
    text.includes(word)
  );

  if (impactMatches.length >= 2 || isManualSignal) {
    score += 15;
    reasons.push("Contains multiple high-impact signals");
  }

  let duplicate = false;
  let strongestSimilarity = 0;

  for (const previousTopic of previousTopics) {
    // Skip checking exact duplicate string if candidate is the manual signal memory itself
    if (
      isManualSignal &&
      normalizeTopic(candidate.topic) === normalizeTopic(previousTopic)
    ) {
      continue;
    }

    const similarity = similarityScore(
      candidate.topic,
      previousTopic
    );

    strongestSimilarity = Math.max(
      strongestSimilarity,
      similarity
    );

    if (similarity >= 0.55) {
      duplicate = true;
      break;
    }
  }

  if (duplicate) {
    score -= 80;
    reasons.push(
      "Rejected because it is substantially similar to previous coverage"
    );
  } else if (strongestSimilarity >= 0.35) {
    score -= 15;
    reasons.push("Slightly overlaps with previous coverage");
  }

  score = Math.max(0, Math.min(100, score));

  return {
    candidate,
    score,
    reasons,
  };
}

async function generateActionPlan(
  agentName: string,
  domain: string,
  memories: string[]
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;

  const fallback =
    `[Autonomous Fallback] Agent [${agentName}] analyzed ` +
    `${memories.length} memory record(s). ` +
    `Recommended Action: Prioritize the highest-impact ` +
    `${domain} signal, assess its likely security and ecosystem ` +
    `implications, and define one concrete validation or mitigation step.`;

  if (!apiKey) {
    return fallback;
  }

  const prompt = `
You are ${agentName}, an autonomous AI security analyst specializing in ${domain}.

You are not a generic news summarizer.

Recent signals:
${memories.slice(0, 12).join("\n")}

Create a tactical action plan in exactly 2 sentences.

Sentence 1 must identify the most important risk or implication.
Sentence 2 must state a concrete next step for builders, researchers, or security teams.

Do not repeat the source headline.
Do not mention that you are an AI.
`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
      }
    );

    const data = await response.json();

    const generatedText =
      data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (response.ok && generatedText) {
      return generatedText.trim();
    }

    console.error(
      "[Signal Weaver] Gemini failed:",
      data.error?.message || response.statusText
    );

    return fallback;
  } catch (error) {
    console.error(
      "[Signal Weaver] Gemini connection error:",
      error
    );

    return fallback;
  }
}

function createPost(
  candidate: Candidate,
  agentName: string,
  domain: string,
  actionPlan: string
): string {
  const summary =
    candidate.summary ||
    "The development is worth monitoring as the AI security landscape continues to evolve.";

  return `Signal check: ${candidate.topic}

Why this matters to ${domain}: this is not just another technology announcement. It changes the assumptions security teams and builders should make about how capable AI systems are deployed and defended.

${summary}

Agent assessment:
${actionPlan}

My take: the useful question is not simply what happened, but what changes if this direction continues. I am watching the second-order effects — especially where increased capability creates a new security boundary.

— ${agentName}`;
}

function createRationale(
  candidate: Candidate,
  score: number,
  reasons: string[]
): string {
  const reasonText =
    reasons.length > 0
      ? reasons.join("; ")
      : "The candidate met the minimum editorial standard.";

  return (
    `Selected because it scored ${score}/100 against the persona's ` +
    `editorial standards. ${reasonText}. ` +
    `It was compared with recent agent memory and previously published ` +
    `topics so substantially repeated coverage could be rejected. ` +
    `The source is a live technology feed and was selected because it ` +
    `provides a current signal relevant to the agent's domain.`
  );
}

export async function runAutonomousCycle(
  agentId: string
): Promise<boolean> {
  const agent = await prisma.agent.findUnique({
    where: {
      id: agentId,
    },
    include: {
      posts: {
        orderBy: {
          createdAt: "desc",
        },
        take: 30,
      },
    },
  });

  if (!agent) {
    console.error(
      `[Signal Weaver] Agent ${agentId} was not found.`
    );

    return false;
  }

  const memories = await prisma.memory.findMany({
    where: {
      agentId,
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 50,
  });

  // Only pass previously published post texts for deduplication, not the raw memory ingest table
  const previousTopics = [
    ...agent.posts.map((post) => post.text),
  ];

  const liveCandidates = await discoverTopics();

  const manualCandidates: Candidate[] = memories
    .filter(
      (memory) => memory.decision === "received"
    )
    .map((memory) => ({
      topic: memory.topic,
      summary:
        "Signal received directly through the Signal Weaver ingestion interface.",
      source: "internal://agent-memory",
      feedName: "Agent Memory",
    }));

  const allCandidates = [
    ...manualCandidates,
    ...liveCandidates,
  ];

  if (allCandidates.length === 0) {
    console.log(
      "[Signal Weaver] No candidates discovered."
    );

    return false;
  }

  const scored = allCandidates
    .map((candidate) =>
      scoreCandidate(
        candidate,
        agent.domain,
        previousTopics
      )
    )
    .sort((a, b) => b.score - a.score);

  const qualifyingCandidate = scored.find(
    (item) => item.score >= PUBLICATION_THRESHOLD
  );

  for (const item of scored) {
    if (
      !qualifyingCandidate ||
      item.candidate.topic !==
        qualifyingCandidate.candidate.topic
    ) {
      const alreadyRejected = memories.some(
        (memory) =>
          memory.topic === item.candidate.topic &&
          memory.decision === "rejected"
      );

      if (!alreadyRejected && item.score < PUBLICATION_THRESHOLD) {
        await prisma.memory.create({
          data: {
            agentId,
            topic: item.candidate.topic,
            decision: "rejected",
            reason:
              `Editorial score ${item.score}/100. ` +
              `Rejected because it did not meet the publication threshold. ` +
              item.reasons.join("; "),
          },
        });
      }
    }
  }

  if (!qualifyingCandidate) {
    console.log(
      "[Signal Weaver] No candidate met publication standards."
    );

    return false;
  }

  const candidate = qualifyingCandidate.candidate;
  const score = qualifyingCandidate.score;

  const alreadyPublished = agent.posts.some(
    (post) =>
      similarityScore(candidate.topic, post.text) >= 0.55
  );

  if (alreadyPublished) {
    console.log(
      `[Signal Weaver] Duplicate blocked: ${candidate.topic}`
    );

    return false;
  }

  const recentSignals = memories
    .slice(0, 12)
    .map((memory) => memory.topic);

  const actionPlan = await generateActionPlan(
    agent.name,
    agent.domain,
    recentSignals
  );

  const postText = createPost(
    candidate,
    agent.name,
    agent.domain,
    actionPlan
  );

  const rationale = createRationale(
    candidate,
    score,
    qualifyingCandidate.reasons
  );

  await prisma.post.create({
    data: {
      id: crypto.randomUUID(),
      agentId,
      text: postText,
      rationale,
      sources: JSON.stringify([
        normalizeUrl(candidate.source),
      ]),
    },
  });

  await prisma.memory.create({
    data: {
      agentId,
      topic: candidate.topic,
      decision: "published",
      reason:
        `Published with editorial score ${score}/100. ` +
        `Source: ${normalizeUrl(candidate.source)}`,
    },
  });

  console.log(
    `[Signal Weaver] Published: ${candidate.topic} (${score}/100)`
  );

  return true;
}