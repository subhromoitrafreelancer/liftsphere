### Dropbox Clone: Feature and Requirement Specification

#### Business Requirements:

1.  **Core Functionality:** The application will provide a secure and reliable platform for users to store, manage, and access their files from anywhere.
2.  **User Base:** The initial target is individual users who need a personal cloud storage solution.
3.  **Technology Stack:** The application will be built using Next.js for the frontend, a Node.js backend (as part of Next.js), PostgreSQL for the database, and Minio for object storage.
4.  **Monetization:** (Future) The platform could be monetized through subscription plans offering different storage tiers.

#### Core Features (MVP - Minimum Viable Product):

1.  **User Authentication:**
    *   New user registration (Sign Up).
    *   Existing user login (Sign In).
    *   User session management (e.g., using JWTs).
    *   User logout.
2.  **File & Folder Management:**
    *   List all files and folders in the user's root directory.
    *   Create new folders.
    *   Upload files.
    *   Download files.
    *   Delete files and folders.
    *   Rename files and folders.
3.  **Storage:**
    *   Integration with a Minio server for S3-compatible object storage.
    *   Secure storage of user files.

#### Advanced Features (Post-MVP):

1.  **File & Folder Sharing:**
    *   Generate shareable links for files and folders.
    *   Set permissions for shared links (e.g., view-only, password-protected).
    *   Share files/folders directly with other registered users.
2.  **Search:**
    *   Full-text search for file and folder names.
3.  **File Previews:**
    *   In-browser previews for common file types (images, PDFs, text files).
4.  **Versioning:**
    *   Keep a history of file versions and allow users to restore previous versions.
5.  **Trash/Recycle Bin:**
    *   Move deleted files to a trash folder instead of permanent deletion.
    *   Allow users to restore files from the trash or empty it.
6.  **User Profiles & Settings:**
    *   Allow users to view their storage usage.
    *   Change password and other account settings.

#### Feature Requirements (for MVP):

1.  **User Authentication:**
    *   The system must securely store user credentials (e.g., hashed passwords).
    *   Upon successful login, a session token should be generated and used for subsequent authenticated requests.
2.  **File Listing:**
    *   The main view should display a list of the user's files and folders in their current directory.
    *   Each item should show its name, last modified date, and size.
3.  **File Upload:**
    *   Users must be able to select one or more files from their local machine to upload.
    *   A progress indicator should be shown during the upload process.
4.  **Folder Creation:**
    *   Users should be able to create a new folder within the current directory.
5.  **File/Folder Deletion:**
    *   Users must be able to delete a file or a folder.
    *   A confirmation prompt should be displayed before permanent deletion.
6.  **Database Schema:**
    *   A `users` table to store user information (id, email, password).
    *   A `files` table to store file metadata (id, user_id, name, path, size, type, etc.).
    *   A `folders` table to store folder information (id, user_id, name, path, parent_folder_id).
