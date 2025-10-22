'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatBytes } from '../../lib/utils';

interface TrashItem {
  id: string;
  name: string;
  type: 'file' | 'folder';
  deletedAt: string;
  size?: number; // Add optional size for files
}

export default function TrashPage() {
  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchTrashItems();
  }, []);

  const fetchTrashItems = async () => {
    setLoading(true);
    setError(null);
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/trash', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          router.push('/signin');
          return;
        }
        throw new Error('Failed to fetch trash items');
      }

      const data = await response.json();
      setTrashItems(data.trashItems);
    } catch (err: any) {
      console.error('Error fetching trash items:', err);
      setError(err.message || 'An unexpected error occurred while fetching trash items');
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (id: string, type: 'file' | 'folder') => {
    if (!confirm(`Are you sure you want to restore this ${type}?`)) return;

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/trash', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ id, type, action: 'restore' }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `Failed to restore ${type}`);
      }

      fetchTrashItems(); // Refresh list
    } catch (err: any) {
      console.error(`Error restoring ${type}:`, err);
      setError(err.message || `An unexpected error occurred during ${type} restoration`);
    }
  };

  const handlePermanentDelete = async (id: string, type: 'file' | 'folder') => {
    if (!confirm(`Are you sure you want to permanently delete this ${type}? This action cannot be undone.`)) return;

    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/signin');
      return;
    }

    try {
      const response = await fetch('/api/trash', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ id, type }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `Failed to permanently delete ${type}`);
      }

      fetchTrashItems(); // Refresh list
    } catch (err: any) {
      console.error(`Error permanently deleting ${type}:`, err);
      setError(err.message || `An unexpected error occurred during ${type} permanent deletion`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-gray">
        <p className="text-dark-charcoal">Loading trash items...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-gray">
        <p className="text-red-500">Error: {error}</p>
        <button onClick={() => router.push('/signin')} className="ml-4 bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded">
          Go to Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-gray p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-dark-charcoal">Trash</h1>
        <button
          onClick={() => router.push('/dashboard')}
          className="bg-slate-gray hover:bg-river-bed text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
        >
          Back to Dashboard
        </button>
      </div>

      <div className="bg-white p-6 rounded shadow-md">
        <h2 className="text-2xl font-semibold mb-4 text-dark-charcoal">Deleted Items</h2>

        {trashItems.length === 0 && (
          <p className="text-dark-charcoal">Trash is empty.</p>
        )}

        <ul className="space-y-2">
          {trashItems.map((item) => (
            <li key={item.id} className="flex items-center justify-between p-2 bg-light-gray rounded hover:bg-slate-gray">
              <div className="flex items-center">
                {item.type === 'folder' ? (
                  <svg className="w-6 h-6 mr-2 icon-azure-radiance" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>
                ) : (
                  <svg className="w-6 h-6 mr-2 icon-green" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                )}
                <span className="font-medium text-dark-charcoal">{item.name}</span>
                {item.type === 'file' && item.size !== undefined && (
                  <span className="ml-2 text-sm text-slate-gray">({formatBytes(item.size)})</span>
                )}
                <span className="ml-4 text-sm text-slate-gray">Deleted: {new Date(item.deletedAt).toLocaleString()}</span>
              </div>
              <div>
                <button
                  onClick={() => handleRestore(item.id, item.type)}
                  className="ml-2 bg-slate-gray hover:bg-river-bed text-white font-bold py-2 px-4 rounded"
                >
                  Restore
                </button>
                <button
                  onClick={() => handlePermanentDelete(item.id, item.type)}
                  className="ml-2 bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded"
                >
                  Permanently Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
