import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { VisuallyHidden } from '@/components/ui/visually-hidden';
import { apiRequest } from '@/lib/queryClient';
import type { PopupAd } from '@shared/schema';

// localStorage 键名
const POPUP_STATE_KEY = 'popup_ad_state_v2';

// 弹窗状态接口
interface PopupState {
  configUpdateTime?: number;   // 配置更新时间（用于检测配置变化和计算全局周期）
  dismissedCycles: number[];   // 已关闭的周期列表（用户手动关闭的）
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

  const popupAd = popupAds[currentAdIndex];

  useEffect(() => {
    if (!popupAds || popupAds.length === 0) return;

    // 使用第一个广告的配置作为基准（所有广告共用配置）
    const firstAd = popupAds[0];
    const intervalMs = firstAd.intervalMinutes * 60 * 1000;
    const displayDurationMs = firstAd.displayDurationMinutes * 60 * 1000;
    const configUpdateTime = new Date(firstAd.updatedAt).getTime();

    console.log('[弹窗广告] 初始化', {
      intervalMinutes: firstAd.intervalMinutes,
      displayDurationMinutes: firstAd.displayDurationMinutes,
      configUpdateTime: new Date(configUpdateTime).toLocaleString(),
      adsCount: popupAds.length,
    });

    // 获取状态
    let state = getPopupState();

    // 检测配置是否变化（更新时间不同）
    const isConfigChanged = state.configUpdateTime !== configUpdateTime;
    
    if (isConfigChanged) {
      console.log('[弹窗广告] 配置已更新，重置状态');
      // 配置变化了，清除旧状态
      state = {
        configUpdateTime,
        dismissedCycles: [],
      };
      savePopupState(state);
    }

    // 计算当前处于哪个周期
    const getCurrentCycle = (timestamp: number): number => {
      const timeSinceConfig = timestamp - configUpdateTime;
      return Math.floor(timeSinceConfig / intervalMs);
    };

    // 计算当前周期的开始时间
    const getCycleStartTime = (cycleId: number): number => {
      return configUpdateTime + (cycleId * intervalMs);
    };

    // 检查当前是否在弹窗显示期
    const isInDisplayPeriod = (timestamp: number): { inPeriod: boolean; cycleId: number; closeTime: number } => {
      const cycleId = getCurrentCycle(timestamp);
      const cycleStartTime = getCycleStartTime(cycleId);
      const cycleCloseTime = cycleStartTime + displayDurationMs;
      
      return {
        inPeriod: timestamp >= cycleStartTime && timestamp < cycleCloseTime,
        cycleId,
        closeTime: cycleCloseTime,
      };
    };

    // 检查当前周期是否已被用户关闭
    const isCycleDismissed = (cycleId: number): boolean => {
      const currentState = getPopupState();
      return currentState.dismissedCycles?.includes(cycleId) || false;
    };

    // 关闭弹窗（用户点击）
    const dismissPopup = (cycleId: number) => {
      console.log('[弹窗广告] 用户关闭弹窗，记录周期', { cycleId });
      
      const currentState = getPopupState();
      const dismissedSet = new Set(currentState.dismissedCycles || []);
      dismissedSet.add(cycleId);
      
      // 保留最近100个周期记录
      const dismissedCycles = Array.from(dismissedSet).slice(-100);
      
      savePopupState({
        ...currentState,
        dismissedCycles,
      });
      
      setShowPopup(false);
    };

    // 显示弹窗
    const showPopupAd = (cycleId: number, closeTime: number) => {
      const now = Date.now();
      
      // 计算当前应该显示哪个广告（基于周期轮播）
      const adIndex = cycleId % popupAds.length;
      
      console.log('[弹窗广告] 显示弹窗', {
        cycleId,
        adIndex,
        adUrl: popupAds[adIndex]?.imageUrl,
        closeTime: new Date(closeTime).toLocaleString(),
        remainingTime: Math.floor((closeTime - now) / 1000) + '秒',
      });
      
      setCurrentAdIndex(adIndex);
      setShowPopup(true);
      
      // 设置自动关闭定时器
      const remainingTime = closeTime - now;
      setTimeout(() => {
        console.log('[弹窗广告] 自动关闭（时间到期）');
        setShowPopup(false);
      }, remainingTime);
    };

    // 检查并显示弹窗
    const checkAndShowPopup = () => {
      const now = Date.now();
      const { inPeriod, cycleId, closeTime } = isInDisplayPeriod(now);
      
      console.log('[弹窗广告] 检查周期', {
        currentTime: new Date(now).toLocaleString(),
        cycleId,
        inPeriod,
        isDismissed: isCycleDismissed(cycleId),
      });
      
      if (inPeriod && !isCycleDismissed(cycleId)) {
        // 在显示期内，且未被用户关闭
        showPopupAd(cycleId, closeTime);
      } else if (!inPeriod) {
        // 不在显示期，计算下次显示时间
        const nextCycleId = cycleId + 1;
        const nextCycleStartTime = getCycleStartTime(nextCycleId);
        const delay = nextCycleStartTime - now;
        
        console.log('[弹窗广告] 等待下个周期', {
          nextCycleId,
          nextCycleStartTime: new Date(nextCycleStartTime).toLocaleString(),
          delay: Math.floor(delay / 1000) + '秒',
        });
        
        setTimeout(() => {
          checkAndShowPopup();
        }, delay);
      } else {
        // 在显示期内但已被用户关闭，等待下个周期
        const nextCycleId = cycleId + 1;
        const nextCycleStartTime = getCycleStartTime(nextCycleId);
        const delay = nextCycleStartTime - now;
        
        console.log('[弹窗广告] 本周期已关闭，等待下个周期', {
          nextCycleId,
          nextCycleStartTime: new Date(nextCycleStartTime).toLocaleString(),
          delay: Math.floor(delay / 1000) + '秒',
        });
        
        setTimeout(() => {
          checkAndShowPopup();
        }, delay);
      }
    };

    // 立即检查一次
    checkAndShowPopup();

    // 每分钟检查一次（防止定时器漂移）
    const interval = setInterval(() => {
      if (!showPopup) {
        const now = Date.now();
        const { inPeriod, cycleId, closeTime } = isInDisplayPeriod(now);
        
        if (inPeriod && !isCycleDismissed(cycleId)) {
          showPopupAd(cycleId, closeTime);
        }
      }
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, [popupAds, showPopup]);

  const handleClick = () => {
    if (!popupAd || !popupAds || popupAds.length === 0) return;

    try {
      const firstAd = popupAds[0];
      const intervalMs = firstAd.intervalMinutes * 60 * 1000;
      const configUpdateTime = new Date(firstAd.updatedAt).getTime();
      
      // 计算当前周期ID
      const now = Date.now();
      const timeSinceConfig = now - configUpdateTime;
      const cycleId = Math.floor(timeSinceConfig / intervalMs);

      // 先打开链接（必须同步调用，否则移动浏览器会拦截）
      window.open(popupAd.linkUrl, '_blank');

      // 关闭弹窗并记录周期
      console.log('[弹窗广告] 用户点击广告，记录周期', { cycleId });
      
      const currentState = getPopupState();
      const dismissedSet = new Set(currentState.dismissedCycles || []);
      dismissedSet.add(cycleId);
      
      // 保留最近100个周期记录
      const dismissedCycles = Array.from(dismissedSet).slice(-100);
      
      savePopupState({
        ...currentState,
        dismissedCycles,
      });
      
      setShowPopup(false);

      // 异步发送点击统计（不影响跳转）
      apiRequest('POST', `/api/popup-ads/${popupAd.id}/click`, {}).catch(error => {
        console.error('Failed to track popup ad click:', error);
      });
    } catch (error) {
      console.error('Failed to handle popup ad click:', error);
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
            className="w-full h-auto object-cover max-h-[85vh] transition-opacity duration-300 opacity-30"
            loading="eager"
            decoding="async"
            onLoad={(e) => {
              e.currentTarget.classList.remove('opacity-30');
              e.currentTarget.classList.add('opacity-100');
            }}
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
        </button>
      </DialogContent>
    </Dialog>
  );
}
