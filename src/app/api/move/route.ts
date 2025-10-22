import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import prisma from '../../../../lib/prisma';

export async function PUT(request: Request) {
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

    const { id, type, newParentId } = await request.json();

    if (!id || !type) {
      return NextResponse.json({ message: 'ID and type are required' }, { status: 400 });
    }

    if (type === 'file') {
      const file = await prisma.file.findUnique({
        where: { id, userId, isDeleted: false },
      });

      if (!file) {
        return NextResponse.json({ message: 'File not found or unauthorized' }, { status: 404 });
      }

      await prisma.file.update({
        where: { id },
        data: {
          folderId: newParentId === 'root' ? null : newParentId,
        },
      });

      return NextResponse.json({ message: 'File moved successfully' }, { status: 200 });
    } else if (type === 'folder') {
      const folder = await prisma.folder.findUnique({
        where: { id, userId, isDeleted: false },
      });

      if (!folder) {
        return NextResponse.json({ message: 'Folder not found or unauthorized' }, { status: 404 });
      }

      // Prevent moving a folder into itself or its descendants
      if (newParentId && newParentId !== 'root') {
        let current = newParentId;
        while (current) {
          if (current === id) {
            return NextResponse.json({ message: 'Cannot move a folder into itself or its descendant' }, { status: 400 });
          }
          const parentFolder = await prisma.folder.findUnique({
            where: { id: current },
            select: { parentId: true },
          });
          current = parentFolder?.parentId || null;
        }
      }

      await prisma.folder.update({
        where: { id },
        data: {
          parentId: newParentId === 'root' ? null : newParentId,
        },
      });

      return NextResponse.json({ message: 'Folder moved successfully' }, { status: 200 });
    } else {
      return NextResponse.json({ message: 'Invalid type for move operation' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error moving item:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
