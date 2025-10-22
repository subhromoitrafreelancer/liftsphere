### Architecture and Development Plan

This document outlines the technical architecture and the phased development plan for the Dropbox clone project.

#### Architecture

The architecture is designed to be simple, scalable, and easy to develop. It consists of four main components:

1.  **Frontend (Client):**
    *   **Framework:** Next.js with React.
    *   **Responsibilities:**
        *   Render the user interface.
        *   Handle user interactions (e.g., clicks, forms, drag-and-drop).
        *   Make API calls to the backend.
        *   Manage client-side state.

2.  **Backend (Server):**
    *   **Framework:** Next.js API Routes.
    *   **Responsibilities:**
        *   Provide a RESTful API for the frontend.
        *   Handle business logic (user authentication, file/folder operations).
        *   Interact with the database (PostgreSQL).
        *   Communicate with the object storage service (Minio) to get signed URLs for uploads/downloads.

3.  **Database:**
    *   **System:** PostgreSQL.
    *   **Responsibilities:**
        *   Store metadata about users (credentials, profiles).
        *   Store metadata about files and folders (names, paths, sizes, relationships).

4.  **Object Storage:**
    *   **System:** Minio.
    *   **Responsibilities:**
        *   Store the actual file content securely.
        *   Provide an S3-compatible API for file operations.

#### System Diagram

```
+-----------------+      +------------------------+
|                 |      |                        |
|   User Browser  |----->|   Next.js Frontend     |
| (React Client)  |      | (Vercel/Node.js)       |
|                 |      |                        |
+-----------------+      +-----------+------------+
                                     |
                                     | (API Calls)
                                     v
+-----------------+      +-----------+------------+
|                 |      |                        |
| Minio Server    |<---->|   Next.js Backend      |
| (File Storage)  |      |   (API Routes)         |
|                 |      |                        |
+-----------------+      +-----------+------------+
                                     |
                                     | (DB Queries)
                                     v
                             +-------+--------+
                             |                |
                             |   PostgreSQL   |
                             |   Database     |
                             |                |
                             +----------------+
```

---

#### Development Plan

The project will be developed in phases to ensure a structured and iterative process.

**Phase 1: Project Setup & Infrastructure**

*   [x] Initialize a new Next.js application.
*   [x] Set up a `docker-compose.yml` file to run PostgreSQL and Minio services locally.
*   [x] Establish a connection to the PostgreSQL database from the Next.js backend.
*   [x] Configure the Minio client in the Next.js backend.
*   [x] Create initial database schemas/migrations for users, files, and folders.

**Phase 2: User Authentication**

*   [x] **Backend:**
    *   [x] Create API routes for user registration (`/api/auth/signup`).
    *   [x] Create API routes for user login (`/api/auth/signin`).
    *   [x] Implement password hashing (e.g., using `bcrypt`).
    *   [x] Implement session management (e.g., using `next-auth` or JWTs).
*   [x] **Frontend:**
    *   [x] Create a sign-up page.
    *   [x] Create a sign-in page.
    *   [x] Implement protected routes that require authentication.

**Phase 3: Core File & Folder Management**

*   [x] **Backend:**
    *   [x] API route to list files and folders for the authenticated user.
    *   [x] API route to create a new folder.
    *   [x] API route to generate a presigned URL for file uploads to Minio.
    *   [x] API route to handle the callback after a file upload is complete (to save metadata).
    *   [x] API route to generate a presigned URL for file downloads.
    *   [x] API route to delete a file or folder.
*   [x] **Frontend:**
    *   [x] Create the main dashboard page to display files and folders.
    *   [x] Implement the UI for creating folders.
    *   [x] Implement the file upload mechanism using the presigned URL.
    *   [x] Implement the download and delete functionality.

**Phase 4: Refinements**

*   [ ] Add UI feedback (toasts, loading spinners).
*   [x] Implement file/folder renaming.
*   [x] Improve styling and user experience. (Fixed back button functionality)
*   [x] Implement treeview for file/folder management.
*   [ ] Write tests for critical components.

**Advanced Features**

*   [x] Generate shareable links for files and folders.
    *   [x] Backend: `ShareLink` model, `/api/share` (POST), `/api/shared/[token]` (GET).
    *   [x] Frontend: "Share" button on dashboard, modal to display link.

**Trash/Recycle Bin**

*   [x] **Backend:**
    *   [x] API route to list deleted files and folders (`/api/trash` GET).
    *   [x] API route to restore deleted files and folders (`/api/trash` PUT).
    *   [x] API route to permanently delete files and folders (`/api/trash` DELETE).
*   [x] **Frontend:**
    *   [x] Create a Trash page (`/trash`) to display deleted items.
    *   [x] Implement UI for restoring and permanently deleting items.
    *   [x] Add a navigation link to the Trash page from the dashboard.
