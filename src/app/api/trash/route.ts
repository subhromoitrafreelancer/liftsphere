import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { minioClient } from '../../../lib/minio';
import prisma from '../../../lib/prisma'; // Using the centralized prisma client

export async function GET(request: Request) {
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

    const deletedFolders = await prisma.folder.findMany({
      where: {
        userId,
        isDeleted: true,
      },
      select: {
        id: true,
        name: true,
        deletedAt: true,
      },
      orderBy: {
        deletedAt: 'desc',
      },
    });

    const deletedFiles = await prisma.file.findMany({
      where: {
        userId,
        isDeleted: true,
      },
      select: {
        id: true,
        name: true,
        deletedAt: true,
        size: true, // Include size
      },
      orderBy: {
        deletedAt: 'desc',
      },
    });

    const trashItems = [
      ...deletedFolders.map(folder => ({ ...folder, type: 'folder' as const })),
      ...deletedFiles.map(file => ({ ...file, type: 'file' as const })),
    ].sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime()); // Sort by deletedAt descending

    return NextResponse.json({ trashItems }, { status: 200 });
  } catch (error) {
    console.error('Error listing trash items:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  // Restore functionality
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

    const { id, type } = await request.json();

    if (!id || !type) {
      return NextResponse.json({ message: 'ID and type are required for restore' }, { status: 400 });
    }

    if (type === 'file') {
      const file = await prisma.file.findUnique({
        where: { id, userId, isDeleted: true },
      });

      if (!file) {
        return NextResponse.json({ message: 'File not found in trash or unauthorized' }, { status: 404 });
      }

      await prisma.file.update({
        where: { id },
        data: {
          isDeleted: false,
          deletedAt: null,
        },
      });

      return NextResponse.json({ message: 'File restored successfully' }, { status: 200 });
    } else if (type === 'folder') {
      const folder = await prisma.folder.findUnique({
        where: { id, userId, isDeleted: true },
      });

      if (!folder) {
        return NextResponse.json({ message: 'Folder not found in trash or unauthorized' }, { status: 404 });
      }

      // Function to restore a folder and its contents recursively
      const restoreFolderAndContents = async (folderId: string) => {
        await prisma.folder.update({
          where: { id: folderId },
          data: {
            isDeleted: false,
            deletedAt: null,
          },
        });

        await prisma.file.updateMany({
          where: { folderId: folderId, isDeleted: true },
          data: {
            isDeleted: false,
            deletedAt: null,
          },
        });

        const childFolders = await prisma.folder.findMany({
          where: { parentId: folderId, isDeleted: true },
        });

        for (const childFolder of childFolders) {
          await restoreFolderAndContents(childFolder.id);
        }
      };

      await restoreFolderAndContents(id);

      return NextResponse.json({ message: 'Folder and its contents restored successfully' }, { status: 200 });
    } else {
      return NextResponse.json({ message: 'Invalid type for restore' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error restoring item:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  // Permanent delete functionality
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

    const { id, type, emptyTrash } = await request.json();
    const bucketName = process.env.MINIO_BUCKET!;

    if (id && type) {
      if (type === 'file') {
        const file = await prisma.file.findUnique({
          where: { id, userId, isDeleted: true },
        });

        if (!file) {
          return NextResponse.json({ message: 'File not found in trash or unauthorized' }, { status: 404 });
        }

        // Delete from Minio
        await minioClient.removeObject(bucketName, file.key);

        // Delete from database
        await prisma.file.delete({
          where: { id },
        });

        return NextResponse.json({ message: 'File permanently deleted' }, { status: 200 });
      } else if (type === 'folder') {
        const folder = await prisma.folder.findUnique({
          where: { id, userId, isDeleted: true },
        });

        if (!folder) {
          return NextResponse.json({ message: 'Folder not found in trash or unauthorized' }, { status: 404 });
        }

        // Function to permanently delete a folder and its contents recursively
        const permanentDeleteFolderAndContents = async (folderId: string) => {
          const subFolder = await prisma.folder.findUnique({
            where: { id: folderId, userId, isDeleted: true },
            include: { files: true, children: true },
          });

          if (subFolder) {
            for (const file of subFolder.files) {
              await minioClient.removeObject(bucketName, file.key);
            }
            for (const childFolder of subFolder.children) {
              await permanentDeleteFolderAndContents(childFolder.id);
            }
            // Delete files from Minio before deleting their records from Prisma
            const filesToDelete = await prisma.file.findMany({ where: { folderId: folderId, isDeleted: true } });
            for (const file of filesToDelete) {
              await minioClient.removeObject(bucketName, file.key);
            }
            await prisma.file.deleteMany({ where: { folderId: folderId, isDeleted: true } });
            await prisma.folder.delete({ where: { id: folderId } });
          }
        };

        await permanentDeleteFolderAndContents(id);

        return NextResponse.json({ message: 'Folder and its contents permanently deleted' }, { status: 200 });
      } else {
        return NextResponse.json({ message: 'Invalid type for permanent delete' }, { status: 400 });
      }
    } else if (emptyTrash) {
      // Permanently delete all items in trash for the user
      const allDeletedFiles = await prisma.file.findMany({
        where: { userId, isDeleted: true },
      });
      for (const file of allDeletedFiles) {
        await minioClient.removeObject(bucketName, file.key);
      }
      await prisma.file.deleteMany({ where: { userId, isDeleted: true } });

      const allDeletedFolders = await prisma.folder.findMany({
        where: { userId, isDeleted: true },
      });
      for (const folder of allDeletedFolders) {
        // Recursively delete contents of each deleted folder from Minio and Prisma
        await permanentDeleteFolderAndContents(folder.id);
      }
      // After all folders and their contents are processed, delete any remaining top-level deleted folders
      await prisma.folder.deleteMany({ where: { userId, isDeleted: true } });

      return NextResponse.json({ message: 'Trash emptied successfully' }, { status: 200 });
    } else {
      return NextResponse.json({ message: 'File ID, Folder ID, or emptyTrash flag is required for permanent delete' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error permanently deleting item(s):', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
