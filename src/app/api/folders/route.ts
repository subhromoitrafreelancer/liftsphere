import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import prisma from '../../../lib/prisma';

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

    const { name, parentId } = await request.json();

    if (!name) {
      return NextResponse.json({ message: 'Folder name is required' }, { status: 400 });
    }

    // Check for duplicate folder name in the same parent directory
    const existingFolder = await prisma.folder.findFirst({
      where: {
        userId,
        name,
        parentId: parentId === 'root' ? null : parentId,
      },
    });

    if (existingFolder) {
      return NextResponse.json({ message: 'Folder with this name already exists' }, { status: 409 });
    }

    const newFolder = await prisma.folder.create({
      data: {
        name,
        userId,
        parentId: parentId === 'root' ? null : parentId,
      },
    });

    return NextResponse.json({ message: 'Folder created successfully', folder: newFolder }, { status: 201 });
  } catch (error) {
    console.error('Error creating folder:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
