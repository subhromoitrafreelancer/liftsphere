import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { minioClient } from '../../../lib/minio';
import { PrismaClient } from '../../../generated/prisma';

const prisma = new PrismaClient();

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
    const fileId = searchParams.get('fileId');

    if (!fileId) {
      return NextResponse.json({ message: 'File ID is required' }, { status: 400 });
    }

    const file = await prisma.file.findUnique({
      where: { id: fileId, userId },
    });

    if (!file) {
      return NextResponse.json({ message: 'File not found or unauthorized' }, { status: 404 });
    }

    const bucketName = process.env.MINIO_BUCKET!;
    const presignedUrl = await minioClient.presignedGetObject(bucketName, file.key, 60 * 5); // 5 minutes expiry

    return NextResponse.json({ presignedUrl, filename: file.name }, { status: 200 });
  } catch (error) {
    console.error('Error generating presigned download URL:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
