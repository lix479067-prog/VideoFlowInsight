import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface VideoPlayerProps {
  src: string;
  thumbnail?: string;
  title?: string;
  className?: string;
  autoPlay?: boolean;
}

export function VideoPlayer({ src, thumbnail, title, className = '', autoPlay = false }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // 如果没有缩略图，直接准备播放（用户可以点击原生播放按钮）
  const [hasStartedPlaying, setHasStartedPlaying] = useState(autoPlay || !thumbnail);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !hasStartedPlaying) return;

    setIsLoading(true);

    // 检查是否为 m3u8 格式
    if (src.includes('.m3u8')) {
      // 检查浏览器是否原生支持 HLS
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Safari 原生支持 HLS
        video.src = src;
      } else if (Hls.isSupported()) {
        // 其他浏览器使用 hls.js
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
        });

        hls.loadSource(src);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setIsLoading(false);
          video.play().catch(err => {
            console.log('播放失败:', err);
          });
        });

        hls.on(Hls.Events.ERROR, (event, data) => {
          console.error('HLS 错误:', data);
          setIsLoading(false);
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                console.log('网络错误，尝试恢复...');
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                console.log('媒体错误，尝试恢复...');
                hls.recoverMediaError();
                break;
              default:
                hls.destroy();
                break;
            }
          }
        });

        return () => {
          hls.destroy();
        };
      } else {
        console.error('此浏览器不支持 HLS 播放');
        setIsLoading(false);
      }
    } else {
      // 其他格式直接使用原生播放
      video.src = src;
      setIsLoading(false);
    }
  }, [src, hasStartedPlaying]);

  const handlePlayClick = () => {
    setHasStartedPlaying(true);
  };

  // 播放前显示缩略图 + 播放按钮
  if (!hasStartedPlaying && thumbnail) {
    return (
      <div className={`relative ${className}`} data-testid="video-player-thumbnail">
        {/* 缩略图 */}
        <img 
          src={thumbnail} 
          alt={title || '视频封面'}
          className="absolute inset-0 w-full h-full object-cover"
        />
        
        {/* 播放按钮覆盖层 */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
          <Button
            size="icon"
            variant="default"
            onClick={handlePlayClick}
            className="h-16 w-16 rounded-full"
            data-testid="button-play-video"
          >
            <Play className="h-8 w-8 ml-1" fill="currentColor" />
          </Button>
        </div>
      </div>
    );
  }

  // 加载中状态
  if (isLoading) {
    return (
      <div className={`${className} flex items-center justify-center bg-black`}>
        <p className="text-white">加载中...</p>
      </div>
    );
  }

  // 播放器
  return (
    <video
      ref={videoRef}
      className={className}
      controls
      autoPlay={hasStartedPlaying}
      data-testid="video-player-hls"
    >
      您的浏览器不支持视频播放
    </video>
  );
}
