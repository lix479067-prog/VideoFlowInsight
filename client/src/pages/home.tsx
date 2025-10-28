import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Play, Clock, Eye, LogOut, Settings, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/lib/auth';
import { formatDuration, formatViews } from '@/lib/utils';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { LoginDialog } from '@/components/login-dialog';
import { ThemeToggle } from '@/components/theme-toggle';
import type { Category, Video, Banner, SiteSetting } from '@shared/schema';

// 分页响应类型
type PaginatedVideosResponse = {
  videos: Video[];
  hasMore: boolean;
  total: number;
  currentPage: number;
};

export default function HomePage() {
  const [, setLocation] = useLocation();
  const { user, logout, isAdmin, isLoading } = useAuth();
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [selectedMainCategory, setSelectedMainCategory] = useState<string | null>(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('all');
  
  // 分页状态
  const [currentPage, setCurrentPage] = useState(1);
  const [allLoadedVideos, setAllLoadedVideos] = useState<Video[]>([]);
  const VIDEOS_PER_PAGE = 20;

  // 强制管理员跳转到后台
  useEffect(() => {
    if (!isLoading && isAdmin) {
      setLocation('/admin');
    }
  }, [isAdmin, isLoading, setLocation]);

  // 强制用户登录 - 进入网站自动弹出登录窗口
  // 等待 AuthProvider 初始化完成后再判断
  useEffect(() => {
    if (!isLoading && !user) {
      setLoginDialogOpen(true);
    }
  }, [user, isLoading]);

  // 获取网站标题设置
  const { data: siteTitleSetting, isLoading: isSiteTitleLoading } = useQuery<SiteSetting>({
    queryKey: ['/api/settings', 'site_title'],
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60 * 24, // 24小时
  });

  const siteTitle = siteTitleSetting?.value || '战神捶我捶我捶死我';

  // 获取横幅轮播间隔设置
  const { data: bannerIntervalSetting } = useQuery<SiteSetting>({
    queryKey: ['/api/settings', 'banner_interval'],
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60 * 24, // 24小时
  });

  const bannerInterval = parseInt(bannerIntervalSetting?.value || '10') * 1000; // 转换为毫秒，默认10秒

  // 获取主分类
  const { data: mainCategories = [], isLoading: isCategoriesLoading } = useQuery<Category[]>({
    queryKey: ['/api/categories/main'],
  });

  // 设置默认主分类为日韩（第一个）
  useEffect(() => {
    if (mainCategories.length > 0 && !selectedMainCategory) {
      setSelectedMainCategory(mainCategories[0].id);
    }
  }, [mainCategories, selectedMainCategory]);

  // 获取当前主分类的子分类
  const { data: subCategories = [] } = useQuery<Category[]>({
    queryKey: selectedMainCategory ? ['/api/categories', selectedMainCategory, 'sub'] : [],
    enabled: !!selectedMainCategory,
  });

  // 获取视频列表 - 支持分页
  const getVideosQueryKey = () => {
    if (!selectedMainCategory) return [`/api/videos?page=${currentPage}&limit=20`];
    if (selectedSubCategory === 'all') {
      // 获取主分类下的所有视频
      return [`/api/videos/${selectedMainCategory}?page=${currentPage}&limit=20`];
    }
    // 获取子分类的视频
    return [`/api/videos/${selectedSubCategory}?page=${currentPage}&limit=20`];
  };

  const { data: videoData, isLoading: isVideosLoading } = useQuery<PaginatedVideosResponse>({
    queryKey: getVideosQueryKey(),
    enabled: !!selectedMainCategory, // 只在有选中分类时加载
  });

  // 当获取到新的视频数据时，累积到已加载列表
  useEffect(() => {
    if (videoData?.videos) {
      if (currentPage === 1) {
        // 第一页，直接设置
        setAllLoadedVideos(videoData.videos);
      } else {
        // 后续页，追加到现有列表
        setAllLoadedVideos(prev => [...prev, ...videoData.videos]);
      }
    }
  }, [videoData, currentPage]);

  const hasMore = videoData?.hasMore || false;

  // 智能预加载：当有下一页时，预取下一页数据
  useEffect(() => {
    if (hasMore && selectedMainCategory) {
      const nextPage = currentPage + 1;
      let nextPageKey;
      
      if (selectedSubCategory === 'all') {
        nextPageKey = [`/api/videos/${selectedMainCategory}?page=${nextPage}&limit=20`];
      } else {
        nextPageKey = [`/api/videos/${selectedSubCategory}?page=${nextPage}&limit=20`];
      }
      
      // 预取下一页数据（在空闲时）
      const prefetchTimer = setTimeout(() => {
        queryClient.prefetchQuery({
          queryKey: nextPageKey,
        });
      }, 1000); // 1秒后预取，避免立即占用带宽
      
      return () => clearTimeout(prefetchTimer);
    }
  }, [hasMore, currentPage, selectedMainCategory, selectedSubCategory]);

  const { data: banners = [], isLoading: isBannersLoading } = useQuery<Banner[]>({
    queryKey: ['/api/banners/active'],
  });

  // 横幅轮播状态
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);

  // 横幅轮播逻辑
  useEffect(() => {
    if (banners.length <= 1) {
      // 如果只有0个或1个横幅，不需要轮播
      setCurrentBannerIndex(0);
      return;
    }

    // 设置定时器，自动切换到下一个横幅
    const timer = setInterval(() => {
      setCurrentBannerIndex((prevIndex) => (prevIndex + 1) % banners.length);
    }, bannerInterval);

    // 清理定时器
    return () => clearInterval(timer);
  }, [banners.length, bannerInterval]);

  const activeBanner = banners[currentBannerIndex];

  const bannerClickMutation = useMutation({
    mutationFn: async (bannerId: string) => {
      return await apiRequest('POST', `/api/banners/${bannerId}/click`, {});
    },
  });

  const handleBannerClick = (banner: Banner) => {
    bannerClickMutation.mutate(banner.id);
    if (banner.linkUrl) {
      window.open(banner.linkUrl, '_blank');
    }
  };

  const handleVideoClick = (videoId: string) => {
    // 未登录用户不能观看视频
    if (!user) {
      setLoginDialogOpen(true);
      return;
    }
    setLocation(`/video/${videoId}`);
  };

  const handleMainCategoryChange = (categoryId: string) => {
    setSelectedMainCategory(categoryId);
    setSelectedSubCategory('all'); // 重置子分类为"全部"
    setCurrentPage(1); // 重置页码
    setAllLoadedVideos([]); // 清空已加载视频
  };

  const handleSubCategoryChange = (subCategoryId: string) => {
    setSelectedSubCategory(subCategoryId);
    setCurrentPage(1); // 重置页码
    setAllLoadedVideos([]); // 清空已加载视频
  };

  // 加载更多
  const handleLoadMore = () => {
    setCurrentPage(prev => prev + 1);
  };

  const currentMainCategory = mainCategories.find(c => c.id === selectedMainCategory);

  // 根据文本长度自适应字体大小和字间距
  const getTitleStyle = (title: string) => {
    const length = title.length;
    
    // 移动端和桌面端不同的字体大小
    if (length <= 4) {
      return {
        fontSize: 'clamp(1.125rem, 4vw, 1.25rem)', // 18px-20px
        letterSpacing: '0.15em', // 较宽的字间距
      };
    } else if (length <= 7) {
      return {
        fontSize: 'clamp(1rem, 3.5vw, 1.125rem)', // 16px-18px
        letterSpacing: '0.1em', // 适中的字间距
      };
    } else if (length <= 10) {
      return {
        fontSize: 'clamp(0.875rem, 3vw, 1rem)', // 14px-16px
        letterSpacing: '0.05em', // 紧凑的字间距
      };
    } else {
      return {
        fontSize: 'clamp(0.75rem, 2.5vw, 0.875rem)', // 12px-14px
        letterSpacing: '0.025em', // 很紧凑的字间距
      };
    }
  };

  // 检查是否正在加载关键数据
  const isPageLoading = isSiteTitleLoading || isCategoriesLoading || isVideosLoading || isBannersLoading;

  // 动态更新浏览器标签页标题
  useEffect(() => {
    if (siteTitle) {
      document.title = siteTitle;
    }
  }, [siteTitle]);

  // 如果正在加载，显示 Loading 状态
  if (isPageLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4">
          <h1 
            className="font-semibold transition-all"
            style={getTitleStyle(siteTitle)}
            data-testid="text-site-title"
          >
            {siteTitle}
          </h1>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <>
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setLocation('/admin')}
                    data-testid="button-admin"
                  >
                    <Settings className="h-5 w-5" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={logout}
                  data-testid="button-logout"
                >
                  <LogOut className="h-5 w-5" />
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </header>

      {/* Banner - Full Width, No Gap */}
      {activeBanner && (
        <div
          className="overflow-hidden cursor-pointer hover-elevate active-elevate-2 bg-muted"
          onClick={() => handleBannerClick(activeBanner)}
          data-testid="banner-ad"
        >
          <img
            src={activeBanner.imageUrl}
            alt="广告横幅"
            className="w-full h-auto object-contain"
            loading="eager"
            decoding="async"
          />
        </div>
      )}

      {/* Sub-Category Tabs - Scrollable on mobile */}
      <div className="pt-3 pb-2 px-4 overflow-x-auto">
        <div className="flex gap-2 min-w-min">
          <Button
            variant={selectedSubCategory === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleSubCategoryChange('all')}
            data-testid="subcategory-all"
            className="shrink-0 text-base font-semibold tracking-wide"
          >
            全部
          </Button>
          {subCategories.map((category) => (
            <Button
              key={category.id}
              variant={selectedSubCategory === category.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleSubCategoryChange(category.id)}
              data-testid={`subcategory-${category.slug}`}
              className="shrink-0 text-base font-semibold tracking-wide"
            >
              {category.name}
            </Button>
          ))}
        </div>
      </div>

      {/* Video Grid */}
      <div className="px-2 pb-4">
        {allLoadedVideos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p>暂无视频</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 md:gap-3">
            {allLoadedVideos.map((video: Video) => (
              <Card
                key={video.id}
                className="overflow-hidden cursor-pointer hover-elevate active-elevate-2 transition-transform duration-200"
                onClick={() => handleVideoClick(video.id)}
                data-testid={`video-card-${video.id}`}
              >
                <div className="relative aspect-video bg-muted">
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Play className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                  {video.duration && (
                    <div className="absolute bottom-1 right-1 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded">
                      {formatDuration(video.duration)}
                    </div>
                  )}
                </div>
                <div className="px-2 py-1.5">
                  <h3 className="text-xs font-medium line-clamp-2 leading-tight">
                    {video.title}
                  </h3>
                </div>
              </Card>
            ))}
          </div>
        )}
        
        {/* Load More Button */}
        {allLoadedVideos.length > 0 && hasMore && (
          <div className="flex justify-center py-6">
            <Button
              onClick={handleLoadMore}
              disabled={isVideosLoading}
              size="lg"
              data-testid="button-load-more"
              className="min-w-[200px]"
            >
              {isVideosLoading ? "加载中..." : `加载更多 (${allLoadedVideos.length}/${videoData?.total || 0})`}
            </Button>
          </div>
        )}
        
        {/* All Videos Loaded Message */}
        {allLoadedVideos.length > 0 && !hasMore && (
          <div className="text-center py-6 text-muted-foreground">
            <p>已加载全部 {allLoadedVideos.length} 个视频</p>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background h-16">
        <div className="flex h-full items-center justify-around">
          {mainCategories.map((category, index) => (
            <Button
              key={category.id}
              variant={selectedMainCategory === category.id ? 'default' : 'ghost'}
              className="flex-1 h-full rounded-none flex flex-col gap-1"
              onClick={() => handleMainCategoryChange(category.id)}
              data-testid={`nav-${category.slug}`}
            >
              <Play className="h-5 w-5" />
              <span className="text-sm font-semibold tracking-wide">
                {index === 0 ? `首页/${category.name}` : category.name}
              </span>
            </Button>
          ))}
          <Button
            variant="ghost"
            className="flex-1 h-full rounded-none flex flex-col gap-1"
            onClick={() => setLocation('/profile')}
            data-testid="nav-profile"
          >
            <User className="h-5 w-5" />
            <span className="text-sm font-semibold tracking-wide">个人</span>
          </Button>
        </div>
      </nav>

      {/* Login Dialog */}
      <LoginDialog open={loginDialogOpen} onOpenChange={setLoginDialogOpen} />
    </div>
  );
}
