'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { formatBytes } from '../../lib/utils';


interface FileItem {
  id: string;
  name: string;
  size: number;
  mimetype: string;
  createdAt: string;
}

interface FolderItem {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
}



export default function Dashboard() {
  const [userEmail, setUserEmail] = useState('');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);

  const [currentFolderId, setCurrentFolderId] = useState<string | null>('root'); // 'root' for top-level
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [createFolderError, setCreateFolderError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [sharedLink, setSharedLink] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [itemToRename, setItemToRename] = useState<{ id: string; name: string; type: 'file' | 'folder' } | null>(null);
  const [renameNewName, setRenameNewName] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);



  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const decodedToken: any = JSON.parse(atob(token.split('.')[1]));
      setUserEmail(decodedToken.email);
    } catch (err) {
      console.error('Error decoding token:', err);
      router.push('/signin');
      return;
    }

    fetchFilesAndFolders(token, currentFolderId);
  }, [router, currentFolderId]);

  const fetchFilesAndFolders = async (token: string, folderId: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/files?parentId=${folderId || 'root'}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          router.push('/signin');
          return;
        }
        throw new Error('Failed to fetch files and folders');
      }

      const data = await response.json();
      setFiles(data.files);
      setFolders(data.folders);

      setFiles(data.files);
      setFolders(data.folders);

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/signin');
  };

  const handleFolderClick = (folderId: string) => {
    setCurrentFolderId(folderId);
  };

  const handleGoBack = async () => {
    if (currentFolderId === 'root') return;

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch(`/api/folder-details?folderId=${currentFolderId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch folder details');
      }

      const data = await response.json();
      setCurrentFolderId(data.folder.parentId || 'root');
    } catch (err: any) {
      console.error('Error going back:', err);
      setError(err.message || 'An unexpected error occurred while going back');
    }
  };

  const handleCreateFolder = async () => {
    setCreateFolderError(null);
    if (!newFolderName.trim()) {
      setCreateFolderError('Folder name cannot be empty');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/folders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newFolderName, parentId: currentFolderId === 'root' ? null : currentFolderId }),
      });

      const data = await response.json();

      if (response.ok) {
        setNewFolderName('');
        setShowCreateFolderModal(false);
        fetchFilesAndFolders(token, currentFolderId); // Refresh list
      } else {
        setCreateFolderError(data.message || 'Failed to create folder');
      }
    } catch (err) {
      console.error('Error creating folder:', err);
      setCreateFolderError('An unexpected error occurred');
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      setUploading(false);
      return;
    }

    try {
      // 1. Get presigned URL from backend
      const getPresignedUrlResponse = await fetch('/api/upload-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          filename: file.name,
          mimetype: file.type,
          folderId: currentFolderId === 'root' ? null : currentFolderId,
        }),
      });

      if (!getPresignedUrlResponse.ok) {
        const errorData = await getPresignedUrlResponse.json();
        throw new Error(errorData.message || 'Failed to get presigned URL');
      }

      const { presignedUrl, objectKey } = await getPresignedUrlResponse.json();

      // 2. Upload file directly to Minio using the presigned URL
      const uploadFileResponse = await fetch(presignedUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': file.type,
        },
        body: file,
      });

      if (!uploadFileResponse.ok) {
        throw new Error('Failed to upload file to storage');
      }

      // 3. Notify backend about successful upload to save metadata
      const uploadCompleteResponse = await fetch('/api/upload-complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          objectKey,
          filename: file.name,
          mimetype: file.type,
          size: file.size,
          folderId: currentFolderId === 'root' ? null : currentFolderId,
        }),
      });

      if (!uploadCompleteResponse.ok) {
        const errorData = await uploadCompleteResponse.json();
        throw new Error(errorData.message || 'Failed to save file metadata');
      }

      // Refresh file list
      fetchFilesAndFolders(token, currentFolderId);
    } catch (err: any) {
      console.error('File upload error:', err);
      setUploadError(err.message || 'An unexpected error occurred during upload');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = ''; // Clear the file input
      }
    }
  };

  const handleDownloadFile = async (fileId: string, filename: string) => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch(`/api/download-url?fileId=${fileId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to get download URL');
      }

      const { presignedUrl } = await response.json();
      window.open(presignedUrl, '_blank'); // Open in new tab to trigger download
    } catch (err: any) {
      console.error('Download error:', err);
      setError(err.message || 'An unexpected error occurred during download');
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!confirm('Are you sure you want to delete this file? It will be moved to trash.')) return;

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/delete', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ fileId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete file');
      }

      fetchFilesAndFolders(token, currentFolderId); // Refresh list
    } catch (err: any) {
      console.error('Delete file error:', err);
      setError(err.message || 'An unexpected error occurred during file deletion');
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (!confirm('Are you sure you want to delete this folder and all its contents? They will be moved to trash.')) return;

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/delete', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ folderId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete folder');
      }

      fetchFilesAndFolders(token, currentFolderId); // Refresh list
    } catch (err: any) {
      console.error('Delete folder error:', err);
      setError(err.message || 'An unexpected error occurred during folder deletion');
    }
  };

  const handleGenerateShareLink = async (fileId?: string, folderId?: string) => {
    setSharedLink(null);
    setShareError(null);

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/share', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ fileId, folderId }),
      });

      const data = await response.json();

      if (response.ok) {
        setSharedLink(data.shareUrl);
        setShowShareModal(true);
      } else {
        setShareError(data.message || 'Failed to generate share link');
      }
    } catch (err) {
      console.error('Error generating share link:', err);
      setShareError('An unexpected error occurred');
    }
  };

  const copyToClipboard = () => {
    if (sharedLink) {
      navigator.clipboard.writeText(sharedLink);
      alert('Link copied to clipboard!');
    }
  };

  const handleRenameClick = (id: string, name: string, type: 'file' | 'folder') => {
    setItemToRename({ id, name, type });
    setRenameNewName(name);
    setRenameError(null);
    setShowRenameModal(true);
  };

  const handleRenameItem = async () => {
    setRenameError(null);
    if (!renameNewName.trim()) {
      setRenameError('Name cannot be empty');
      return;
    }
    if (!itemToRename) return;

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/rename', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: itemToRename.id,
          type: itemToRename.type,
          newName: renameNewName,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setShowRenameModal(false);
        fetchFilesAndFolders(token, currentFolderId); // Refresh list
      } else {
        setRenameError(data.message || 'Failed to rename item');
      }
    } catch (err) {
      console.error('Error renaming item:', err);
      setRenameError('An unexpected error occurred');
    }
  };






  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-gray">
        <p className="text-dark-charcoal">Loading files and folders...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-gray">
        <p className="text-red-500">Error: {error}</p>
        <button onClick={handleLogout} className="ml-4 bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded">
          Logout
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-gray p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-dark-charcoal">Welcome, {userEmail}!</h1>
        <div className="flex space-x-4">
          <button
            onClick={() => router.push('/trash')}
            className="bg-slate-gray hover:bg-river-bed text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
          >
            Trash
          </button>
          <button
            onClick={handleLogout}
            className="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded shadow-md">
        <h2 className="text-2xl font-semibold mb-4 text-dark-charcoal">Files and Folders</h2>

        <div className="flex items-center mb-4 space-x-2">
          {currentFolderId !== 'root' && (
            <button
              onClick={handleGoBack}
              className="bg-slate-gray hover:bg-river-bed text-white font-bold py-2 px-4 rounded inline-flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
              Back
            </button>
          )}
          <button
            onClick={() => setShowCreateFolderModal(true)}
            className="btn-primary font-bold py-2 px-4 rounded inline-flex items-center"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
            Create Folder
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            disabled={uploading}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-primary font-bold py-2 px-4 rounded inline-flex items-center"
            disabled={uploading}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
            Upload File
          </button>

        </div>

        {uploading && (
          <div className="mb-4">
            <p className="text-sm text-dark-charcoal">Uploading... {uploadProgress}%</p>
            <div className="w-full bg-slate-gray rounded-full h-2.5">
              <div className="bg-azure-radiance h-2.5 rounded-full" style={{ width: `${uploadProgress}%` }}></div>
            </div>
          </div>
        )}
        {uploadError && <p className="text-red-500 text-sm mb-4">{uploadError}</p>}

        {folders.length === 0 && files.length === 0 && (
          <p className="text-dark-charcoal">This folder is empty.</p>
        )}

          <ul className="space-y-2">
            {folders.map((folder) => (
              <li key={folder.id} className="flex items-center justify-between p-2 bg-light-gray rounded hover:bg-slate-gray hover:text-white">
                <div className="flex items-center cursor-pointer" onClick={() => handleFolderClick(folder.id)}>
                  <svg className="w-6 h-6 mr-2 icon-azure-radiance" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>
                  <span className="font-medium text-dark-charcoal">{folder.name}</span>
                </div>
                <div>
                  <button
                    onClick={() => handleGenerateShareLink(undefined, folder.id)}
                    className="ml-2 icon-azure-radiance hover:text-river-bed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z"></path></svg>
                  </button>
                  <button
                    onClick={() => handleRenameClick(folder.id, folder.name, 'folder')}
                    className="ml-2 icon-yellow hover:text-river-bed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
                  </button>
                  <button
                    onClick={() => handleDeleteFolder(folder.id)}
                    className="ml-2 icon-red hover:text-river-bed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                  </button>
                </div>
              </li>
            ))}
            {files.map((file) => (
              <li key={file.id} className="flex items-center justify-between p-2 bg-light-gray rounded hover:bg-slate-gray hover:text-white">
                <div className="flex items-center">
                  <svg className="w-6 h-6 mr-2 icon-green" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                  <span className="text-dark-charcoal">{file.name} ({formatBytes(file.size)})</span>
                </div>
                <div>
                  <button
                    onClick={() => handleGenerateShareLink(file.id)}
                    className="ml-2 icon-azure-radiance hover:text-river-bed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z"></path></svg>
                  </button>
                  <button
                    onClick={() => handleDownloadFile(file.id, file.name)}
                    className="ml-2 btn-primary"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                  </button>
                  <button
                    onClick={() => handleRenameClick(file.id, file.name, 'file')}
                    className="ml-2 icon-yellow hover:text-river-bed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
                  </button>
                  <button
                    onClick={() => handleDeleteFile(file.id)}
                    className="ml-2 icon-red hover:text-river-bed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                  </button>
                </div>
              </li>
            ))}
          </ul>
      </div>

      {showCreateFolderModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full flex items-center justify-center">
          <div className="bg-white p-8 rounded shadow-md w-full max-w-sm">
            <h3 className="text-xl font-bold mb-4 text-dark-charcoal">Create New Folder</h3>
            <input
              type="text"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-dark-charcoal leading-tight focus:outline-none focus:shadow-outline mb-4"
              placeholder="Folder Name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
            />
            {createFolderError && <p className="text-red-500 text-sm mb-4">{createFolderError}</p>}
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setShowCreateFolderModal(false)}
                className="bg-slate-gray hover:bg-river-bed text-white font-bold py-2 px-4 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateFolder}
                className="btn-primary font-bold py-2 px-4 rounded"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {showShareModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full flex items-center justify-center">
          <div className="bg-white p-8 rounded shadow-md w-full max-w-md">
            <h3 className="text-xl font-bold mb-4 text-dark-charcoal">Share Link</h3>
            {shareError && <p className="text-red-500 mb-4">{shareError}</p>}
            {sharedLink && (
              <>
                <p className="mb-4 break-all text-dark-charcoal">{sharedLink}</p>
                <button
                  onClick={copyToClipboard}
                  className="btn-primary font-bold py-2 px-4 rounded"
                >
                  Copy Link
                </button>
              </>
            )}
            <div className="flex justify-end mt-4">
              <button
                onClick={() => setShowShareModal(false)}
                className="bg-slate-gray hover:bg-river-bed text-white font-bold py-2 px-4 rounded"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showRenameModal && itemToRename && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full flex items-center justify-center">
          <div className="bg-white p-8 rounded shadow-md w-full max-w-sm">
            <h3 className="text-xl font-bold mb-4 text-dark-charcoal">Rename {itemToRename.type === 'file' ? 'File' : 'Folder'}</h3>
            <input
              type="text"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-dark-charcoal leading-tight focus:outline-none focus:shadow-outline mb-4"
              value={renameNewName}
              onChange={(e) => setRenameNewName(e.target.value)}
            />
            {renameError && <p className="text-red-500 text-sm mb-4">{renameError}</p>}
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setShowRenameModal(false)}
                className="bg-slate-gray hover:bg-river-bed text-white font-bold py-2 px-4 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleRenameItem}
                className="btn-primary font-bold py-2 px-4 rounded"
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}