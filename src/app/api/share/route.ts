import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '../../../generated/prisma';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

export async function POST(request: Request) {
  try {
    const token = request.headers.get('Authorization')?.split(' ')[1];

    if (!token) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    let userId: string;
    try {
      const decodedToken: any = jwt.verify(token, process.env.JWT_SECRET!);
      userId = decodedToken.userId;
    } catch (error) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { fileId, folderId, expiresAt } = await request.json();

    if (!fileId && !folderId) {
      return NextResponse.json({ message: 'File ID or Folder ID is required' }, { status: 400 });
    }
    if (fileId && folderId) {
      return NextResponse.json({ message: 'Cannot share both a file and a folder simultaneously' }, { status: 400 });
    }

    let shareableItem: any;
    if (fileId) {
      shareableItem = await prisma.file.findUnique({
        where: { id: fileId, userId, isDeleted: false },
      });
      if (!shareableItem) {
        return NextResponse.json({ message: 'File not found or unauthorized' }, { status: 404 });
      }
    } else if (folderId) {
      shareableItem = await prisma.folder.findUnique({
        where: { id: folderId, userId, isDeleted: false },
      });
      if (!shareableItem) {
        return NextResponse.json({ message: 'Folder not found or unauthorized' }, { status: 404 });
      }
    }

    const shareToken = uuidv4();
    const newShareLink = await prisma.shareLink.create({
      data: {
        token: shareToken,
        fileId: fileId || null,
        folderId: folderId || null,
        userId,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
    });

    const shareUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/shared/${newShareLink.token}`;

    return NextResponse.json({ message: 'Share link generated successfully', shareUrl }, { status: 201 });
  } catch (error) {
    console.error('Error generating share link:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
