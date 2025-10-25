import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/components/theme-provider";
import PopupAdDialog from "@/components/popup-ad-dialog";
import NotFound from "@/pages/not-found";
import HomePage from "@/pages/home";
import VideoPage from "@/pages/video";
import ProfilePage from "@/pages/profile";
import AdminLoginPage from "@/pages/admin-login";
import AdminDashboardPage from "@/pages/admin-dashboard";

function AdminRoute({ component: Component }: { component: () => JSX.Element | null }) {
  const { user, isAdmin } = useAuth();
  
  if (!user || !isAdmin) {
    return <Redirect to="/admin" />;
  }
  
  return <Component />;
}

function Router() {
  const [location] = useLocation();
  const { user } = useAuth();
  
  // 判断是否在管理页面
  const isAdminPage = location.startsWith('/admin');
  
  return (
    <>
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/video/:id" component={VideoPage} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/admin" component={AdminLoginPage} />
        <Route path="/admin/dashboard">
          {() => (
            <AdminRoute component={AdminDashboardPage} />
          )}
        </Route>
        <Route component={NotFound} />
      </Switch>
      
      {/* 弹窗广告 - 在所有非管理页面显示 */}
      {user && !isAdminPage && <PopupAdDialog />}
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <AuthProvider>
            <Toaster />
            <Router />
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
