import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { apiRequest } from '@/lib/queryClient';
import type { PopupAd } from '@shared/schema';

const TRACKING_COOKIE_NAME = 'popup_ad_timer';
const TRIGGER_TIME = 10 * 60 * 1000; // 10 minutes in milliseconds

// Cookie utilities
function getCookie(name: string): string | null {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
  return null;
}

function setCookie(name: string, value: string, days: number = 365) {
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  document.cookie = `${name}=${value}; expires=${expires.toUTCString()}; path=/`;
}

function deleteCookie(name: string) {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
}

export default function PopupAdDialog() {
  const [showPopup, setShowPopup] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);

  // Fetch active popup ad
  const { data: popupAd } = useQuery<PopupAd | null>({
    queryKey: ['/api/popup-ads/active'],
  });

  useEffect(() => {
    if (!popupAd) return;

    // Initialize timer from cookie or start fresh
    const savedStartTime = getCookie(TRACKING_COOKIE_NAME);
    const startTime = savedStartTime 
      ? parseInt(savedStartTime, 10) 
      : Date.now();

    // If this is a new session, save the start time
    if (!savedStartTime) {
      setCookie(TRACKING_COOKIE_NAME, startTime.toString());
    }

    // Update elapsed time every second
    const interval = setInterval(() => {
      const currentElapsed = Date.now() - startTime;
      setElapsedTime(currentElapsed);

      // Show popup when time is reached
      if (currentElapsed >= TRIGGER_TIME && !showPopup) {
        setShowPopup(true);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [popupAd, showPopup]);

  const handleClick = async () => {
    if (!popupAd) return;

    try {
      // Track click
      await apiRequest('POST', `/api/popup-ads/${popupAd.id}/click`, {});

      // Reset cookie - user has to spend another 10 minutes
      deleteCookie(TRACKING_COOKIE_NAME);
      setCookie(TRACKING_COOKIE_NAME, Date.now().toString());

      // Open link in new tab
      window.open(popupAd.linkUrl, '_blank');

      // Close popup
      setShowPopup(false);
      setElapsedTime(0);
    } catch (error) {
      console.error('Failed to track popup ad click:', error);
    }
  };

  if (!popupAd || !showPopup) {
    return null;
  }

  return (
    <Dialog open={showPopup} onOpenChange={() => {}}>
      <DialogContent 
        className="max-w-2xl p-0 gap-0 overflow-hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        data-testid="dialog-popup-ad"
      >
        <button
          onClick={handleClick}
          className="relative block w-full cursor-pointer group"
          data-testid="button-popup-ad-click"
        >
          <img
            src={popupAd.imageUrl}
            alt="广告"
            className="w-full h-auto object-contain max-h-[80vh]"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
        </button>
      </DialogContent>
    </Dialog>
  );
}
