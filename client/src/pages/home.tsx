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
import PopupAdDialog from '@/components/popup-ad-dialog';
import { ThemeToggle } from '@/components/theme-toggle';
import type { Category, Video, Banner } from '@shared/schema';

export default function HomePage() {
  const [, setLocation] = useLocation();
  const { user, logout, isAdmin } = useAuth();
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [selectedMainCategory, setSelectedMainCategory] = useState<string | null>(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('all');

  // 强制用户登录 - 进入网站自动弹出登录窗口
  useEffect(() => {
    if (!user) {
      setLoginDialogOpen(true);
    }
  }, [user]);

  // 获取主分类
  const { data: mainCategories = [] } = useQuery<Category[]>({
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

  // 获取视频列表
  const getVideosQueryKey = () => {
    if (!selectedMainCategory) return ['/api/videos'];
    if (selectedSubCategory === 'all') {
      // 获取主分类下的所有视频
      return ['/api/videos', selectedMainCategory];
    }
    // 获取子分类的视频
    return ['/api/videos', selectedSubCategory];
  };

  const { data: videos = [] } = useQuery<Video[]>({
    queryKey: getVideosQueryKey(),
  });

  const { data: banners = [] } = useQuery<Banner[]>({
    queryKey: ['/api/banners/active'],
  });

  const activeBanner = banners[0];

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
    setLocation(`/video/${videoId}`);
  };

  const handleMainCategoryChange = (categoryId: string) => {
    setSelectedMainCategory(categoryId);
    setSelectedSubCategory('all'); // 重置子分类为"全部"
  };

  const currentMainCategory = mainCategories.find(c => c.id === selectedMainCategory);

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4">
          <h1 className="text-lg font-semibold">视频网站</h1>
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
          className="overflow-hidden cursor-pointer hover-elevate active-elevate-2"
          onClick={() => handleBannerClick(activeBanner)}
          data-testid="banner-ad"
        >
          <img
            src={activeBanner.imageUrl}
            alt="广告横幅"
            className="w-full aspect-[21/9] md:aspect-[16/5] object-cover"
          />
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 pt-6 pb-4">

        {/* Sub-Category Tabs - Scrollable on mobile */}
        <div className="mb-6 -mx-4 px-4 overflow-x-auto">
          <div className="flex gap-2 min-w-min">
            <Button
              variant={selectedSubCategory === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedSubCategory('all')}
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
                onClick={() => setSelectedSubCategory(category.id)}
                data-testid={`subcategory-${category.slug}`}
                className="shrink-0 text-base font-semibold tracking-wide"
              >
                {category.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Video Grid */}
        {videos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p>暂无视频</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
            {videos.map((video) => (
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
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Play className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                  {video.duration && (
                    <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded">
                      {formatDuration(video.duration)}
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <h3 className="text-sm font-medium line-clamp-2 mb-1">
                    {video.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {formatViews(video.views)}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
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

      {/* Popup Ad Dialog - Shows after 10 minutes of browsing */}
      {user && <PopupAdDialog />}
    </div>
  );
}
