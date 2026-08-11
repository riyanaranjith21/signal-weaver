export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const persona = body.persona || {};
    const name = persona.name || "Ada";
    const domain = persona.domain || "AI Security";

    const agentId = crypto.randomUUID();

    const agent = await prisma.agent.create({
      data: {
        id: agentId,
        name,
        domain,
      },
    });

    return NextResponse.json({
      agentId: agent.id,
      name: agent.name,
      domain: agent.domain,
    });
  } catch (error: any) {
    console.error("Agent initialization error:", error);

    return NextResponse.json(
      {
        error: "Failed to initialize agent",
        details: error?.message,
      },
      { status: 500 }
    );
  }
}