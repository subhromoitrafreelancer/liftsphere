import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '../../../generated/prisma';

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

    const { id, type, newName } = await request.json();

    if (!id || !type || !newName) {
      return NextResponse.json({ message: 'ID, type, and new name are required' }, { status: 400 });
    }

    if (type === 'file') {
      const file = await prisma.file.findUnique({
        where: { id, userId, isDeleted: false },
      });

      if (!file) {
        return NextResponse.json({ message: 'File not found or unauthorized' }, { status: 404 });
      }

      // Check for duplicate file name in the same folder
      const existingFile = await prisma.file.findFirst({
        where: {
          name: newName,
          folderId: file.folderId,
          userId,
          isDeleted: false,
        },
      });

      if (existingFile) {
        return NextResponse.json({ message: 'File with this name already exists in this folder' }, { status: 409 });
      }

      const updatedFile = await prisma.file.update({
        where: { id },
        data: { name: newName },
      });

      return NextResponse.json({ message: 'File renamed successfully', item: updatedFile }, { status: 200 });
    } else if (type === 'folder') {
      const folder = await prisma.folder.findUnique({
        where: { id, userId, isDeleted: false },
      });

      if (!folder) {
        return NextResponse.json({ message: 'Folder not found or unauthorized' }, { status: 404 });
      }

      // Check for duplicate folder name in the same parent directory
      const existingFolder = await prisma.folder.findFirst({
        where: {
          name: newName,
          parentId: folder.parentId,
          userId,
          isDeleted: false,
        },
      });

      if (existingFolder) {
        return NextResponse.json({ message: 'Folder with this name already exists in this directory' }, { status: 409 });
      }

      const updatedFolder = await prisma.folder.update({
        where: { id },
        data: { name: newName },
      });

      return NextResponse.json({ message: 'Folder renamed successfully', item: updatedFolder }, { status: 200 });
    } else {
      return NextResponse.json({ message: 'Invalid item type' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error renaming item:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
