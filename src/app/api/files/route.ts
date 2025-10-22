import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import prisma from '../../../lib/prisma';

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

    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get('parentId'); // Optional: for listing contents of a specific folder

    const folders = await prisma.folder.findMany({
      where: {
        userId,
        parentId: parentId === 'root' ? null : parentId, // 'root' can represent the top-level
        isDeleted: false,
      },
      orderBy: {
        name: 'asc',
      },
    });

    const files = await prisma.file.findMany({
      where: {
        userId,
        folderId: parentId === 'root' ? null : parentId, // 'root' can represent the top-level
        isDeleted: false,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return NextResponse.json({ folders, files }, { status: 200 });
  } catch (error) {
    console.error('Error listing files and folders:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
