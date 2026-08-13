export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";

const PUBLISH_INTERVAL_MS = 5 * 60 * 1000;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get("agentId");

    if (!agentId) {
      return NextResponse.json(
        {
          error: "agentId is required",
        },
        { status: 400 }
      );
    }

    const agent = await prisma.agent.findUnique({
      where: {
        id: agentId,
      },
    });

    if (!agent) {
      return NextResponse.json(
        {
          error: "Agent not found in database",
        },
        { status: 404 }
      );
    }

    /*
     * IMPORTANT:
     * GET /feed is now READ-ONLY.
     *
     * It does NOT run the autonomous decision cycle.
     * Publishing should only happen through POST /process.
     *
     * This prevents refreshing the dashboard from creating
     * additional published signals.
     */

    const posts = await prisma.post.findMany({
      where: {
        agentId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const formattedPosts = posts.map((post) => {
      let sources: string[] = [];

      try {
        const parsed = JSON.parse(post.sources);

        if (Array.isArray(parsed)) {
          sources = parsed.map((source) =>
            typeof source === "string"
              ? source
                  .replace(/^\[/, "")
                  .replace(/\]\([^)]*\)$/, "")
                  .trim()
              : String(source)
          );
        }
      } catch {
        sources = [];
      }

      return {
        id: post.id,
        createdAt: post.createdAt.toISOString(),
        text: post.text,
        rationale: post.rationale,
        sources,
      };
    });

    const latestPost = posts[0] ?? null;

    return NextResponse.json({
      posts: formattedPosts,

      autonomous: {
        cycleChecked: false,
        published: false,

        /*
         * This value is informational only.
         * /feed never publishes.
         */
        nextCheckAfterMs: PUBLISH_INTERVAL_MS,

        latestPublication: latestPost
          ? latestPost.createdAt.toISOString()
          : null,
      },
    });
  } catch (error) {
    console.error(
      "[Signal Weaver] Feed retrieval error:",
      error
    );

    return NextResponse.json(
      {
        error: "Failed to retrieve feed",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { agentId, signal } = body;

    if (!agentId) {
      return NextResponse.json(
        {
          error: "agentId is required",
        },
        { status: 400 }
      );
    }

    if (
      typeof signal !== "string" ||
      !signal.trim()
    ) {
      return NextResponse.json(
        {
          error: "signal is required",
        },
        { status: 400 }
      );
    }

    const agent = await prisma.agent.findUnique({
      where: {
        id: agentId,
      },
    });

    if (!agent) {
      return NextResponse.json(
        {
          error: "Agent not found in database",
        },
        { status: 404 }
      );
    }

    const memory = await prisma.memory.create({
      data: {
        agentId,
        topic: signal.trim(),
        decision: "received",
        reason:
          "Signal manually ingested through the Signal Weaver dashboard.",
      },
    });

    return NextResponse.json({
      success: true,
      memory: {
        id: memory.id,
        topic: memory.topic,
        decision: memory.decision,
        createdAt:
          memory.createdAt.toISOString(),
      },
    });
  } catch (error: any) {
    console.error(
      "[Signal Weaver] Signal ingestion error:",
      error
    );

    return NextResponse.json(
      {
        error: "Failed to feed signal",
        details: error?.message,
      },
      { status: 500 }
    );
  }
}