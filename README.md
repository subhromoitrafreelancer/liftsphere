# Dropbox Clone

This project is a functional Dropbox clone built with a modern tech stack, allowing users to securely store, manage, and access their files from anywhere.

## Disclaimer

This project is a clone of Dropbox and is intended for educational purposes only. It is not affiliated with Dropbox in any way.

## Key Technologies

*   **Frontend:** Next.js (React)
*   **Backend:** Next.js API Routes
*   **Database:** PostgreSQL
*   **Object Storage:** Minio (S3-compatible)
*   **ORM:** Prisma

## Core Features

*   **User Authentication:** Sign up, sign in, and sign out functionality.
*   **File and Folder Management:**
    *   List, create, upload, download, delete, and rename files and folders.
    *   Move files and folders between directories.
*   **Trash/Recycle Bin:** Move files and folders to the trash and restore them or permanently delete them.
*   **Sharing:** Generate shareable links for files and folders.

## Architecture

The application follows a client-server architecture:

*   The **Next.js Frontend** handles the user interface and interactions.
*   The **Next.js Backend (API Routes)** provides the API for the frontend, manages business logic, and interacts with the database and object storage.
*   **PostgreSQL** stores all metadata related to users, files, and folders.
*   **Minio** acts as the S3-compatible object storage for the actual file content.

## Getting Started

### Prerequisites

*   Docker and Docker Compose
*   Node.js and pnpm

### Installation

1.  Clone the repository:
    ```bash
    git clone <repository-url>
    ```
2.  Install dependencies:
    ```bash
    pnpm install
    ```

### Running the Application

1.  Start the Docker services (PostgreSQL and Minio):
    ```bash
    docker-compose up -d
    ```
2.  Run the development server:
    ```bash
    pnpm dev
    ```

The application will be available at `http://localhost:3000`.

## Environment Variables

The project uses environment variables for database and Minio configuration. These are stored in `.env.local`.

```
# PostgreSQL
POSTGRES_URL="postgresql://user:password@localhost:5432/dropbox_clone"

# Minio
MINIO_ENDPOINT="127.0.0.1"
MINIO_PORT="9000"
MINIO_ACCESS_KEY="minioadmin"
MINIO_SECRET_KEY="minioadmin"
MINIO_BUCKET="dropbox-clone"
MINIO_USE_SSL=false
```

## API Endpoints

The following API endpoints are available:

*   `/api/auth/signup`
*   `/api/auth/signin`
*   `/api/delete`
*   `/api/download-url`
*   `/api/files`
*   `/api/folder-details`
*   `/api/folders`
*   `/api/move`
*   `/api/rename`
*   `/api/share`
*   `/api/shared/[token]`
*   `/api/trash`
*   `/api/upload-complete`
*   `/api/upload-url`

## Database Schema

The database schema is defined in `prisma/schema.prisma`.

```prisma
// This is your Prisma schema file,
// learn more about it in the docs: https://pris.ly/d/prisma-schema

// Looking for ways to speed up your queries, or scale easily with your serverless or edge functions?
// Try Prisma Accelerate: https://pris.ly/cli/accelerate-init

generator client {
  provider = "prisma-client-js"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
  url      = env("POSTGRES_URL")
}

model User {
  id        String   @id @default(uuid())
  email     String   @unique
  password  String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  folders   Folder[]
  files     File[]
  shareLinks ShareLink[]
}

model Folder {
  id        String   @id @default(uuid())
  name      String
  userId    String
  parentId  String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  isDeleted Boolean  @default(false)
  deletedAt DateTime?

  user   User    @relation(fields: [userId], references: [id])
  parent Folder? @relation("FolderChildren", fields: [parentId], references: [id])
  children Folder[] @relation("FolderChildren")
  files    File[]
  shareLinks ShareLink[]
}

model File {
  id        String   @id @default(uuid())
  name      String
  key       String   @unique // Minio object key
  size      Int
  mimetype  String
  userId    String
  folderId  String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  isDeleted Boolean  @default(false)
  deletedAt DateTime?

  user   User    @relation(fields: [userId], references: [id])
  folder Folder? @relation(fields: [folderId], references: [id])
  shareLinks ShareLink[]
}

model ShareLink {
  id          String    @id @default(uuid())
  token       String    @unique
  fileId      String?
  folderId    String?
  userId      String
  expiresAt   DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  accessCount Int       @default(0)

  user   User    @relation(fields: [userId], references: [id])
  file   File?   @relation(fields: [fileId], references: [id])
  folder Folder? @relation(fields: [folderId], references: [id])
}
```

## Development Conventions

*   **Frontend Development:** React components within the Next.js framework.
*   **Backend Development:** Next.js API Routes for server-side logic and API endpoints.
*   **Database Interactions:** Direct interaction with PostgreSQL for metadata storage.
*   **File Storage:** All actual file content is stored in Minio, accessed via presigned URLs generated by the backend.
*   **Code Style:** Adhere to standard Next.js/React best practices.
*   **Testing:** (TODO: Establish testing framework and conventions.)