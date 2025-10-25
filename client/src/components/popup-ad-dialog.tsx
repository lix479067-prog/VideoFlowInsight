import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { apiRequest } from '@/lib/queryClient';
import type { PopupAd } from '@shared/schema';

const LAST_POPUP_KEY = 'last_popup_time';

export default function PopupAdDialog() {
  const [showPopup, setShowPopup] = useState(false);

  // Fetch active popup ad
  const { data: popupAd } = useQuery<PopupAd | null>({
    queryKey: ['/api/popup-ads/active'],
  });

  useEffect(() => {
    if (!popupAd) return;

    const intervalMs = popupAd.intervalMinutes * 60 * 1000;

    // 检查是否应该显示弹窗
    const checkAndShowPopup = () => {
      const lastPopupTime = localStorage.getItem(LAST_POPUP_KEY);
      const now = Date.now();

      if (!lastPopupTime) {
        // 第一次访问，立即显示
        setShowPopup(true);
        localStorage.setItem(LAST_POPUP_KEY, now.toString());
        return;
      }

      const elapsed = now - parseInt(lastPopupTime, 10);
      
      if (elapsed >= intervalMs) {
        // 超过间隔时间，显示弹窗
        setShowPopup(true);
        localStorage.setItem(LAST_POPUP_KEY, now.toString());
      }
    };

    // 首次检查
    checkAndShowPopup();

    // 设置定时器，每分钟检查一次
    const interval = setInterval(checkAndShowPopup, 60 * 1000);

    return () => clearInterval(interval);
  }, [popupAd]);

  const handleClick = async () => {
    if (!popupAd) return;

    try {
      // Track click
      await apiRequest('POST', `/api/popup-ads/${popupAd.id}/click`, {});

      // Open link in new tab
      window.open(popupAd.linkUrl, '_blank');

      // Close popup
      setShowPopup(false);
    } catch (error) {
      console.error('Failed to track popup ad click:', error);
    }
  };

  const handleClose = () => {
    setShowPopup(false);
  };

  if (!popupAd || !showPopup) {
    return null;
  }

  return (
    <Dialog open={showPopup} onOpenChange={handleClose}>
      <DialogContent 
        className="max-w-2xl p-0 gap-0 overflow-hidden"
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
