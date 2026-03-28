import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonStringify } from "@/lib/json";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const versions = await prisma.postVersion.findMany({
      where: { publishedContentId: parseInt(id) },
      orderBy: { versionNumber: "desc" },
    });

    return NextResponse.json(versions);
  } catch (error) {
    console.error("Error fetching versions:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const body = await request.json();
    const { postBody, hashtags, variantName } = body;

    // Get the latest version number
    const latestVersion = await prisma.postVersion.findFirst({
      where: { publishedContentId: parseInt(id) },
      orderBy: { versionNumber: "desc" },
    });

    const nextVersionNumber = (latestVersion?.versionNumber || 0) + 1;

    const version = await prisma.postVersion.create({
      data: {
        publishedContentId: parseInt(id),
        versionNumber: nextVersionNumber,
        postBody,
        hashtags: hashtags ? jsonStringify(hashtags) : null,
        charCount: postBody.length,
        changeReason: "ab_variation",
        isAbVariation: true,
        abVariantName: variantName,
        createdBy: "editor",
      },
    });

    return NextResponse.json(version);
  } catch (error) {
    console.error("Error creating version:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
