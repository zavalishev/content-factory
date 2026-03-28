import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonStringify } from "@/lib/json";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const post = await prisma.publishedContent.findUnique({
      where: { id: parseInt(id) },
      include: {
        contentPlan: true,
        versions: {
          orderBy: { versionNumber: "desc" },
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json(post);
  } catch (error) {
    console.error("Error fetching post:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const body = await request.json();
    const { postBody, hashtags } = body;

    // Get current post for version history
    const currentPost = await prisma.publishedContent.findUnique({
      where: { id: parseInt(id) },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
    });

    if (!currentPost) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Create version before updating
    const nextVersionNumber = (currentPost.versions[0]?.versionNumber || 0) + 1;

    await prisma.postVersion.create({
      data: {
        publishedContentId: parseInt(id),
        versionNumber: nextVersionNumber,
        postBody: currentPost.postBody,
        hashtags: currentPost.hashtags,
        charCount: currentPost.charCount,
        changeReason: "manual_edit",
        createdBy: "editor",
      },
    });

    // Update post
    const updatedPost = await prisma.publishedContent.update({
      where: { id: parseInt(id) },
      data: {
        postBody,
        hashtags: hashtags ? jsonStringify(hashtags) : undefined,
        charCount: postBody.length,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json(updatedPost);
  } catch (error) {
    console.error("Error updating post:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
