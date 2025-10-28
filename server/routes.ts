import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { insertUserSchema, insertVideoSchema, insertCategorySchema, insertBannerSchema, insertPopupAdSchema } from "@shared/schema";

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-in-production";

// Extend Express Request to include user info
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        username: string;
        isAdmin: boolean;
      };
    }
  }
}

// Middleware to track IP analytics (6-hour deduplication)
async function trackAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    // 获取真实IP（Express已配置trust proxy，会自动处理X-Forwarded-For）
    const ipAddress = req.ip || 'unknown';
    const userAgent = req.headers['user-agent'];
    const page = req.path;

    // 只统计页面访问，不统计 API 请求和静态资源
    const shouldTrack = !page.startsWith('/api') && 
                       !page.startsWith('/src') && 
                       !page.startsWith('/@') &&
                       !page.includes('.tsx') &&
                       !page.includes('.ts') &&
                       !page.includes('.png') &&
                       !page.includes('.jpg') &&
                       !page.includes('.css') &&
                       !page.includes('.js');

    if (shouldTrack) {
      // 检查6小时内是否已有访问记录
      const hasRecent = await storage.hasRecentVisit(ipAddress, 6);
      
      if (!hasRecent) {
        // 6小时内没有访问过，记录新访问
        await storage.createAnalytics({
          ipAddress,
          userAgent,
          page,
        });
      }
    }
  } catch (error) {
    console.error('Analytics tracking error:', error);
  }
  next();
}

// Middleware to verify authentication
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: "未授权" });
    }

    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: string;
      username: string;
      isAdmin: boolean;
    };

    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: "无效的token" });
  }
}

