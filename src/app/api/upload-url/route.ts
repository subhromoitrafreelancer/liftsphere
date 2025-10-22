import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { minioClient } from '../../../lib/minio';
import { v4 as uuidv4 } from 'uuid';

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

    const { filename, mimetype, folderId } = await request.json();

    if (!filename || !mimetype) {
      return NextResponse.json({ message: 'Filename and mimetype are required' }, { status: 400 });
    }

    const objectKey = `${userId}/${folderId || 'root'}/${uuidv4()}-${filename}`;
    const bucketName = process.env.MINIO_BUCKET!;

    // Ensure the bucket exists
    const bucketExists = await minioClient.bucketExists(bucketName);
    if (!bucketExists) {
      await minioClient.makeBucket(bucketName, 'us-east-1'); // You can specify a region
    }

    const presignedUrl = await minioClient.presignedPutObject(bucketName, objectKey, 60 * 5, {
      'Content-Type': mimetype,
    });

    return NextResponse.json({ presignedUrl, objectKey }, { status: 200 });
  } catch (error) {
    console.error('Error generating presigned upload URL:', error);
    return NextResponse.json({ message: 'Something went wrong' }, { status: 500 });
  }
}
