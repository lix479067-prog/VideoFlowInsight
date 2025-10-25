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
  lastShownTime?: number;      // 上次显示的时间戳
  closeTime?: number;          // 弹窗应该关闭的时间戳
  adIndex?: number;            // 当前显示的广告索引
  configUpdateTime?: number;   // 配置更新时间（用于检测配置变化）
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
    return {};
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
    const state = getPopupState();

    // 检测配置是否变化（更新时间不同）
    const isConfigChanged = state.configUpdateTime !== configUpdateTime;
    
    if (isConfigChanged) {
      console.log('[弹窗广告] 配置已更新，重置状态');
      // 配置变化了，清除旧状态
      savePopupState({
        configUpdateTime,
      });
    }

    // 检查是否需要恢复弹窗显示
    const restorePopup = (): boolean => {
      const now = Date.now();
      const state = getPopupState();
      
      // 如果有保存的关闭时间和广告索引
      if (state.closeTime && state.adIndex !== undefined) {
        // 检查是否还在显示期间
        if (now < state.closeTime) {
          console.log('[弹窗广告] 恢复显示', {
            adIndex: state.adIndex,
            closeTime: new Date(state.closeTime).toLocaleString(),
            remainingTime: Math.floor((state.closeTime - now) / 1000) + '秒',
          });
          
          // 恢复弹窗显示
          setCurrentAdIndex(state.adIndex);
          setShowPopup(true);
          
          // 设置剩余时间的自动关闭定时器
          const remainingTime = state.closeTime - now;
          setTimeout(() => {
            console.log('[弹窗广告] 自动关闭');
            setShowPopup(false);
            
            // 清除 closeTime 和 adIndex（表示弹窗已关闭）
            const currentState = getPopupState();
            savePopupState({
              ...currentState,
              closeTime: undefined,
              adIndex: undefined,
            });
          }, remainingTime);
          
          return true;
        } else {
          console.log('[弹窗广告] 显示时间已过期，清除状态');
          // 显示时间已过期，清除状态
          const currentState = getPopupState();
          savePopupState({
            ...currentState,
            closeTime: undefined,
            adIndex: undefined,
          });
        }
      }
      return false;
    };

    // 尝试恢复弹窗
    const restored = restorePopup();
    if (restored) {
      return; // 已恢复，不需要继续检查新周期
    }

    // 计算下一次弹窗时间
    const calculateNextPopupTime = (): number => {
      const now = Date.now();
      const state = getPopupState();
      
      // 如果从未显示过，立即显示
      if (!state.lastShownTime) {
        console.log('[弹窗广告] 首次显示，立即弹出');
        return now;
      }

      // 计算从上次显示到现在经过的时间
      const timeSinceLastShow = now - state.lastShownTime;
      
      // 如果已经超过间隔时间，立即显示
      if (timeSinceLastShow >= intervalMs) {
        console.log('[弹窗广告] 已超过间隔时间，立即弹出', {
          lastShownTime: new Date(state.lastShownTime).toLocaleString(),
          timeSinceLastShow: Math.floor(timeSinceLastShow / 1000) + '秒',
          intervalMs: Math.floor(intervalMs / 1000) + '秒',
        });
        return now;
      }

      // 计算还需要等待的时间
      const nextTime = state.lastShownTime + intervalMs;
      console.log('[弹窗广告] 等待下次弹出', {
        lastShownTime: new Date(state.lastShownTime).toLocaleString(),
        nextPopupTime: new Date(nextTime).toLocaleString(),
        timeUntilNext: Math.floor((nextTime - now) / 1000) + '秒',
      });
      return nextTime;
    };

    // 显示弹窗
    const showPopupAd = () => {
      const now = Date.now();
      
      // 计算当前应该显示哪个广告（基于显示次数轮播）
      const state = getPopupState();
      const showCount = state.lastShownTime ? 
        Math.floor((now - configUpdateTime) / intervalMs) : 0;
      const adIndex = showCount % popupAds.length;
      const closeTime = now + displayDurationMs;
      
      console.log('[弹窗广告] 显示弹窗', {
        adIndex,
        adUrl: popupAds[adIndex]?.imageUrl,
        closeTime: new Date(closeTime).toLocaleString(),
      });
      
      setCurrentAdIndex(adIndex);
      setShowPopup(true);
      
      // 更新状态（保存关闭时间和广告索引）
      savePopupState({
        lastShownTime: now,
        closeTime,
        adIndex,
        configUpdateTime,
      });
      
      // 设置自动关闭定时器
      setTimeout(() => {
        console.log('[弹窗广告] 自动关闭');
        setShowPopup(false);
        
        // 清除 closeTime 和 adIndex（表示弹窗已关闭）
        const currentState = getPopupState();
        savePopupState({
          ...currentState,
          closeTime: undefined,
          adIndex: undefined,
        });
      }, displayDurationMs);
    };

    // 检查并显示弹窗
    const checkAndShowPopup = () => {
      const nextTime = calculateNextPopupTime();
      const now = Date.now();
      
      if (nextTime <= now) {
        // 立即显示
        showPopupAd();
      } else {
        // 设置定时器在下次时间显示
        const delay = nextTime - now;
        console.log('[弹窗广告] 设置定时器', {
          delay: Math.floor(delay / 1000) + '秒',
        });
        setTimeout(() => {
          showPopupAd();
        }, delay);
      }
    };

    // 立即检查一次
    checkAndShowPopup();

    // 每分钟检查一次（防止定时器漂移）
    const interval = setInterval(() => {
      if (!showPopup) {
        const nextTime = calculateNextPopupTime();
        const now = Date.now();
        
        // 如果已经到时间了，显示弹窗
        if (nextTime <= now) {
          showPopupAd();
        }
      }
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, [popupAds, showPopup]);

  const handleClick = async () => {
    if (!popupAd || !popupAds || popupAds.length === 0) return;

    try {
      // Track click
      await apiRequest('POST', `/api/popup-ads/${popupAd.id}/click`, {});

      // Open link in new tab
      window.open(popupAd.linkUrl, '_blank');

      // 关闭弹窗并清除显示状态
      console.log('[弹窗广告] 用户点击广告，关闭弹窗');
      setShowPopup(false);
      
      // 清除 closeTime 和 adIndex（防止刷新后恢复）
      const state = getPopupState();
      savePopupState({
        ...state,
        closeTime: undefined,
        adIndex: undefined,
      });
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
