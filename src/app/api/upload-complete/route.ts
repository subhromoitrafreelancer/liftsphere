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

    const { objectKey, filename, mimetype, size, folderId } = await request.json();

    if (!objectKey || !filename || !mimetype || !size) {
      return NextResponse.json({ message: 'Missing required file metadata' }, { status: 400 });
    }

    const newFile = await prisma.file.create({
      data: {
        name: filename,
        key: objectKey,
        mimetype,
        size,
        userId,
        folderId: folderId === 'root' ? null : folderId,
      },
    });

    return NextResponse.json({ message: 'File metadata saved successfully', file: newFile }, { status: 201 });
  } catch (error) {
    console.error('Error saving file metadata:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
