import { NextRequest, NextResponse } from 'next/server';
import prisma from '../../../../lib/prisma';
import { minioClient } from '../../../../lib/minio';

export async function GET(req: NextRequest, { params }: { params: { token: string } }) {
  const { token } = params;

  try {
    const shareLink = await prisma.shareLink.findUnique({
      where: { token },
      include: { file: true, folder: true },
    });

    if (!shareLink) {
      return NextResponse.json({ message: 'Link not found' }, { status: 404 });
    }

    // Optionally, check for expiration
    if (shareLink.expiresAt && new Date(shareLink.expiresAt) < new Date()) {
      return NextResponse.json({ message: 'Link expired' }, { status: 410 });
    }

    // Increment access count
    await prisma.shareLink.update({
      where: { id: shareLink.id },
      data: { accessCount: { increment: 1 } },
    });

    if (shareLink.file) {
      const presignedUrl = await minioClient.presignedGetObject(
        process.env.MINIO_BUCKET!,
        shareLink.file.key,
        24 * 60 * 60 // 24 hours
      );

      return NextResponse.json({ file: shareLink.file, downloadUrl: presignedUrl });
    }

    if (shareLink.folder) {
      const files = await prisma.file.findMany({
        where: { folderId: shareLink.folder.id, isDeleted: false },
        orderBy: { createdAt: 'desc' },
      });

      const filesWithUrls = await Promise.all(
        files.map(async (file) => {
          const presignedUrl = await minioClient.presignedGetObject(
            process.env.MINIO_BUCKET!,
            file.key,
            24 * 60 * 60 // 24 hours
          );
          return { ...file, downloadUrl: presignedUrl };
        })
      );

      const folders = await prisma.folder.findMany({
        where: { parentId: shareLink.folder.id, isDeleted: false },
        orderBy: { createdAt: 'desc' },
      });

      return NextResponse.json({ folder: shareLink.folder, files: filesWithUrls, folders });
    }

    return NextResponse.json({ message: 'No file or folder associated with this link' }, { status: 404 });

  } catch (error) {
    console.error('Error fetching shared item:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}