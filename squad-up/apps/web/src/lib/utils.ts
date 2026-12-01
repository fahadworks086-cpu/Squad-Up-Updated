import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    DRAFT: 'text-text-secondary bg-white/10',
    PUBLISHED: 'text-info bg-info-light',
    REGISTRATION_OPEN: 'text-accent bg-accent-light',
    IN_PROGRESS: 'text-warning bg-warning-light',
    COMPLETED: 'text-accent bg-accent-light',
    CANCELLED: 'text-danger bg-danger-light',
    APPROVED: 'text-accent bg-accent-light',
    REJECTED: 'text-danger bg-danger-light',
    REGISTERED: 'text-info bg-info-light',
    PENDING: 'text-warning bg-warning-light',
    PAID: 'text-accent bg-accent-light',
    LIVE: 'text-danger bg-danger-light',
    SCHEDULED: 'text-info bg-info-light',
  };
  return colors[status] || 'text-text-secondary bg-white/10';
}

/**
 * Reads a File object and compresses/encodes it to a Base64 Data URL.
 * Automatically downscales large images to fit within maxWidth/maxHeight for fast uploads.
 */
export function fileToBase64(
  file: File,
  maxWidth = 800,
  maxHeight = 800,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      const dataUrl = readerEvent.target?.result as string;
      if (!dataUrl) {
        return reject(new Error('Failed to read file'));
      }

      // If not an image, resolve directly with dataUrl
      if (!file.type.startsWith('image/')) {
        return resolve(dataUrl);
      }

      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', quality));
          } else {
            resolve(dataUrl);
          }
        } catch (e) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => {
        resolve(dataUrl);
      };
      img.src = dataUrl;
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

