import { useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useRoute, useLocation } from 'wouter';
import { ArrowLeft, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { VideoPlayer } from '@/components/video-player';
import { getVideoEmbedUrl, isDirectVideoFile, formatViews } from '@/lib/utils';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useAuth } from '@/lib/auth';
import type { Video } from '@shared/schema';

export default function VideoPage() {
  const [, params] = useRoute('/video/:id');
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const videoId = params?.id;

  // 未登录用户重定向到首页（首页会弹出登录对话框）
  useEffect(() => {
    if (!user) {
      setLocation('/');
    }
  }, [user, setLocation]);
  
  // 检查是否为嵌入模式（只显示播放器）
  const searchParams = new URLSearchParams(window.location.search);
  const isEmbedMode = searchParams.get('embed') === 'true';

  const { data: video, isLoading } = useQuery<Video>({
    queryKey: [`/api/video/${videoId}`],
    enabled: !!videoId,
  });

  const incrementViewMutation = useMutation({
    mutationFn: async () => {
      if (!videoId) return;
      return await apiRequest('POST', `/api/video/${videoId}/view`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/video/${videoId}`] });
    },
  });

  useEffect(() => {
    if (video) {
      incrementViewMutation.mutate();
    }
  }, [video?.id]);

  if (isLoading || !video) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  const embedUrl = getVideoEmbedUrl(video.videoUrl);
  const isDirect = isDirectVideoFile(video.videoUrl);

  // 嵌入模式：只显示视频播放器
  if (isEmbedMode) {
    return (
      <div className="w-full h-screen bg-black">
        {isDirect ? (
          <VideoPlayer
            src={embedUrl}
            className="w-full h-full"
            autoPlay={true}
          />
        ) : (
          <iframe
            src={embedUrl}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            data-testid="video-player-embed"
          />
        )}
      </div>
    );
  }

  // 正常模式：显示完整界面
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center px-4 gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation('/')}
            data-testid="button-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold truncate">{video.title}</h1>
        </div>
      </header>

      <div className="mx-auto max-w-5xl p-4">
        {/* Video Player */}
        <Card className="overflow-hidden mb-4">
          <div className="relative w-full aspect-video bg-black">
            {isDirect ? (
              <VideoPlayer
                src={embedUrl}
                className="absolute inset-0 w-full h-full"
                autoPlay={true}
              />
            ) : (
              <iframe
                src={embedUrl}
                className="absolute inset-0 w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                data-testid="video-player"
              />
            )}
          </div>
        </Card>

        {/* Video Info */}
        <Card className="p-4">
          <h2 className="text-xl font-semibold mb-3">{video.title}</h2>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" />
              {formatViews(video.views)} 次观看
            </span>
            {video.duration && (
              <span>时长: {video.duration}</span>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
