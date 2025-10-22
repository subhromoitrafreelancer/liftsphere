import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '../../../generated/prisma';

const prisma = new PrismaClient();

export async function DELETE(request: Request) {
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

    const { fileId, folderId } = await request.json();

    if (fileId) {
      const file = await prisma.file.findUnique({
        where: { id: fileId, userId, isDeleted: false },
      });

      if (!file) {
        return NextResponse.json({ message: 'File not found or unauthorized' }, { status: 404 });
      }

      await prisma.file.update({
        where: { id: fileId },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
        },
      });

      return NextResponse.json({ message: 'File moved to trash successfully' }, { status: 200 });
    } else if (folderId) {
      const folder = await prisma.folder.findUnique({
        where: { id: folderId, userId, isDeleted: false },
      });

      if (!folder) {
        return NextResponse.json({ message: 'Folder not found or unauthorized' }, { status: 404 });
      }

      // Function to soft delete a folder and its contents recursively
      const softDeleteFolderAndContents = async (id: string) => {
        await prisma.folder.update({
          where: { id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });

        await prisma.file.updateMany({
          where: { folderId: id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });

        const childFolders = await prisma.folder.findMany({
          where: { parentId: id, isDeleted: false },
        });

        for (const childFolder of childFolders) {
          await softDeleteFolderAndContents(childFolder.id);
        }
      };

      await softDeleteFolderAndContents(folderId);

      return NextResponse.json({ message: 'Folder and its contents moved to trash successfully' }, { status: 200 });
    } else {
      return NextResponse.json({ message: 'File ID or Folder ID is required' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error moving to trash:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}