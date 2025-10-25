import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/lib/auth';
import type { PopupAd } from '@shared/schema';

const POPUP_DELAY_MS = 5 * 60 * 1000; // 5分钟

export default function PopupAdDialog() {
  const [showPopup, setShowPopup] = useState(false);
  const { user } = useAuth();

  // Fetch active popup ad
  const { data: popupAd } = useQuery<PopupAd | null>({
    queryKey: ['/api/popup-ads/active'],
  });

  useEffect(() => {
    if (!popupAd || !user?.lastLoginAt) return;

    // 计算登录后经过的时间
    const loginTime = new Date(user.lastLoginAt).getTime();
    const now = Date.now();
    const elapsed = now - loginTime;

    // 如果已经超过5分钟，立即显示
    if (elapsed >= POPUP_DELAY_MS) {
      setShowPopup(true);
      return;
    }

    // 否则，设置定时器在5分钟后显示
    const remainingTime = POPUP_DELAY_MS - elapsed;
    const timer = setTimeout(() => {
      setShowPopup(true);
    }, remainingTime);

    return () => clearTimeout(timer);
  }, [popupAd, user]);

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
