// Signal Weaver autonomous decision loop
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { runAutonomousCycle } from "@/app/lib/autonomousAgent";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { agentId } = body;

    if (!agentId) {
      return NextResponse.json(
        {
          error: "agentId is required",
        },
        {
          status: 400,
        }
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
        {
          status: 404,
        }
      );
    }

    /*
     * Execute the autonomous decision cycle.
     *
     * The cycle:
     * 1. Reads agent memory
     * 2. Discovers live technology signals
     * 3. Scores candidates
     * 4. Rejects duplicates / low-score candidates
     * 5. Publishes the strongest qualifying signal
     */
    const published = await runAutonomousCycle(agentId);

    const memories = await prisma.memory.findMany({
      where: {
        agentId,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 30,
    });

    const latestPost = await prisma.post.findFirst({
      where: {
        agentId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      agentId,
      status: "active",
      memoryCount: memories.length,
      memorySummary: memories.map(
        (memory) => memory.topic
      ),
      published,
      latestPost: latestPost
        ? {
            id: latestPost.id,
            createdAt:
              latestPost.createdAt.toISOString(),
            text: latestPost.text,
            rationale: latestPost.rationale,
            sources: (() => {
              try {
                return JSON.parse(latestPost.sources);
              } catch {
                return [];
              }
            })(),
          }
        : null,
    });
  } catch (error: any) {
    console.error(
      "[Signal Weaver] Agent processing error:",
      error
    );

    return NextResponse.json(
      {
        error: "Failed to process agent action",
        details: error?.message,
      },
      {
        status: 500,
      }
    );
  }
}