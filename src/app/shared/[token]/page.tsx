'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

export default function SharedItem() {
  const params = useParams();
  const token = params.token as string;
  const [error, setError] = useState<string | null>(null);
  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;

    const fetchSharedItem = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/shared/${token}`);
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to fetch shared item');
        }
        const data = await response.json();
        setItem(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchSharedItem();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-gray">
        <p className="text-dark-charcoal">Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-gray">
        <p className="text-red-500">Error: {error}</p>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-gray">
        <p className="text-dark-charcoal">No item found.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-gray p-8">
      <div className="bg-white p-6 rounded shadow-md">
        <h2 className="text-2xl font-semibold mb-4 text-dark-charcoal">Shared Item</h2>
        {item.file && (
          <div>
            <p className="text-dark-charcoal">File: {item.file.name}</p>
            <a href={item.downloadUrl} target="_blank" rel="noopener noreferrer" className="btn-primary font-bold py-2 px-4 rounded inline-flex items-center mt-4">
              Download
            </a>
          </div>
        )}
        {item.folder && (
          <div>
            <p className="text-dark-charcoal">Folder: {item.folder.name}</p>
            <ul className="space-y-2 mt-4">
              {item.folders.map((folder: any) => (
                <li key={folder.id} className="flex items-center justify-between p-2 bg-light-gray rounded">
                  <div className="flex items-center">
                    <svg className="w-6 h-6 mr-2 icon-azure-radiance" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>
                    <span className="font-medium text-dark-charcoal">{folder.name}</span>
                  </div>
                </li>
              ))}
              {item.files.map((file: any) => (
                <li key={file.id} className="flex items-center justify-between p-2 bg-light-gray rounded">
                  <div className="flex items-center">
                    <svg className="w-6 h-6 mr-2 icon-green" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                    <a href={file.downloadUrl} target="_blank" rel="noopener noreferrer" className="text-dark-charcoal hover:underline">
                      {file.name}
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
