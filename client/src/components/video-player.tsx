import { useEffect, useRef } from 'react';
import Hls from 'hls.js';

interface VideoPlayerProps {
  src: string;
  className?: string;
  autoPlay?: boolean;
}

export function VideoPlayer({ src, className = '', autoPlay = false }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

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
          if (autoPlay) {
            video.play().catch(err => {
              console.log('自动播放失败:', err);
            });
          }
        });

        hls.on(Hls.Events.ERROR, (event, data) => {
          console.error('HLS 错误:', data);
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
      }
    } else {
      // 其他格式直接使用原生播放
      video.src = src;
    }
  }, [src, autoPlay]);

  return (
    <video
      ref={videoRef}
      className={className}
      controls
      autoPlay={autoPlay}
      data-testid="video-player-hls"
    >
      您的浏览器不支持视频播放
    </video>
  );
}
