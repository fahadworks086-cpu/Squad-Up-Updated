import { useState, useEffect } from 'react';
import axios from 'axios';

const baseURL = (import.meta as any).env.VITE_API_URL || 'http://localhost:3001/api';

export function useApi<T>(url: string, defaultValue: T): { data: T; isLoading: boolean; error: any } {
  const [data, setData] = useState<T>(defaultValue);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    
    // Add prefix if missing
    const endpoint = url.startsWith('/') ? url : `/${url}`;
    
    const token = localStorage.getItem('squadup_token');

    axios.get(`${baseURL}${endpoint}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (active) {
          setData(res.data.data ?? res.data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          console.warn(`API call failed to ${url}, falling back to default mock data.`, err);
          setData(defaultValue);
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [url]);

  return { data, isLoading, error };
}
