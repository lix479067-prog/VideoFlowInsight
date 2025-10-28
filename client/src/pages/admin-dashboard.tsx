import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Plus,
  Trash2,
  Edit,
  ArrowLeft,
  BarChart3,
  Video as VideoIcon,
  Image as ImageIcon,
  FolderOpen,
  Bell,
  Settings,
  ChevronDown,
  ChevronRight,
  MoreVertical,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { ThemeToggle } from '@/components/theme-toggle';
import { insertVideoSchema, insertCategorySchema, insertBannerSchema, insertPopupAdSchema } from '@shared/schema';
import type { Video, Category, Banner, Analytics, PopupAd, SiteSetting } from '@shared/schema';

const videoFormSchema = insertVideoSchema.extend({
  categoryId: z.string().min(1, '请选择分类'),
});

export default function AdminDashboardPage() {
  const [, setLocation] = useLocation();
  const { logout } = useAuth();
  const { toast } = useToast();
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [bannerDialogOpen, setBannerDialogOpen] = useState(false);
  const [popupAdDialogOpen, setPopupAdDialogOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [editingPopupAd, setEditingPopupAd] = useState<PopupAd | null>(null);
  const [selectedMainCategoryId, setSelectedMainCategoryId] = useState<string>('');
  const [newSubcategoryName, setNewSubcategoryName] = useState<string>('');
  const [showNewSubcategoryInput, setShowNewSubcategoryInput] = useState(false);
  const [editCategoryDialogOpen, setEditCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [deleteCategoryDialogOpen, setDeleteCategoryDialogOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [deleteVideosChoice, setDeleteVideosChoice] = useState<'delete' | 'keep'>('keep');
  const [currentVideoMainCategory, setCurrentVideoMainCategory] = useState<string>('');
  const [expandedSubcategories, setExpandedSubcategories] = useState<Set<string>>(new Set());
  const [selectedSubcategoryForVideo, setSelectedSubcategoryForVideo] = useState<string>('');

  const { data: videos = [] } = useQuery<Video[]>({
    queryKey: ['/api/admin/videos'],
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['/api/categories'],
  });

  const { data: mainCategories = [] } = useQuery<Category[]>({
    queryKey: ['/api/categories/main'],
  });

  const { data: banners = [] } = useQuery<Banner[]>({
    queryKey: ['/api/admin/banners'],
  });

  const { data: analyticsSummary } = useQuery<{
    totalVisits: number;
    uniqueIPs: number;
    todayVisits: number;
    weekVisits: number;
    monthVisits: number;
    recentRecords: Analytics[];
  }>({
    queryKey: ['/api/admin/analytics'],
  });

  const { data: popupAds = [] } = useQuery<PopupAd[]>({
    queryKey: ['/api/admin/popup-ads'],
  });

  const { data: siteSettings = [] } = useQuery<SiteSetting[]>({
    queryKey: ['/api/settings'],
  });

  const siteTitleSetting = siteSettings.find(s => s.key === 'site_title');
  const bannerIntervalSetting = siteSettings.find(s => s.key === 'banner_interval');
  const [siteTitle, setSiteTitle] = useState('战神捶我捶我捶死我');
  const [bannerInterval, setBannerInterval] = useState('10');

  // 当设置加载完成后，更新state
  useEffect(() => {
    if (siteTitleSetting?.value) {
      setSiteTitle(siteTitleSetting.value);
    }
    if (bannerIntervalSetting?.value) {
      setBannerInterval(bannerIntervalSetting.value);
    }
  }, [siteTitleSetting, bannerIntervalSetting]);

  const videoForm = useForm({
    resolver: zodResolver(videoFormSchema),
    defaultValues: {
      title: '',
      videoUrl: '',
      thumbnailUrl: '',
      categoryId: '',
      duration: '',
    },
  });

  const categoryForm = useForm({
    resolver: zodResolver(insertCategorySchema),
    defaultValues: {
      name: '',
      slug: '',
      parentId: null,
      order: 0,
    },
  });

  const bannerForm = useForm({
    resolver: zodResolver(insertBannerSchema),
    defaultValues: {
      imageUrl: '',
      linkUrl: '',
      isActive: true,
    },
  });

  const popupAdForm = useForm({
    resolver: zodResolver(insertPopupAdSchema.extend({
      intervalMinutes: z.number().min(1).max(60),
      displayDurationMinutes: z.number().min(1),
      priority: z.number().min(0).max(100),
    }).refine(data => data.displayDurationMinutes <= data.intervalMinutes, {
      message: '停留时间不能超过轮询间隔',
      path: ['displayDurationMinutes'],
    })),
    defaultValues: {
      imageUrl: '',
      linkUrl: '',
      intervalMinutes: 10,
      displayDurationMinutes: 5,
      priority: 0,
      isActive: true,
    },
  });

  const createVideoMutation = useMutation({
    mutationFn: async (data: z.infer<typeof videoFormSchema>) => {
      return await apiRequest('POST', '/api/admin/videos', data);
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/videos'] });
      queryClient.invalidateQueries({ queryKey: ['/api/videos'] });
      toast({ title: '视频添加成功' });
      setVideoDialogOpen(false);
      videoForm.reset();
      setEditingVideo(null);
    },
  });

  const updateVideoMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: z.infer<typeof videoFormSchema> }) => {
      return await apiRequest('PUT', `/api/admin/videos/${id}`, data);
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/videos'] });
      queryClient.invalidateQueries({ queryKey: ['/api/videos'] });
      toast({ title: '视频更新成功' });
      setVideoDialogOpen(false);
      videoForm.reset();
      setEditingVideo(null);
    },
  });

  const deleteVideoMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/admin/videos/${id}`, {});
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/videos'] });
      queryClient.invalidateQueries({ queryKey: ['/api/videos'] });
      toast({ title: '视频删除成功' });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (data: z.infer<typeof insertCategorySchema>) => {
      return await apiRequest('POST', '/api/admin/categories', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
      toast({ title: '分类添加成功' });
      setCategoryDialogOpen(false);
      categoryForm.reset();
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      return await apiRequest('PUT', `/api/admin/categories/${id}`, { name });
    },
    onSuccess: () => {
      // 刷新所有相关缓存
      queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
      queryClient.invalidateQueries({ queryKey: ['/api/categories/main'] });
      // 刷新所有子分类查询
      mainCategories.forEach(cat => {
        queryClient.invalidateQueries({ queryKey: ['/api/categories', cat.id, 'sub'] });
      });
      toast({ title: '分类更新成功' });
      setEditCategoryDialogOpen(false);
      setEditingCategory(null);
      setEditCategoryName('');
    },
    onError: (error: any) => {
      toast({ 
        title: '分类更新失败', 
        description: error.message || '请检查分类名称',
        variant: 'destructive' 
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async ({ id, deleteVideos }: { id: string; deleteVideos: boolean }) => {
      return await apiRequest('DELETE', `/api/admin/categories/${id}?deleteVideos=${deleteVideos}`, {});
    },
    onSuccess: () => {
      // 刷新所有相关缓存
      queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
      queryClient.invalidateQueries({ queryKey: ['/api/categories/main'] });
      // 刷新所有子分类查询
      mainCategories.forEach(cat => {
        queryClient.invalidateQueries({ queryKey: ['/api/categories', cat.id, 'sub'] });
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/videos'] });
      queryClient.invalidateQueries({ queryKey: ['/api/videos'] });
      toast({ title: '分类删除成功' });
      setDeleteCategoryDialogOpen(false);
      setDeletingCategory(null);
      setDeleteVideosChoice('keep');
    },
    onError: (error: any) => {
      toast({ 
        title: '分类删除失败', 
        description: error.message || '无法删除该分类',
        variant: 'destructive' 
      });
    },
  });

  const createBannerMutation = useMutation({
    mutationFn: async (data: z.infer<typeof insertBannerSchema>) => {
      if (editingBanner) {
        return await apiRequest('PATCH', `/api/admin/banners/${editingBanner.id}`, data);
      }
      return await apiRequest('POST', '/api/admin/banners', data);
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/banners'] });
      queryClient.invalidateQueries({ queryKey: ['/api/banners'] });
      toast({ title: editingBanner ? '横幅修改成功' : '横幅添加成功' });
      setBannerDialogOpen(false);
      setEditingBanner(null);
      bannerForm.reset();
    },
  });

  const deleteBannerMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/admin/banners/${id}`, {});
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/banners'] });
      queryClient.invalidateQueries({ queryKey: ['/api/banners'] });
      toast({ title: '横幅删除成功' });
    },
  });

  const createPopupAdMutation = useMutation({
    mutationFn: async (data: z.infer<typeof insertPopupAdSchema>) => {
      return await apiRequest('POST', '/api/admin/popup-ads', data);
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/popup-ads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/popup-ads'] });
      toast({ title: '弹窗广告添加成功' });
      setPopupAdDialogOpen(false);
      popupAdForm.reset();
      setEditingPopupAd(null);
    },
  });

  const updatePopupAdMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: z.infer<typeof insertPopupAdSchema> }) => {
      return await apiRequest('PUT', `/api/admin/popup-ads/${id}`, data);
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/popup-ads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/popup-ads'] });
      toast({ title: '弹窗广告更新成功' });
      setPopupAdDialogOpen(false);
      popupAdForm.reset();
      setEditingPopupAd(null);
    },
  });

  const deletePopupAdMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/admin/popup-ads/${id}`, {});
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/popup-ads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/popup-ads'] });
      toast({ title: '弹窗广告删除成功' });
    },
  });

  const togglePopupAdMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return await apiRequest('PATCH', `/api/admin/popup-ads/${id}/toggle`, { isActive });
    },
    onSuccess: () => {
      // 刷新管理端和用户端缓存
      queryClient.invalidateQueries({ queryKey: ['/api/admin/popup-ads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/popup-ads'] });
      toast({ title: '弹窗广告状态更新成功' });
    },
  });

  const updateSiteSettingMutation = useMutation({
    mutationFn: async (data: { key: string; value: string }) => {
      return await apiRequest('PUT', '/api/admin/settings', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
      toast({ title: '网站设置更新成功' });
    },
  });

  const handleSaveSiteTitle = () => {
    if (!siteTitle.trim()) {
      toast({ title: '网站标题不能为空', variant: 'destructive' });
      return;
    }
    updateSiteSettingMutation.mutate({ key: 'site_title', value: siteTitle });
  };

  const handleSaveBannerInterval = () => {
    const interval = parseInt(bannerInterval);
    if (isNaN(interval) || interval < 1 || interval > 60) {
      toast({ title: '轮播间隔必须在1-60秒之间', variant: 'destructive' });
      return;
    }
    updateSiteSettingMutation.mutate({ key: 'banner_interval', value: bannerInterval });
  };

  const handleEditBanner = (banner: Banner) => {
    setEditingBanner(banner);
    bannerForm.reset({
      imageUrl: banner.imageUrl,
      linkUrl: banner.linkUrl || '',
    });
    setBannerDialogOpen(true);
  };

  const handleEditVideo = (video: Video) => {
    setEditingVideo(video);
    
    // 获取视频的二级分类和一级分类
    const subCategory = categories.find(c => c.id === video.categoryId);
    const mainCategoryId = subCategory?.parentId || '';
    
    // 设置一级分类
    setSelectedMainCategoryId(mainCategoryId);
    setShowNewSubcategoryInput(false);
    setNewSubcategoryName('');
    
    // 设置表单值
    videoForm.reset({
      title: video.title,
      videoUrl: video.videoUrl,
      thumbnailUrl: video.thumbnailUrl || '',
      categoryId: video.categoryId,
      duration: video.duration || '',
    });
    
    setVideoDialogOpen(true);
  };

  const handleVideoSubmit = async (data: z.infer<typeof videoFormSchema>) => {
    // 如果选择了"创建新分类"选项
    if (data.categoryId === '__create_new__' && showNewSubcategoryInput && newSubcategoryName && selectedMainCategoryId) {
      // 先创建新的二级分类
      try {
        const newCategory = await apiRequest<Category>('POST', '/api/admin/categories', {
          name: newSubcategoryName,
          slug: newSubcategoryName.toLowerCase().replace(/\s+/g, '-'),
          parentId: selectedMainCategoryId,
          order: 0,
        });
        
        // 使用新创建的分类ID
        const videoData = { ...data, categoryId: newCategory.id };
        
        if (editingVideo) {
          updateVideoMutation.mutate({ id: editingVideo.id, data: videoData });
        } else {
          createVideoMutation.mutate(videoData);
        }
        
        // 清理状态
        setNewSubcategoryName('');
        setShowNewSubcategoryInput(false);
        queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
      } catch (error) {
        toast({ title: '创建分类失败', variant: 'destructive' });
        return;
      }
    } else {
      if (editingVideo) {
        updateVideoMutation.mutate({ id: editingVideo.id, data });
      } else {
        createVideoMutation.mutate(data);
      }
    }
  };

  const handleEditPopupAd = (popupAd: PopupAd) => {
    setEditingPopupAd(popupAd);
    popupAdForm.reset({
      imageUrl: popupAd.imageUrl,
      linkUrl: popupAd.linkUrl,
      intervalMinutes: popupAd.intervalMinutes,
      displayDurationMinutes: popupAd.displayDurationMinutes,
      priority: popupAd.priority,
      isActive: popupAd.isActive,
    });
    setPopupAdDialogOpen(true);
  };

  const handlePopupAdSubmit = (data: z.infer<typeof insertPopupAdSchema>) => {
    if (editingPopupAd) {
      updatePopupAdMutation.mutate({ id: editingPopupAd.id, data });
    } else {
      createPopupAdMutation.mutate(data);
    }
  };

  const handleEditCategory = (category: Category) => {
    setEditingCategory(category);
    setEditCategoryName(category.name);
    setEditCategoryDialogOpen(true);
  };

  const handleUpdateCategory = () => {
    if (!editingCategory || !editCategoryName.trim()) {
      toast({ title: '分类名称不能为空', variant: 'destructive' });
      return;
    }
    updateCategoryMutation.mutate({ id: editingCategory.id, name: editCategoryName });
  };

  const handleDeleteCategoryClick = (category: Category) => {
    setDeletingCategory(category);
    setDeleteVideosChoice('keep');
    setDeleteCategoryDialogOpen(true);
  };

  const handleConfirmDeleteCategory = () => {
    if (!deletingCategory) return;
    const deleteVideos = deleteVideosChoice === 'delete';
    deleteCategoryMutation.mutate({ id: deletingCategory.id, deleteVideos });
  };

  // 初始化选中第一个一级分类
  useEffect(() => {
    if (mainCategories.length > 0 && !currentVideoMainCategory) {
      setCurrentVideoMainCategory(mainCategories[0].id);
    }
  }, [mainCategories, currentVideoMainCategory]);

  // 获取当前选中一级分类下的二级分类（用于添加视频对话框）
  const subcategories = categories.filter(c => c.parentId === selectedMainCategoryId);
  
  // 获取当前视频管理页面选中一级分类下的二级分类
  const currentSubcategories = categories.filter(c => c.parentId === currentVideoMainCategory);
  
  // 切换二级分类的展开/折叠状态
  const toggleSubcategory = (subcategoryId: string) => {
    const newExpanded = new Set(expandedSubcategories);
    if (newExpanded.has(subcategoryId)) {
      newExpanded.delete(subcategoryId);
    } else {
      newExpanded.add(subcategoryId);
    }
    setExpandedSubcategories(newExpanded);
  };
  
  // 打开添加视频对话框（从二级分类触发）
  const handleAddVideoToSubcategory = (subcategoryId: string) => {
    setSelectedSubcategoryForVideo(subcategoryId);
    const subcategory = categories.find(c => c.id === subcategoryId);
    if (subcategory && subcategory.parentId) {
      setSelectedMainCategoryId(subcategory.parentId);
      videoForm.setValue('categoryId', subcategoryId);
    }
    setEditingVideo(null);
    setShowNewSubcategoryInput(false);
    setNewSubcategoryName('');
    videoForm.reset({
      title: '',
      videoUrl: '',
      thumbnailUrl: '',
      categoryId: subcategoryId,
      duration: '',
    });
    setVideoDialogOpen(true);
  };

  const todayVisits = analyticsSummary?.todayVisits || 0;
  const weekVisits = analyticsSummary?.weekVisits || 0;
  const monthVisits = analyticsSummary?.monthVisits || 0;
  const totalVisits = analyticsSummary?.totalVisits || 0;
  const uniqueIPs = analyticsSummary?.uniqueIPs || 0;
  const totalBannerClicks = banners.reduce((sum, b) => sum + b.clicks, 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center px-4 gap-3 justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation('/')}
              data-testid="button-back"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-semibold">管理后台</h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              data-testid="button-admin-logout"
            >
              退出登录
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl p-4">
        {/* Statistics Cards - Day/Week/Month */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>今日访问量</CardDescription>
              <CardTitle className="text-3xl" data-testid="text-today-visits">{todayVisits}</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">北京时间今天0点至现在</p>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>近7日访问量</CardDescription>
              <CardTitle className="text-3xl" data-testid="text-week-visits">{weekVisits}</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">最近7天累计（含今天）</p>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>本月访问量</CardDescription>
              <CardTitle className="text-3xl" data-testid="text-month-visits">{monthVisits}</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">本月1号至今天累计</p>
            </CardHeader>
          </Card>
        </div>

        {/* Additional Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>总访问量</CardDescription>
              <CardTitle className="text-2xl" data-testid="text-total-visits">{totalVisits}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>独立IP</CardDescription>
              <CardTitle className="text-2xl" data-testid="text-unique-ips">{uniqueIPs}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>广告点击量</CardDescription>
              <CardTitle className="text-2xl" data-testid="text-banner-clicks">{totalBannerClicks}</CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="videos" className="w-full">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="videos" data-testid="tab-videos">
              <VideoIcon className="h-4 w-4 mr-2" />
              视频管理
            </TabsTrigger>
            <TabsTrigger value="categories" data-testid="tab-categories">
              <FolderOpen className="h-4 w-4 mr-2" />
              分类管理
            </TabsTrigger>
            <TabsTrigger value="popupads" data-testid="tab-popupads">
              <Bell className="h-4 w-4 mr-2" />
              弹窗管理
            </TabsTrigger>
            <TabsTrigger value="banners" data-testid="tab-banners">
              <ImageIcon className="h-4 w-4 mr-2" />
              横幅管理
            </TabsTrigger>
            <TabsTrigger value="analytics" data-testid="tab-analytics">
              <BarChart3 className="h-4 w-4 mr-2" />
              流量统计
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              网站设置
            </TabsTrigger>
          </TabsList>

          {/* Videos Tab */}
          <TabsContent value="videos" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">视频列表</h2>
              <Dialog open={videoDialogOpen} onOpenChange={(open) => {
                setVideoDialogOpen(open);
                if (!open) {
                  // 关闭时重置所有状态
                  setEditingVideo(null);
                  setSelectedMainCategoryId('');
                  setNewSubcategoryName('');
                  setShowNewSubcategoryInput(false);
                  videoForm.reset();
                }
              }}>
                <DialogTrigger asChild>
                  <Button 
                    data-testid="button-add-video"
                    onClick={() => {
                      // 打开添加视频对话框时重置状态
                      setEditingVideo(null);
                      setSelectedMainCategoryId('');
                      setNewSubcategoryName('');
                      setShowNewSubcategoryInput(false);
                      videoForm.reset();
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    添加视频
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingVideo ? '编辑视频' : '添加新视频'}</DialogTitle>
                    <DialogDescription>
                      填写视频信息，支持YouTube、Vimeo、Bilibili等平台URL
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...videoForm}>
                    <form onSubmit={videoForm.handleSubmit(handleVideoSubmit)} className="space-y-4">
                      <FormField
                        control={videoForm.control}
                        name="title"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>标题</FormLabel>
                            <FormControl>
                              <Input placeholder="视频标题" data-testid="input-video-title" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={videoForm.control}
                        name="videoUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>视频URL</FormLabel>
                            <FormControl>
                              <Input placeholder="https://..." data-testid="input-video-url" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={videoForm.control}
                        name="thumbnailUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>缩略图URL（可选）</FormLabel>
                            <FormControl>
                              <Input placeholder="https://..." data-testid="input-thumbnail-url" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {/* 第一步：选择一级分类 */}
                      <div className="space-y-2">
                        <label className="text-sm font-medium">第一步：选择一级分类</label>
                        <Select 
                          onValueChange={(value) => {
                            setSelectedMainCategoryId(value);
                            setShowNewSubcategoryInput(false);
                            videoForm.setValue('categoryId', '');
                          }} 
                          value={selectedMainCategoryId}
                        >
                          <SelectTrigger data-testid="select-main-category">
                            <SelectValue placeholder="请选择一级分类（日韩/欧美/国产）" />
                          </SelectTrigger>
                          <SelectContent>
                            {mainCategories.map((cat) => (
                              <SelectItem key={cat.id} value={cat.id}>
                                {cat.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* 第二步：选择或创建二级分类 */}
                      {selectedMainCategoryId && (
                        <FormField
                          control={videoForm.control}
                          name="categoryId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>第二步：选择二级分类</FormLabel>
                              <Select 
                                onValueChange={(value) => {
                                  field.onChange(value);
                                  setShowNewSubcategoryInput(value === '__create_new__');
                                }} 
                                value={field.value}
                              >
                                <FormControl>
                                  <SelectTrigger data-testid="select-subcategory">
                                    <SelectValue placeholder="选择二级分类" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {subcategories.map((cat) => (
                                    <SelectItem key={cat.id} value={cat.id}>
                                      {cat.name}
                                    </SelectItem>
                                  ))}
                                  <SelectItem value="__create_new__">
                                    ➕ 创建新的二级分类...
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}

                      {/* 创建新二级分类的输入框 */}
                      {showNewSubcategoryInput && (
                        <div className="space-y-2">
                          <label className="text-sm font-medium">新二级分类名称</label>
                          <Input
                            placeholder="例如：韩国、日本、泰国"
                            value={newSubcategoryName}
                            onChange={(e) => setNewSubcategoryName(e.target.value)}
                            data-testid="input-new-subcategory"
                          />
                          <p className="text-xs text-muted-foreground">
                            将自动创建到「{mainCategories.find(c => c.id === selectedMainCategoryId)?.name}」分类下
                          </p>
                        </div>
                      )}
                      <FormField
                        control={videoForm.control}
                        name="duration"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>时长（可选）</FormLabel>
                            <FormControl>
                              <Input placeholder="例如: 12:34" data-testid="input-duration" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={createVideoMutation.isPending || updateVideoMutation.isPending}
                        data-testid="button-submit-video"
                      >
                        {editingVideo ? '更新' : '添加'}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            {/* 左右布局：左侧一级分类列表，右侧二级分类和视频 */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* 左侧：一级分类列表 */}
              <Card className="md:col-span-1">
                <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                  <CardTitle className="text-base">一级分类</CardTitle>
                  <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" data-testid="button-add-main-category">
                        <Plus className="h-3 w-3" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>添加一级分类</DialogTitle>
                      </DialogHeader>
                      <Form {...categoryForm}>
                        <form onSubmit={categoryForm.handleSubmit((data) => {
                          // 添加一级分类时 parentId 为 null
                          createCategoryMutation.mutate({ ...data, parentId: null });
                        })} className="space-y-4">
                          <FormField
                            control={categoryForm.control}
                            name="name"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>分类名称</FormLabel>
                                <FormControl>
                                  <Input placeholder="例如：欧美、日韩、国产" data-testid="input-category-name" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <Button
                            type="submit"
                            className="w-full"
                            disabled={createCategoryMutation.isPending}
                            data-testid="button-submit-category"
                          >
                            添加
                          </Button>
                        </form>
                      </Form>
                    </DialogContent>
                  </Dialog>
                </CardHeader>
                <CardContent className="space-y-1">
                  {mainCategories.map((mainCat) => (
                    <div key={mainCat.id} className="flex items-center gap-1">
                      <Button
                        variant={currentVideoMainCategory === mainCat.id ? "default" : "ghost"}
                        className="flex-1 justify-start"
                        onClick={() => {
                          setCurrentVideoMainCategory(mainCat.id);
                          setExpandedSubcategories(new Set()); // 切换一级分类时清空展开状态
                        }}
                        data-testid={`button-main-category-${mainCat.id}`}
                      >
                        <FolderOpen className="h-4 w-4 mr-2" />
                        {mainCat.name}
                        <span className="ml-auto text-xs text-muted-foreground">
                          {videos.filter(v => {
                            const subCat = categories.find(c => c.id === v.categoryId);
                            return subCat?.parentId === mainCat.id;
                          }).length}
                        </span>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            data-testid={`button-main-category-menu-${mainCat.id}`}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => handleEditCategory(mainCat)}
                            data-testid={`button-edit-main-category-${mainCat.id}`}
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            重命名
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDeleteCategoryClick(mainCat)}
                            className="text-destructive"
                            data-testid={`button-delete-main-category-${mainCat.id}`}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            删除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* 右侧：二级分类和视频列表 */}
              <div className="md:col-span-3 space-y-3">
                {/* 添加二级分类按钮 */}
                <div className="flex justify-end">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" data-testid="button-add-subcategory">
                        <Plus className="h-4 w-4 mr-1" />
                        添加二级分类
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>添加二级分类到「{mainCategories.find(c => c.id === currentVideoMainCategory)?.name}」</DialogTitle>
                      </DialogHeader>
                      <Form {...categoryForm}>
                        <form onSubmit={categoryForm.handleSubmit((data) => {
                          // 添加二级分类时设置 parentId 为当前选中的一级分类
                          createCategoryMutation.mutate({ ...data, parentId: currentVideoMainCategory });
                        })} className="space-y-4">
                          <FormField
                            control={categoryForm.control}
                            name="name"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>分类名称</FormLabel>
                                <FormControl>
                                  <Input placeholder="例如：劲爆、温柔、韩国" data-testid="input-subcategory-name" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <Button
                            type="submit"
                            className="w-full"
                            disabled={createCategoryMutation.isPending}
                            data-testid="button-submit-subcategory"
                          >
                            添加
                          </Button>
                        </form>
                      </Form>
                    </DialogContent>
                  </Dialog>
                </div>

                {currentSubcategories.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-muted-foreground">
                      该一级分类下暂无二级分类，点击上方按钮添加
                    </CardContent>
                  </Card>
                ) : (
                  currentSubcategories.map((subcategory) => {
                    const subcategoryVideos = videos.filter(v => v.categoryId === subcategory.id);
                    const isExpanded = expandedSubcategories.has(subcategory.id);
                    
                    return (
                      <Card key={subcategory.id}>
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between gap-2">
                            <Button
                              variant="ghost"
                              className="flex-1 justify-start hover-elevate active-elevate-2 px-2"
                              onClick={() => toggleSubcategory(subcategory.id)}
                              data-testid={`button-toggle-subcategory-${subcategory.id}`}
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 mr-2" />
                              ) : (
                                <ChevronRight className="h-4 w-4 mr-2" />
                              )}
                              <span className="font-semibold">{subcategory.name}</span>
                              <span className="ml-2 text-sm text-muted-foreground">
                                ({subcategoryVideos.length} 个视频)
                              </span>
                            </Button>
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                onClick={() => handleAddVideoToSubcategory(subcategory.id)}
                                data-testid={`button-add-video-to-${subcategory.id}`}
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                添加视频
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    data-testid={`button-subcategory-menu-${subcategory.id}`}
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={() => handleEditCategory(subcategory)}
                                    data-testid={`button-edit-subcategory-${subcategory.id}`}
                                  >
                                    <Edit className="h-4 w-4 mr-2" />
                                    重命名
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteCategoryClick(subcategory)}
                                    className="text-destructive"
                                    data-testid={`button-delete-subcategory-${subcategory.id}`}
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    删除
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        </CardHeader>
                        
                        {isExpanded && (
                          <CardContent className="pt-0">
                            {subcategoryVideos.length === 0 ? (
                              <div className="text-center py-4 text-muted-foreground text-sm">
                                该分类下暂无视频
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {subcategoryVideos.map((video) => (
                                  <div
                                    key={video.id}
                                    className="flex items-center justify-between p-3 rounded-md border hover-elevate active-elevate-2"
                                    data-testid={`video-item-${video.id}`}
                                  >
                                    <div className="flex-1 min-w-0">
                                      <h4 className="font-medium truncate" title={video.title}>
                                        {video.title}
                                      </h4>
                                      <p className="text-sm text-muted-foreground">
                                        观看: {video.views} 次
                                      </p>
                                    </div>
                                    <div className="flex gap-2 ml-4">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleEditVideo(video)}
                                        data-testid={`button-edit-${video.id}`}
                                      >
                                        <Edit className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => deleteVideoMutation.mutate(video.id)}
                                        data-testid={`button-delete-${video.id}`}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        )}
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          </TabsContent>

          {/* Categories Tab */}
          <TabsContent value="categories" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">分类列表（二级）</h2>
              <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-category">
                    <Plus className="h-4 w-4 mr-2" />
                    添加分类
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>添加新分类</DialogTitle>
                  </DialogHeader>
                  <Form {...categoryForm}>
                    <form onSubmit={categoryForm.handleSubmit((data) => createCategoryMutation.mutate(data))} className="space-y-4">
                      <FormField
                        control={categoryForm.control}
                        name="parentId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>父分类（可选）</FormLabel>
                            <FormControl>
                              <select
                                className="w-full h-9 px-3 rounded-md border border-input bg-background"
                                data-testid="select-parent-category"
                                value={field.value || ''}
                                onChange={(e) => field.onChange(e.target.value || null)}
                              >
                                <option value="">无（主分类）</option>
                                {mainCategories.map((cat) => (
                                  <option key={cat.id} value={cat.id}>
                                    {cat.name}
                                  </option>
                                ))}
                              </select>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={categoryForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>名称</FormLabel>
                            <FormControl>
                              <Input placeholder="例如: 欧美" data-testid="input-category-name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={categoryForm.control}
                        name="slug"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>标识（英文）</FormLabel>
                            <FormControl>
                              <Input placeholder="例如: western" data-testid="input-category-slug" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={categoryForm.control}
                        name="order"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>排序</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="0"
                                data-testid="input-category-order"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={createCategoryMutation.isPending}
                        data-testid="button-submit-category"
                      >
                        添加
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            {/* Main Categories and Their Subcategories */}
            <div className="space-y-6">
              {mainCategories.map((mainCat) => {
                const subCats = categories.filter(c => c.parentId === mainCat.id);
                return (
                  <Card key={mainCat.id}>
                    <div className="p-4 border-b bg-muted/50">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold text-lg">{mainCat.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            标识: {mainCat.slug} | 排序: {mainCat.order}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEditCategory(mainCat)}
                            data-testid={`button-edit-category-${mainCat.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteCategoryClick(mainCat)}
                            data-testid={`button-delete-category-${mainCat.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="p-4">
                      <h4 className="text-sm font-medium mb-3 text-muted-foreground">
                        子分类 ({subCats.length})
                      </h4>
                      {subCats.length === 0 ? (
                        <p className="text-sm text-muted-foreground">暂无子分类</p>
                      ) : (
                        <div className="space-y-2">
                          {subCats.map((subCat) => (
                            <div
                              key={subCat.id}
                              className="flex items-center justify-between p-3 rounded-md border bg-background"
                            >
                              <div>
                                <p className="font-medium">{subCat.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  标识: {subCat.slug} | 排序: {subCat.order}
                                </p>
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEditCategory(subCat)}
                                  data-testid={`button-edit-category-${subCat.id}`}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteCategoryClick(subCat)}
                                  data-testid={`button-delete-category-${subCat.id}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* Banners Tab */}
          <TabsContent value="banners" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">横幅列表</h2>
              <Dialog open={bannerDialogOpen} onOpenChange={(open) => {
                setBannerDialogOpen(open);
                if (!open) {
                  setEditingBanner(null);
                  bannerForm.reset();
                }
              }}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-banner">
                    <Plus className="h-4 w-4 mr-2" />
                    添加横幅
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingBanner ? '编辑横幅' : '添加新横幅'}</DialogTitle>
                  </DialogHeader>
                  <Form {...bannerForm}>
                    <form onSubmit={bannerForm.handleSubmit((data) => createBannerMutation.mutate(data))} className="space-y-4">
                      <FormField
                        control={bannerForm.control}
                        name="imageUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>图片URL</FormLabel>
                            <FormControl>
                              <Input placeholder="https://..." data-testid="input-banner-image" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={bannerForm.control}
                        name="linkUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>跳转链接（可选）</FormLabel>
                            <FormControl>
                              <Input placeholder="https://..." data-testid="input-banner-link" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={createBannerMutation.isPending}
                        data-testid="button-submit-banner"
                      >
                        {editingBanner ? '保存' : '添加'}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {banners.map((banner) => (
                <Card key={banner.id} className="overflow-hidden">
                  <img
                    src={banner.imageUrl}
                    alt="Banner"
                    className="w-full aspect-[16/5] object-cover"
                  />
                  <CardContent className="p-4">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-muted-foreground">点击量: {banner.clicks}</p>
                        <p className="text-sm text-muted-foreground">
                          状态: {banner.isActive ? '激活' : '未激活'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEditBanner(banner)}
                          data-testid={`button-edit-banner-${banner.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteBannerMutation.mutate(banner.id)}
                          data-testid={`button-delete-banner-${banner.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Popup Ads Tab */}
          <TabsContent value="popupads" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">弹窗广告列表</h2>
              <Dialog open={popupAdDialogOpen} onOpenChange={(open) => {
                setPopupAdDialogOpen(open);
                if (!open) {
                  setEditingPopupAd(null);
                  popupAdForm.reset();
                }
              }}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-popupad">
                    <Plus className="h-4 w-4 mr-2" />
                    添加弹窗广告
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingPopupAd ? '编辑弹窗广告' : '添加新弹窗广告'}</DialogTitle>
                    <DialogDescription>
                      设置弹窗间隔时间，所有在线用户将定时收到弹窗（最多3个广告轮播）
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...popupAdForm}>
                    <form onSubmit={popupAdForm.handleSubmit(handlePopupAdSubmit)} className="space-y-4">
                      <FormField
                        control={popupAdForm.control}
                        name="imageUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>广告图片URL</FormLabel>
                            <FormControl>
                              <Input placeholder="https://..." data-testid="input-popupad-image" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={popupAdForm.control}
                        name="linkUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>跳转链接</FormLabel>
                            <FormControl>
                              <Input placeholder="https://..." data-testid="input-popupad-link" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={popupAdForm.control}
                        name="intervalMinutes"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>轮询间隔（分钟）</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                min="1" 
                                max="60" 
                                placeholder="10" 
                                data-testid="input-popupad-interval" 
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 10)}
                              />
                            </FormControl>
                            <FormDescription>
                              全局定时发送，比如10分钟=一小时6次
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={popupAdForm.control}
                        name="displayDurationMinutes"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>停留时间（分钟）</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                min="1" 
                                placeholder="5" 
                                data-testid="input-popupad-duration" 
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 5)}
                              />
                            </FormControl>
                            <FormDescription>
                              弹窗自动消失时间，不能超过轮询间隔
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={popupAdForm.control}
                        name="priority"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>优先级（0-100）</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                min="0"
                                max="100"
                                placeholder="0" 
                                data-testid="input-popupad-priority" 
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              />
                            </FormControl>
                            <FormDescription>
                              数字越小优先级越高，影响多个广告的轮播顺序
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={createPopupAdMutation.isPending || updatePopupAdMutation.isPending}
                        data-testid="button-submit-popupad"
                      >
                        {editingPopupAd ? '更新' : '添加'}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {popupAds.map((popupAd) => (
                <Card key={popupAd.id} className="overflow-hidden">
                  <img
                    src={popupAd.imageUrl}
                    alt="Popup Ad"
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">点击量: {popupAd.clicks}</p>
                          <p className="text-sm text-muted-foreground">
                            状态: {popupAd.isActive ? '激活' : '未激活'}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            轮询: 每 {popupAd.intervalMinutes} 分钟
                          </p>
                          <p className="text-sm text-muted-foreground">
                            停留: {popupAd.displayDurationMinutes} 分钟
                          </p>
                          <p className="text-sm text-muted-foreground">
                            优先级: {popupAd.priority}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditPopupAd(popupAd)}
                            data-testid={`button-edit-popupad-${popupAd.id}`}
                          >
                            编辑
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deletePopupAdMutation.mutate(popupAd.id)}
                            data-testid={`button-delete-popupad-${popupAd.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => togglePopupAdMutation.mutate({ 
                          id: popupAd.id, 
                          isActive: !popupAd.isActive 
                        })}
                        data-testid={`button-toggle-popupad-${popupAd.id}`}
                      >
                        {popupAd.isActive ? '停用' : '启用'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>网站设置</CardTitle>
                <CardDescription>管理网站基本设置</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    网站标题
                    <span className="text-muted-foreground ml-2 text-xs">
                      （建议7个字以内，自动适配移动端）
                    </span>
                  </label>
                  <Input
                    value={siteTitle}
                    onChange={(e) => setSiteTitle(e.target.value)}
                    placeholder="例如：战神捶我捶我捶死我"
                    maxLength={20}
                    data-testid="input-site-title"
                  />
                  <p className="text-xs text-muted-foreground">
                    当前字数：{siteTitle.length}/20
                  </p>
                </div>
                <Button 
                  onClick={handleSaveSiteTitle}
                  disabled={updateSiteSettingMutation.isPending}
                  data-testid="button-save-site-title"
                >
                  {updateSiteSettingMutation.isPending ? '保存中...' : '保存标题'}
                </Button>

                <div className="border-t pt-6 space-y-2">
                  <label className="text-sm font-medium">
                    横幅轮播间隔（秒）
                    <span className="text-muted-foreground ml-2 text-xs">
                      （多个横幅会自动轮播，1-60秒）
                    </span>
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="60"
                    value={bannerInterval}
                    onChange={(e) => setBannerInterval(e.target.value)}
                    placeholder="例如：10"
                    data-testid="input-banner-interval"
                  />
                  <p className="text-xs text-muted-foreground">
                    设置多个横幅在同一位置轮流显示的间隔时间
                  </p>
                </div>
                <Button 
                  onClick={handleSaveBannerInterval}
                  disabled={updateSiteSettingMutation.isPending}
                  data-testid="button-save-banner-interval"
                >
                  {updateSiteSettingMutation.isPending ? '保存中...' : '保存轮播间隔'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics">
            <Card>
              <CardHeader>
                <CardTitle>最近访问记录</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>IP地址</TableHead>
                      <TableHead>访问页面</TableHead>
                      <TableHead>访问时间</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(analyticsSummary?.recentRecords || []).slice(0, 50).map((record: Analytics) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-mono">{record.ipAddress}</TableCell>
                        <TableCell>{record.page || '/'}</TableCell>
                        <TableCell>
                          {new Date(record.visitedAt).toLocaleString('zh-CN')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* 编辑分类对话框 */}
      <Dialog open={editCategoryDialogOpen} onOpenChange={setEditCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑分类</DialogTitle>
            <DialogDescription>
              修改分类名称（{editingCategory?.parentId ? '二级分类' : '一级分类'}）
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">分类名称</label>
              <Input
                value={editCategoryName}
                onChange={(e) => setEditCategoryName(e.target.value)}
                placeholder="输入新的分类名称"
                data-testid="input-edit-category-name"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setEditCategoryDialogOpen(false);
                  setEditingCategory(null);
                  setEditCategoryName('');
                }}
                data-testid="button-cancel-edit-category"
              >
                取消
              </Button>
              <Button
                className="flex-1"
                onClick={handleUpdateCategory}
                disabled={updateCategoryMutation.isPending}
                data-testid="button-confirm-edit-category"
              >
                {updateCategoryMutation.isPending ? '保存中...' : '保存'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 删除分类确认对话框 */}
      <Dialog open={deleteCategoryDialogOpen} onOpenChange={setDeleteCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除分类确认</DialogTitle>
            <DialogDescription>
              您正在删除「{deletingCategory?.name}」分类
              {deletingCategory && !deletingCategory.parentId && (
                <span className="block mt-1 text-destructive font-medium">
                  注意：这是一级分类，将影响其下所有子分类的视频
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-3">
              <p className="text-sm font-medium">请选择如何处理该分类下的视频：</p>
              <div className="space-y-2">
                <label className="flex items-start gap-3 p-3 rounded-md border cursor-pointer hover-elevate">
                  <input
                    type="radio"
                    name="delete-videos"
                    value="keep"
                    checked={deleteVideosChoice === 'keep'}
                    onChange={() => setDeleteVideosChoice('keep')}
                    className="mt-1"
                    data-testid="radio-keep-videos"
                  />
                  <div>
                    <p className="font-medium text-sm">保留视频并重新分配</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {deletingCategory?.parentId
                        ? '视频将平均分配到同一一级分类下的其他二级分类'
                        : '视频将平均分配到其他一级分类的各个二级分类'}
                    </p>
                  </div>
                </label>
                <label className="flex items-start gap-3 p-3 rounded-md border cursor-pointer hover-elevate">
                  <input
                    type="radio"
                    name="delete-videos"
                    value="delete"
                    checked={deleteVideosChoice === 'delete'}
                    onChange={() => setDeleteVideosChoice('delete')}
                    className="mt-1"
                    data-testid="radio-delete-videos"
                  />
                  <div>
                    <p className="font-medium text-sm text-destructive">删除所有视频</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      该分类下的所有视频将被永久删除，无法恢复
                    </p>
                  </div>
                </label>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setDeleteCategoryDialogOpen(false);
                  setDeletingCategory(null);
                  setDeleteVideosChoice('keep');
                }}
                data-testid="button-cancel-delete-category"
              >
                取消
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleConfirmDeleteCategory}
                disabled={deleteCategoryMutation.isPending}
                data-testid="button-confirm-delete-category"
              >
                {deleteCategoryMutation.isPending ? '删除中...' : '确认删除'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
