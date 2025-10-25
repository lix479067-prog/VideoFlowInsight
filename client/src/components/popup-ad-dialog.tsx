import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { apiRequest } from '@/lib/queryClient';
import type { PopupAd } from '@shared/schema';

export default function PopupAdDialog() {
  const [showPopup, setShowPopup] = useState(false);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);

  // Fetch active popup ads (up to 3)
  const { data: popupAds = [] } = useQuery<PopupAd[]>({
    queryKey: ['/api/popup-ads/active'],
  });

  const popupAd = popupAds[currentAdIndex];

  useEffect(() => {
    if (!popupAds || popupAds.length === 0) return;

    // 使用第一个广告的轮播间隔作为基准（所有广告共用）
    const intervalMs = popupAds[0].intervalMinutes * 60 * 1000;
    const displayDurationMs = popupAds[0].displayDurationMinutes * 60 * 1000;

    // 计算下一个弹窗时刻（全局整点时间）
    const getNextPopupTime = () => {
      const now = Date.now();
      // 找到下一个整点时刻（基于intervalMinutes）
      const remainder = now % intervalMs;
      return now + (intervalMs - remainder);
    };

    // 检查是否到达弹窗时刻
    const checkPopupTime = () => {
      const now = Date.now();
      const nextTime = getNextPopupTime();
      const timeUntilNext = nextTime - now;

      // 如果距离下一次弹窗时间小于1分钟，说明即将到达，显示弹窗
      if (timeUntilNext <= 60 * 1000 && !showPopup) {
        // 计算当前应该显示哪个广告（轮播）
        // 例如：3个广告，每10分钟轮播一次
        // 0:00 → 广告0, 0:10 → 广告1, 0:20 → 广告2, 0:30 → 广告0...
        const totalCycles = Math.floor(now / intervalMs);
        const adIndex = totalCycles % popupAds.length;
        
        setCurrentAdIndex(adIndex);
        setShowPopup(true);
        
        // 设置自动关闭定时器
        setTimeout(() => {
          setShowPopup(false);
        }, displayDurationMs);
      }
    };

    // 每分钟检查一次
    const interval = setInterval(checkPopupTime, 60 * 1000);
    
    // 立即检查一次
    checkPopupTime();

    return () => clearInterval(interval);
  }, [popupAds, showPopup]);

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
        className="max-w-[95vw] sm:max-w-2xl p-0 gap-0 overflow-hidden border-0"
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
            className="w-full h-auto object-cover max-h-[85vh]"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
        </button>
      </DialogContent>
    </Dialog>
  );
}
