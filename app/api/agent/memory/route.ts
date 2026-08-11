// app/api/agent/memory/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma"; // Adjust path if needed

export async function POST(req: Request) {
  try {
    const { agentId, topic } = await req.json();

    if (!agentId || !topic) {
      return NextResponse.json(
        { error: "agentId and topic are required" },
        { status: 400 }
      );
    }

    const memory = await prisma.memory.create({
      data: {
        agentId,
        topic,
        decision: "received",
        reason: "Manually ingested signal via dashboard UI",
      },
    });

    return NextResponse.json({ success: true, memory });
  } catch (error) {
    console.error("Memory ingestion error:", error);
    return NextResponse.json(
      { error: "Failed to store memory" },
      { status: 500 }
    );
  }
}