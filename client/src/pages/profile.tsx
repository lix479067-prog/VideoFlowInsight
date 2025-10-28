import { useLocation } from 'wouter';
import { ArrowLeft, User as UserIcon, Mail, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/lib/auth';

export default function ProfilePage() {
  const [, setLocation] = useLocation();
  const { user, logout } = useAuth();

  if (!user) {
    setLocation('/');
    return null;
  }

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
          <h1 className="text-lg font-semibold">个人中心</h1>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-6">
        {/* User Info Card */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserIcon className="h-5 w-5" />
              用户信息
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                <UserIcon className="h-8 w-8 text-primary" />
              </div>
              <div>
                <p className="text-lg font-semibold">{user.username}</p>
                <p className="text-sm text-muted-foreground">
                  {user.isAdmin ? '管理员' : '普通用户'}
                </p>
              </div>
            </div>

            <div className="pt-4 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <UserIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">用户名：</span>
                <span className="font-medium">{user.username}</span>
              </div>
              
              <div className="flex items-center gap-3 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">注册时间：</span>
                <span className="font-medium">
                  {new Date(user.createdAt).toLocaleDateString('zh-CN')}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="space-y-3">
          <Button
            variant="outline"
            className="w-full"
            onClick={logout}
            data-testid="button-logout"
          >
            退出登录
          </Button>
          
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setLocation('/')}
            data-testid="button-continue-watching"
          >
            继续观影
          </Button>
        </div>
      </div>
    </div>
  );
}
