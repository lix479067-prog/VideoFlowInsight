// Reference: javascript_database blueprint - modified for our schema
import {
  users,
  categories,
  videos,
  banners,
  analytics,
  popupAds,
  siteSettings,
  type User,
  type InsertUser,
  type Category,
  type InsertCategory,
  type Video,
  type InsertVideo,
  type Banner,
  type InsertBanner,
  type Analytics,
  type InsertAnalytics,
  type PopupAd,
  type InsertPopupAd,
  type SiteSetting,
  type InsertSiteSetting,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, sql, inArray, and, gte } from "drizzle-orm";
import { CacheService, CacheKeys } from "./cache";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserLastLogin(id: string): Promise<void>;

  // Categories
  getCategories(): Promise<Category[]>;
  getMainCategories(): Promise<Category[]>;
  getSubCategories(parentId: string): Promise<Category[]>;
  getCategory(id: string): Promise<Category | undefined>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: string, name: string): Promise<Category>;
  deleteCategory(id: string, deleteVideos: boolean): Promise<void>;

  // Videos
  getVideos(categoryId?: string, page?: number, limit?: number): Promise<{
    videos: Video[];
    hasMore: boolean;
    total: number;
    currentPage: number;
  }>;
  getVideo(id: string): Promise<Video | undefined>;
  createVideo(video: InsertVideo): Promise<Video>;
  updateVideo(id: string, video: Partial<InsertVideo>): Promise<Video>;
  deleteVideo(id: string): Promise<void>;
  incrementVideoViews(id: string): Promise<void>;

  // Banners
  getBanners(): Promise<Banner[]>;
  getActiveBanners(): Promise<Banner[]>;
  createBanner(banner: InsertBanner): Promise<Banner>;
  updateBanner(id: string, banner: InsertBanner): Promise<Banner>;
  deleteBanner(id: string): Promise<void>;
  incrementBannerClicks(id: string): Promise<void>;

  // Analytics
  getAnalytics(): Promise<Analytics[]>;
  createAnalytics(analytics: InsertAnalytics): Promise<Analytics>;
  hasRecentVisit(ipAddress: string, hoursAgo: number): Promise<boolean>;

  // Popup Ads
  getPopupAds(): Promise<PopupAd[]>;
  getActivePopupAds(): Promise<PopupAd[]>;
  createPopupAd(popupAd: InsertPopupAd): Promise<PopupAd>;
  updatePopupAd(id: string, popupAd: Partial<InsertPopupAd>): Promise<PopupAd>;
  deletePopupAd(id: string): Promise<void>;
  incrementPopupAdClicks(id: string): Promise<void>;
  togglePopupAdStatus(id: string, isActive: boolean): Promise<void>;

  // Site Settings
  getSiteSetting(key: string): Promise<SiteSetting | undefined>;
  getAllSiteSettings(): Promise<SiteSetting[]>;
  updateSiteSetting(key: string, value: string): Promise<SiteSetting>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUserLastLogin(id: string): Promise<void> {
    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, id));
  }

  // Categories
  async getCategories(): Promise<Category[]> {
    const cacheKey = CacheKeys.allCategories();
    const cached = CacheService.get<Category[]>(cacheKey);
    if (cached) return cached;

    const result = await db.select().from(categories).orderBy(categories.order);
    CacheService.set(cacheKey, result);
    return result;
  }

  async getMainCategories(): Promise<Category[]> {
    const cacheKey = CacheKeys.mainCategories();
    const cached = CacheService.get<Category[]>(cacheKey);
    if (cached) return cached;

    const result = await db
      .select()
      .from(categories)
      .where(sql`${categories.parentId} IS NULL`)
      .orderBy(categories.order);
    CacheService.set(cacheKey, result);
    return result;
  }

  async getSubCategories(parentId: string): Promise<Category[]> {
    const cacheKey = CacheKeys.subCategories(parentId);
    const cached = CacheService.get<Category[]>(cacheKey);
    if (cached) return cached;

    const result = await db
      .select()
      .from(categories)
      .where(eq(categories.parentId, parentId))
      .orderBy(categories.order);
    CacheService.set(cacheKey, result);
    return result;
  }

  async getCategory(id: string): Promise<Category | undefined> {
    const cacheKey = CacheKeys.category(id);
    const cached = CacheService.get<Category>(cacheKey);
    if (cached) return cached;

    const [category] = await db.select().from(categories).where(eq(categories.id, id));
    if (category) {
      CacheService.set(cacheKey, category);
    }
    return category || undefined;
  }

  async createCategory(insertCategory: InsertCategory): Promise<Category> {
    // 自动生成 slug（如果没有提供）
    const slug = insertCategory.slug || 
      insertCategory.name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^\w\u4e00-\u9fa5-]/g, '') // 保留中文、英文、数字、连字符
        .replace(/-+/g, '-') // 多个连字符合并为一个
        .replace(/^-|-$/g, ''); // 删除首尾连字符
    
    const [category] = await db
      .insert(categories)
      .values({
        ...insertCategory,
        slug: slug || 'category', // 如果生成的 slug 为空，使用默认值
      })
      .returning();
    
    // 清除分类相关缓存
    CacheService.deletePattern('categories:*');
    
    return category;
  }

  async updateCategory(id: string, name: string): Promise<Category> {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new Error('分类名称不能为空');
    }
    
    // 自动更新 slug
    const slug = trimmedName
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\w\u4e00-\u9fa5-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    
    const [updated] = await db
      .update(categories)
      .set({ 
        name: trimmedName,
        slug: slug || 'category',
      })
      .where(eq(categories.id, id))
      .returning();
    
    // 清除分类相关缓存
    CacheService.delete(CacheKeys.category(id));
    CacheService.deletePattern('categories:*');
    
    return updated;
  }

  async deleteCategory(id: string, deleteVideos: boolean): Promise<void> {
    const category = await this.getCategory(id);
    if (!category) return;

    // 如果选择删除视频，直接删除分类（cascade会删除所有关联视频）
    if (deleteVideos) {
      await db.delete(categories).where(eq(categories.id, id));
      // 清除分类和视频相关缓存（包括单个视频缓存）
      CacheService.deletePattern('categories:*');
      CacheService.deletePattern('videos:*');
      CacheService.deletePattern('video:*');
      return;
    }

    // 如果选择不删除视频，需要重新分配视频
    const isMainCategory = !category.parentId;

    if (isMainCategory) {
      // 删除一级分类 - 需要重新分配所有子分类的视频
      await this.redistributeVideosFromMainCategory(id);
    } else {
      // 删除二级分类 - 需要重新分配该分类的视频
      await this.redistributeVideosFromSubCategory(id, category.parentId!);
    }

    // 重新分配完成后删除分类
    await db.delete(categories).where(eq(categories.id, id));
    
    // 清除分类和视频相关缓存（因为视频被重新分配了，包括单个视频缓存）
    CacheService.deletePattern('categories:*');
    CacheService.deletePattern('videos:*');
    CacheService.deletePattern('video:*');
  }

  // 重新分配二级分类的视频到同一一级分类下的其他二级分类
  private async redistributeVideosFromSubCategory(subCategoryId: string, parentId: string): Promise<void> {
    // 获取该二级分类下的所有视频
    const videosToRedistribute = await db
      .select()
      .from(videos)
      .where(eq(videos.categoryId, subCategoryId));

    if (videosToRedistribute.length === 0) return;

    // 获取同一级分类下的其他二级分类
    const siblingCategories = await db
      .select()
      .from(categories)
      .where(sql`${categories.parentId} = ${parentId} AND ${categories.id} != ${subCategoryId}`);

    let targetCategories: Category[] = [];

    if (siblingCategories.length > 0) {
      // 优先使用兄弟分类
      targetCategories = siblingCategories;
    } else {
      // 如果没有兄弟分类，查找其他一级分类的所有二级分类
      const otherMainCategories = await db
        .select()
        .from(categories)
        .where(sql`${categories.parentId} IS NULL AND ${categories.id} != ${parentId}`);

      for (const mainCat of otherMainCategories) {
        const subs = await this.getSubCategories(mainCat.id);
        targetCategories.push(...subs);
      }
    }

    // 如果找不到任何目标分类，抛出错误
    if (targetCategories.length === 0) {
      throw new Error('无法删除该分类：没有其他分类可以接收视频。请先创建其他分类或选择删除所有视频。');
    }

    // 平均分配到目标分类中
    for (let i = 0; i < videosToRedistribute.length; i++) {
      const targetCategory = targetCategories[i % targetCategories.length];
      await db
        .update(videos)
        .set({ categoryId: targetCategory.id })
        .where(eq(videos.id, videosToRedistribute[i].id));
    }
  }

  // 重新分配一级分类下所有视频到其他一级分类
  private async redistributeVideosFromMainCategory(mainCategoryId: string): Promise<void> {
    // 获取该一级分类下的所有子分类
    const subCategories = await this.getSubCategories(mainCategoryId);
    const subCategoryIds = subCategories.map(c => c.id);

    if (subCategoryIds.length === 0) return;

    // 获取所有视频
    const videosToRedistribute = await db
      .select()
      .from(videos)
      .where(inArray(videos.categoryId, subCategoryIds));

    if (videosToRedistribute.length === 0) return;

    // 获取其他一级分类
    const otherMainCategories = await db
      .select()
      .from(categories)
      .where(sql`${categories.parentId} IS NULL AND ${categories.id} != ${mainCategoryId}`);

    // 收集所有其他一级分类的二级分类
    const targetSubCategories: Category[] = [];
    for (const mainCat of otherMainCategories) {
      const subs = await this.getSubCategories(mainCat.id);
      targetSubCategories.push(...subs);
    }

    // 如果找不到任何目标分类，抛出错误
    if (targetSubCategories.length === 0) {
      throw new Error('无法删除该分类：没有其他分类可以接收视频。请先创建其他分类或选择删除所有视频。');
    }

    // 平均分配视频
    for (let i = 0; i < videosToRedistribute.length; i++) {
      const targetCategory = targetSubCategories[i % targetSubCategories.length];
      await db
        .update(videos)
        .set({ categoryId: targetCategory.id })
        .where(eq(videos.id, videosToRedistribute[i].id));
    }
  }

  // Videos - 支持分页
  async getVideos(categoryId?: string, page: number = 1, limit: number = 20): Promise<{
    videos: Video[];
    hasMore: boolean;
    total: number;
    currentPage: number;
  }> {
    const offset = (page - 1) * limit;
    const cacheKey = categoryId 
      ? `videos:category:${categoryId}:page:${page}:limit:${limit}`
      : `videos:all:page:${page}:limit:${limit}`;
    
    const cached = CacheService.get<{ videos: Video[]; hasMore: boolean; total: number; currentPage: number }>(cacheKey);
    if (cached) return cached;

    let videosQuery;
    let totalQuery;
    
    if (categoryId) {
      // Check if this is a main category (has children)
      const subCategories = await this.getSubCategories(categoryId);
      
      if (subCategories.length > 0) {
        // This is a main category, get videos from all sub-categories
        const subCategoryIds = subCategories.map(c => c.id);
        videosQuery = db
          .select()
          .from(videos)
          .where(inArray(videos.categoryId, subCategoryIds))
          .orderBy(desc(videos.createdAt))
          .limit(limit)
          .offset(offset);
        
        totalQuery = db
          .select({ count: sql<number>`count(*)` })
          .from(videos)
          .where(inArray(videos.categoryId, subCategoryIds));
      } else {
        // This is a sub-category, get videos directly
        videosQuery = db
          .select()
          .from(videos)
          .where(eq(videos.categoryId, categoryId))
          .orderBy(desc(videos.createdAt))
          .limit(limit)
          .offset(offset);
        
        totalQuery = db
          .select({ count: sql<number>`count(*)` })
          .from(videos)
          .where(eq(videos.categoryId, categoryId));
      }
    } else {
      videosQuery = db
        .select()
        .from(videos)
        .orderBy(desc(videos.createdAt))
        .limit(limit)
        .offset(offset);
      
      totalQuery = db
        .select({ count: sql<number>`count(*)` })
        .from(videos);
    }
    
    const [videosResult, totalResult] = await Promise.all([
      videosQuery,
      totalQuery
    ]);
    
    const total = Number(totalResult[0]?.count || 0);
    const hasMore = offset + videosResult.length < total;
    
    const result = {
      videos: videosResult,
      hasMore,
      total,
      currentPage: page,
    };
    
    CacheService.set(cacheKey, result);
    return result;
  }

  async getVideo(id: string): Promise<Video | undefined> {
    const cacheKey = CacheKeys.video(id);
    const cached = CacheService.get<Video>(cacheKey);
    if (cached) return cached;

    const [video] = await db.select().from(videos).where(eq(videos.id, id));
    if (video) {
      CacheService.set(cacheKey, video);
    }
    return video || undefined;
  }

  async createVideo(insertVideo: InsertVideo): Promise<Video> {
    const [video] = await db
      .insert(videos)
      .values(insertVideo)
      .returning();
    
    // 清除视频相关缓存（列表缓存）
    CacheService.deletePattern('videos:*');
    
    return video;
  }

  async updateVideo(id: string, updateData: Partial<InsertVideo>): Promise<Video> {
    const [video] = await db
      .update(videos)
      .set(updateData)
      .where(eq(videos.id, id))
      .returning();
    
    // 清除视频相关缓存（包括单个视频和列表缓存）
    CacheService.delete(CacheKeys.video(id));
    CacheService.deletePattern('videos:*');
    
    return video;
  }

  async deleteVideo(id: string): Promise<void> {
    await db.delete(videos).where(eq(videos.id, id));
    
    // 清除视频相关缓存（包括单个视频和列表缓存）
    CacheService.delete(CacheKeys.video(id));
    CacheService.deletePattern('videos:*');
    CacheService.deletePattern('video:*');
  }

  async incrementVideoViews(id: string): Promise<void> {
    const video = await this.getVideo(id);
    if (video) {
      await db
        .update(videos)
        .set({ views: video.views + 1 })
        .where(eq(videos.id, id));
      
      // 仅清除该视频的缓存，不清除列表缓存（观看次数更新不需要刷新整个列表）
      CacheService.delete(CacheKeys.video(id));
    }
  }

  // Banners
  async getBanners(): Promise<Banner[]> {
    const cacheKey = CacheKeys.allBanners();
    const cached = CacheService.get<Banner[]>(cacheKey);
    if (cached) return cached;

    const result = await db.select().from(banners).orderBy(desc(banners.createdAt));
    CacheService.set(cacheKey, result);
    return result;
  }

  async getActiveBanners(): Promise<Banner[]> {
    const cacheKey = CacheKeys.activeBanners();
    const cached = CacheService.get<Banner[]>(cacheKey);
    if (cached) return cached;

    const result = await db
      .select()
      .from(banners)
      .where(eq(banners.isActive, true))
      .orderBy(desc(banners.createdAt));
    CacheService.set(cacheKey, result);
    return result;
  }

  async createBanner(insertBanner: InsertBanner): Promise<Banner> {
    const [banner] = await db
      .insert(banners)
      .values(insertBanner)
      .returning();
    
    // 清除横幅相关缓存
    CacheService.deletePattern('banners:*');
    
    return banner;
  }

  async updateBanner(id: string, insertBanner: InsertBanner): Promise<Banner> {
    const [banner] = await db
      .update(banners)
      .set(insertBanner)
      .where(eq(banners.id, id))
      .returning();
    
    // 清除横幅相关缓存
    CacheService.deletePattern('banners:*');
    
    return banner;
  }

  async deleteBanner(id: string): Promise<void> {
    await db.delete(banners).where(eq(banners.id, id));
    
    // 清除横幅相关缓存
    CacheService.deletePattern('banners:*');
  }

  async incrementBannerClicks(id: string): Promise<void> {
    const [banner] = await db.select().from(banners).where(eq(banners.id, id));
    if (banner) {
      await db
        .update(banners)
        .set({ clicks: banner.clicks + 1 })
        .where(eq(banners.id, id));
      // 点击次数更新不清除缓存，以保持高性能
    }
  }

  // 辅助函数：获取北京时间的时间点（UTC+8）
  private getBeijingTime(date: Date = new Date()): Date {
    const beijingOffset = 8 * 60; // 北京时间UTC+8（分钟）
    const localOffset = date.getTimezoneOffset(); // 本地时区偏移（分钟）
    return new Date(date.getTime() + (beijingOffset + localOffset) * 60 * 1000);
  }

  private getBeijingDayStart(date: Date = new Date()): Date {
    const beijingTime = this.getBeijingTime(date);
    beijingTime.setHours(0, 0, 0, 0);
    // 转回UTC时间
    const beijingOffset = 8 * 60;
    return new Date(beijingTime.getTime() - beijingOffset * 60 * 1000);
  }

  // Analytics
  async getAnalytics(): Promise<Analytics[]> {
    return await db.select().from(analytics).orderBy(desc(analytics.visitedAt)).limit(500);
  }

  async getAnalyticsSummary(): Promise<{
    totalVisits: number;
    uniqueIPs: number;
    todayVisits: number;
    weekVisits: number;
    monthVisits: number;
    recentRecords: Analytics[];
  }> {
    // 计算北京时间的关键时间点
    const now = new Date();
    const todayStart = this.getBeijingDayStart(now); // 今天0点（北京时间）
    
    // 近7天开始时间（北京时间7天前的0点）
    const weekStart = this.getBeijingDayStart(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));
    
    // 本月开始时间（北京时间本月1号0点）
    const beijingNow = this.getBeijingTime(now);
    const monthStartBeijing = new Date(beijingNow);
    monthStartBeijing.setDate(1);
    monthStartBeijing.setHours(0, 0, 0, 0);
    const beijingOffset = 8 * 60;
    const monthStart = new Date(monthStartBeijing.getTime() - beijingOffset * 60 * 1000);
    
    // 总统计
    const [summary] = await db
      .select({
        totalVisits: sql<number>`count(*)::int`,
        uniqueIPs: sql<number>`count(distinct ${analytics.ipAddress})::int`
      })
      .from(analytics);
    
    // 今日访问量
    const [todaySummary] = await db
      .select({
        count: sql<number>`count(*)::int`
      })
      .from(analytics)
      .where(gte(analytics.visitedAt, todayStart));
    
    // 近7日访问量
    const [weekSummary] = await db
      .select({
        count: sql<number>`count(*)::int`
      })
      .from(analytics)
      .where(gte(analytics.visitedAt, weekStart));
    
    // 本月访问量
    const [monthSummary] = await db
      .select({
        count: sql<number>`count(*)::int`
      })
      .from(analytics)
      .where(gte(analytics.visitedAt, monthStart));
    
    const recentRecords = await db
      .select()
      .from(analytics)
      .orderBy(desc(analytics.visitedAt))
      .limit(100);
    
    return {
      totalVisits: summary?.totalVisits || 0,
      uniqueIPs: summary?.uniqueIPs || 0,
      todayVisits: todaySummary?.count || 0,
      weekVisits: weekSummary?.count || 0,
      monthVisits: monthSummary?.count || 0,
      recentRecords
    };
  }

  async createAnalytics(insertAnalytics: InsertAnalytics): Promise<Analytics> {
    const [analytic] = await db
      .insert(analytics)
      .values(insertAnalytics)
      .returning();
    return analytic;
  }

  async hasRecentVisit(ipAddress: string, hoursAgo: number = 6): Promise<boolean> {
    const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
    
    const recentVisit = await db
      .select()
      .from(analytics)
      .where(
        and(
          eq(analytics.ipAddress, ipAddress),
          gte(analytics.visitedAt, cutoffTime)
        )
      )
      .limit(1);
    
    return recentVisit.length > 0;
  }

  // Popup Ads
  async getPopupAds(): Promise<PopupAd[]> {
    const cacheKey = CacheKeys.allPopupAds();
    const cached = CacheService.get<PopupAd[]>(cacheKey);
    if (cached) return cached;

    const result = await db.select().from(popupAds).orderBy(popupAds.priority, desc(popupAds.createdAt));
    CacheService.set(cacheKey, result);
    return result;
  }

  async getActivePopupAds(): Promise<PopupAd[]> {
    const cacheKey = CacheKeys.activePopupAds();
    const cached = CacheService.get<PopupAd[]>(cacheKey);
    if (cached) return cached;

    const result = await db
      .select()
      .from(popupAds)
      .where(eq(popupAds.isActive, true))
      .orderBy(popupAds.priority, desc(popupAds.createdAt))
      .limit(3);
    CacheService.set(cacheKey, result);
    return result;
  }

  async createPopupAd(insertPopupAd: InsertPopupAd): Promise<PopupAd> {
    const [popupAd] = await db
      .insert(popupAds)
      .values(insertPopupAd)
      .returning();
    
    // 清除弹窗广告相关缓存
    CacheService.deletePattern('popup-ads:*');
    
    return popupAd;
  }

  async updatePopupAd(id: string, updateData: Partial<InsertPopupAd>): Promise<PopupAd> {
    const [popupAd] = await db
      .update(popupAds)
      .set({
        ...updateData,
        updatedAt: new Date(), // 更新时自动设置更新时间
      })
      .where(eq(popupAds.id, id))
      .returning();
    
    // 清除弹窗广告相关缓存
    CacheService.deletePattern('popup-ads:*');
    
    return popupAd;
  }

  async deletePopupAd(id: string): Promise<void> {
    await db.delete(popupAds).where(eq(popupAds.id, id));
    
    // 清除弹窗广告相关缓存
    CacheService.deletePattern('popup-ads:*');
  }

  async incrementPopupAdClicks(id: string): Promise<void> {
    const [popupAd] = await db.select().from(popupAds).where(eq(popupAds.id, id));
    if (popupAd) {
      await db
        .update(popupAds)
        .set({ clicks: popupAd.clicks + 1 })
        .where(eq(popupAds.id, id));
      // 点击次数更新不清除缓存，以保持高性能
    }
  }

  async togglePopupAdStatus(id: string, isActive: boolean): Promise<void> {
    await db
      .update(popupAds)
      .set({ isActive })
      .where(eq(popupAds.id, id));
    
    // 清除弹窗广告相关缓存
    CacheService.deletePattern('popup-ads:*');
  }

  // Site Settings
  async getSiteSetting(key: string): Promise<SiteSetting | undefined> {
    const cacheKey = CacheKeys.siteSetting(key);
    const cached = CacheService.get<SiteSetting>(cacheKey);
    if (cached) return cached;

    const [setting] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, key));
    if (setting) {
      CacheService.set(cacheKey, setting);
    }
    return setting || undefined;
  }

  async getAllSiteSettings(): Promise<SiteSetting[]> {
    const cacheKey = CacheKeys.allSettings();
    const cached = CacheService.get<SiteSetting[]>(cacheKey);
    if (cached) return cached;

    const result = await db.select().from(siteSettings);
    CacheService.set(cacheKey, result);
    return result;
  }

  async updateSiteSetting(key: string, value: string): Promise<SiteSetting> {
    const existing = await this.getSiteSetting(key);
    
    let result: SiteSetting;
    if (existing) {
      const [updated] = await db
        .update(siteSettings)
        .set({ value, updatedAt: new Date() })
        .where(eq(siteSettings.key, key))
        .returning();
      result = updated;
    } else {
      const [created] = await db
        .insert(siteSettings)
        .values({ key, value })
        .returning();
      result = created;
    }
    
    // 清除站点设置相关缓存
    CacheService.delete(CacheKeys.siteSetting(key));
    CacheService.deletePattern('settings:*');
    
    return result;
  }
}

export const storage = new DatabaseStorage();