// Middleware to verify admin role
async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ error: "需要管理员权限" });
  }
  next();
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Apply analytics tracking to all routes
  app.use(trackAnalytics);

  // ===== Auth Routes =====
  
  // Register
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const data = insertUserSchema.parse(req.body);
      
      // Check if username already exists
      const existingUser = await storage.getUserByUsername(data.username);
      if (existingUser) {
        return res.status(400).json({ error: "用户名已被注册" });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(data.password, 10);

      // Create user
      const user = await storage.createUser({
        ...data,
        password: hashedPassword,
        isAdmin: false,
      });

      // Generate JWT token
      const token = jwt.sign(
        { id: user.id, username: user.username, isAdmin: user.isAdmin },
        JWT_SECRET,
        { expiresIn: '30d' }
      );

      // Don't return password
      const { password, ...userWithoutPassword } = user;
      res.json({ user: userWithoutPassword, token });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Login
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;

      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "用户名或密码错误" });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: "用户名或密码错误" });
      }

      // 更新最新登录时间
      await storage.updateUserLastLogin(user.id);

      // Generate JWT token
      const token = jwt.sign(
        { id: user.id, username: user.username, isAdmin: user.isAdmin },
        JWT_SECRET,
        { expiresIn: '30d' }
      );

      const { password: _, ...userWithoutPassword } = user;
      res.json({ user: { ...userWithoutPassword, lastLoginAt: new Date() }, token });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ===== Public Routes =====

  // Get all categories
  app.get("/api/categories", async (req: Request, res: Response) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get main categories (top-level)
  app.get("/api/categories/main", async (req: Request, res: Response) => {
    try {
      const categories = await storage.getMainCategories();
      res.json(categories);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get sub-categories for a main category
  app.get("/api/categories/:parentId/sub", async (req: Request, res: Response) => {
    try {
      const subCategories = await storage.getSubCategories(req.params.parentId);
      res.json(subCategories);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get single video (must come before the categoryId route)
  app.get("/api/video/:id", async (req: Request, res: Response) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ error: "视频未找到" });
      }
      res.json(video);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get videos (optionally filtered by category) - 支持分页
  app.get("/api/videos/:categoryId?", async (req: Request, res: Response) => {
    try {
      const { categoryId } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      
      let result;
      if (categoryId && categoryId !== 'all') {
        result = await storage.getVideos(categoryId, page, limit);
      } else {
        result = await storage.getVideos(undefined, page, limit);
      }
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Increment video views
  app.post("/api/video/:id/view", async (req: Request, res: Response) => {
    try {
      await storage.incrementVideoViews(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get active banners
  app.get("/api/banners/active", async (req: Request, res: Response) => {
    try {
      const banners = await storage.getActiveBanners();
      res.json(banners);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Increment banner clicks
  app.post("/api/banners/:id/click", async (req: Request, res: Response) => {
    try {
      await storage.incrementBannerClicks(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== Admin Routes =====
  // Protected with authentication and admin authorization middleware

  // Videos Management - 管理后台返回所有视频（不分页，便于管理）
  app.get("/api/admin/videos", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      // 管理后台一次性获取所有视频（使用大limit）
      const result = await storage.getVideos(undefined, 1, 10000);
      res.json(result.videos);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/videos", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertVideoSchema.parse(req.body);
      const video = await storage.createVideo(data);
      res.json(video);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.put("/api/admin/videos/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertVideoSchema.partial().parse(req.body);
      const video = await storage.updateVideo(req.params.id, data);
      res.json(video);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.delete("/api/admin/videos/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteVideo(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Categories Management
  app.post("/api/admin/categories", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertCategorySchema.parse(req.body);
      const category = await storage.createCategory(data);
      res.json(category);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.put("/api/admin/categories/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const { name } = req.body;
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: "分类名称不能为空" });
      }
      const category = await storage.updateCategory(req.params.id, name);
      res.json(category);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.delete("/api/admin/categories/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const deleteVideos = req.query.deleteVideos === 'true';
      await storage.deleteCategory(req.params.id, deleteVideos);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Banners Management
  app.get("/api/admin/banners", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const banners = await storage.getBanners();
      res.json(banners);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/banners", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertBannerSchema.parse(req.body);
      const banner = await storage.createBanner(data);
      res.json(banner);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/admin/banners/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertBannerSchema.parse(req.body);
      const banner = await storage.updateBanner(req.params.id, data);
      res.json(banner);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.delete("/api/admin/banners/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteBanner(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Analytics
  app.get("/api/admin/analytics", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const summary = await storage.getAnalyticsSummary();
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== Popup Ads Routes =====
  
  // Get active popup ads (public) - returns up to 3 active ads
  app.get("/api/popup-ads/active", async (req: Request, res: Response) => {
    try {
      const popupAds = await storage.getActivePopupAds();
      res.json(popupAds);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Track popup ad click (public)
  app.post("/api/popup-ads/:id/click", async (req: Request, res: Response) => {
    try {
      await storage.incrementPopupAdClicks(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Get all popup ads
  app.get("/api/admin/popup-ads", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const popupAds = await storage.getPopupAds();
      res.json(popupAds);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Create popup ad
  app.post("/api/admin/popup-ads", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertPopupAdSchema.parse(req.body);
      const popupAd = await storage.createPopupAd(data);
      res.json(popupAd);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Admin: Update popup ad
  app.put("/api/admin/popup-ads/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertPopupAdSchema.partial().parse(req.body);
      const popupAd = await storage.updatePopupAd(req.params.id, data);
      res.json(popupAd);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Admin: Toggle popup ad status
  app.patch("/api/admin/popup-ads/:id/toggle", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const { isActive } = req.body;
      await storage.togglePopupAdStatus(req.params.id, isActive);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Delete popup ad
  app.delete("/api/admin/popup-ads/:id", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deletePopupAd(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ===== Site Settings Routes =====
  
  // Get single site setting (public)
  app.get("/api/settings/:key", async (req: Request, res: Response) => {
    try {
      const setting = await storage.getSiteSetting(req.params.key);
      if (!setting) {
        return res.status(404).json({ error: "设置不存在" });
      }
      res.json(setting);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get all site settings (public)
  app.get("/api/settings", async (req: Request, res: Response) => {
    try {
      const settings = await storage.getAllSiteSettings();
      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Update site setting
  app.put("/api/admin/settings", requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      const { key, value } = req.body;
      if (!key || !value) {
        return res.status(400).json({ error: "key和value都是必填项" });
      }
      const setting = await storage.updateSiteSetting(key, value);
      res.json(setting);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
