import NodeCache from 'node-cache';

// 创建服务器端缓存实例
// stdTTL: 3小时 = 10800秒
// checkperiod: 每10分钟检查一次过期项
const serverCache = new NodeCache({
  stdTTL: 10800, // 3小时缓存
  checkperiod: 600, // 10分钟检查周期
  useClones: false, // 不克隆对象，提升性能
});

export class CacheService {
  // 获取缓存
  static get<T>(key: string): T | undefined {
    return serverCache.get<T>(key);
  }

  // 设置缓存
  static set<T>(key: string, value: T, ttl?: number): boolean {
    return serverCache.set(key, value, ttl || 10800);
  }

  // 删除单个缓存
  static delete(key: string): number {
    return serverCache.del(key);
  }

  // 删除多个缓存（支持通配符）
  static deletePattern(pattern: string): number {
    const keys = serverCache.keys();
    const matchingKeys = keys.filter(key => {
      if (pattern.endsWith('*')) {
        return key.startsWith(pattern.slice(0, -1));
      }
      return key === pattern;
    });
    return serverCache.del(matchingKeys);
  }

  // 清除所有缓存
  static flush(): void {
    serverCache.flushAll();
  }

  // 获取缓存统计
  static getStats() {
    return serverCache.getStats();
  }
}

// 缓存键生成器
export const CacheKeys = {
  // 分类相关
  allCategories: () => 'categories:all',
  mainCategories: () => 'categories:main',
  subCategories: (parentId: string) => `categories:sub:${parentId}`,
  category: (id: string) => `category:${id}`,
  
  // 视频相关
  allVideos: () => 'videos:all',
  videosByCategory: (categoryId: string) => `videos:category:${categoryId}`,
  video: (id: string) => `video:${id}`,
  
  // 横幅相关
  allBanners: () => 'banners:all',
  activeBanners: () => 'banners:active',
  
  // 弹窗广告相关
  allPopupAds: () => 'popup-ads:all',
  activePopupAds: () => 'popup-ads:active',
  
  // 站点设置
  siteSetting: (key: string) => `setting:${key}`,
  allSettings: () => 'settings:all',
  
  // 分析数据
  analytics: () => 'analytics:all',
};
