import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { VisuallyHidden } from '@/components/ui/visually-hidden';
import { apiRequest } from '@/lib/queryClient';
import type { PopupAd } from '@shared/schema';

// localStorage 键名
const POPUP_STATE_KEY = 'popup_ad_state';

// 弹窗状态接口
interface PopupState {
  dismissedCycles: number[];  // 已关闭的周期ID列表
  currentCycleId?: number;    // 当前显示的周期ID
  closeTime?: number;         // 当前弹窗应该关闭的时间
  adIndex?: number;           // 当前显示的广告索引
}

export default function PopupAdDialog() {
  const [showPopup, setShowPopup] = useState(false);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);

  // Fetch active popup ads (up to 3)
  const { data: popupAds = [] } = useQuery<PopupAd[]>({
    queryKey: ['/api/popup-ads/active'],
  });

  // 从 localStorage 读取状态
  const getPopupState = (): PopupState => {
    try {
      const stored = localStorage.getItem(POPUP_STATE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to parse popup state:', error);
    }
    return { dismissedCycles: [] };
  };

  // 保存状态到 localStorage
  const savePopupState = (state: PopupState) => {
    try {
      localStorage.setItem(POPUP_STATE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error('Failed to save popup state:', error);
    }
  };

  // 计算周期ID（基于时间和间隔）
  const getCycleId = (timestamp: number, intervalMs: number): number => {
    return Math.floor(timestamp / intervalMs);
  };

  const popupAd = popupAds[currentAdIndex];

  useEffect(() => {
    if (!popupAds || popupAds.length === 0) return;

    // 使用第一个广告的轮播间隔作为基准（所有广告共用）
    const intervalMs = popupAds[0].intervalMinutes * 60 * 1000;
    const displayDurationMs = popupAds[0].displayDurationMinutes * 60 * 1000;

    // 从 localStorage 恢复状态
    const state = getPopupState();

    // 检查是否有正在显示的弹窗需要恢复
    const restorePopup = () => {
      const now = Date.now();
      
      // 如果有保存的弹窗状态
      if (state.currentCycleId !== undefined && state.closeTime && state.adIndex !== undefined) {
        const currentCycleId = getCycleId(now, intervalMs);
        
        // 检查是否是同一个周期，且未被关闭，且时间未到期
        if (
          state.currentCycleId === currentCycleId &&
          !state.dismissedCycles.includes(currentCycleId) &&
          now < state.closeTime
        ) {
          // 恢复弹窗显示
          setCurrentAdIndex(state.adIndex);
          setShowPopup(true);
          
          // 设置剩余时间的自动关闭定时器
          const remainingTime = state.closeTime - now;
          setTimeout(() => {
            dismissPopup();
          }, remainingTime);
          
          return true;
        }
      }
      return false;
    };

    // 尝试恢复弹窗，如果恢复成功就不需要继续检查新周期
    const restored = restorePopup();

    // 计算下一个弹窗时刻（全局整点时间）
    const getNextPopupTime = () => {
      const now = Date.now();
      // 找到下一个整点时刻（基于intervalMinutes）
      const remainder = now % intervalMs;
      return now + (intervalMs - remainder);
    };

    // 关闭弹窗并记录（防止刷新后重复显示）
    const dismissPopup = () => {
      const now = Date.now();
      const currentCycleId = getCycleId(now, intervalMs);
      const state = getPopupState();
      
      // 添加到已关闭列表（去重）
      const cyclesSet = new Set(state.dismissedCycles);
      cyclesSet.add(currentCycleId);
      const dismissedCycles = Array.from(cyclesSet);
      
      // 保留最近100个周期记录，防止 localStorage 过大
      const recentDismissed = dismissedCycles.slice(-100);
      
      savePopupState({
        dismissedCycles: recentDismissed,
        currentCycleId: undefined,
        closeTime: undefined,
        adIndex: undefined,
      });
      
      setShowPopup(false);
    };

    // 检查是否到达弹窗时刻
    const checkPopupTime = () => {
      if (restored || showPopup) return; // 如果已恢复或正在显示，不检查新周期
      
      const now = Date.now();
      const currentCycleId = getCycleId(now, intervalMs);
      const state = getPopupState();
      
      // 检查当前周期是否已被关闭
      if (state.dismissedCycles.includes(currentCycleId)) {
        console.log('[弹窗广告] 当前周期已显示过，跳过', { currentCycleId });
        return; // 这个周期已经处理过了
      }
      
      const nextTime = getNextPopupTime();
      const timeUntilNext = nextTime - now;

      console.log('[弹窗广告] 检查时间', {
        now: new Date(now).toLocaleTimeString(),
        intervalMinutes: intervalMs / 60000,
        currentCycleId,
        nextPopupTime: new Date(nextTime).toLocaleTimeString(),
        timeUntilNext: Math.floor(timeUntilNext / 1000) + '秒',
      });

      // 如果距离下一次弹窗时间小于1分钟，说明即将到达，显示弹窗
      if (timeUntilNext <= 60 * 1000) {
        // 计算当前应该显示哪个广告（轮播）
        const adIndex = currentCycleId % popupAds.length;
        
        console.log('[弹窗广告] 显示弹窗', { adIndex, cycleId: currentCycleId });
        
        setCurrentAdIndex(adIndex);
        setShowPopup(true);
        
        // 保存当前弹窗状态到 localStorage
        const closeTime = now + displayDurationMs;
        savePopupState({
          ...state,
          currentCycleId,
          closeTime,
          adIndex,
        });
        
        // 设置自动关闭定时器
        setTimeout(() => {
          dismissPopup();
        }, displayDurationMs);
      }
    };

    // 每分钟检查一次
    const interval = setInterval(checkPopupTime, 60 * 1000);
    
    // 立即检查一次
    if (!restored) {
      checkPopupTime();
    }

    return () => clearInterval(interval);
  }, [popupAds]);

  const handleClick = async () => {
    if (!popupAd || !popupAds || popupAds.length === 0) return;

    try {
      // Track click
      await apiRequest('POST', `/api/popup-ads/${popupAd.id}/click`, {});

      // Open link in new tab
      window.open(popupAd.linkUrl, '_blank');

      // 关闭弹窗并记录到已关闭列表
      const now = Date.now();
      const intervalMs = popupAds[0].intervalMinutes * 60 * 1000;
      const currentCycleId = getCycleId(now, intervalMs);
      const state = getPopupState();
      
      // 添加到已关闭列表
      const cyclesSet = new Set(state.dismissedCycles);
      cyclesSet.add(currentCycleId);
      const dismissedCycles = Array.from(cyclesSet);
      const recentDismissed = dismissedCycles.slice(-100);
      
      savePopupState({
        dismissedCycles: recentDismissed,
        currentCycleId: undefined,
        closeTime: undefined,
        adIndex: undefined,
      });
      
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
        <VisuallyHidden>
          <DialogTitle>弹窗广告</DialogTitle>
        </VisuallyHidden>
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
