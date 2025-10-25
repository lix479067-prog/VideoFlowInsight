import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import HomePage from "@/pages/home";
import VideoPage from "@/pages/video";
import AdminPage from "@/pages/admin";

function PrivateRoute({ component: Component }: { component: () => JSX.Element | null }) {
  const { user } = useAuth();
  const [location] = useLocation();
  
  if (!user) {
    return <Redirect to="/login" />;
  }
  
  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/">
        {() => (
          <PrivateRoute component={HomePage} />
        )}
      </Route>
      <Route path="/video/:id">
        {() => (
          <PrivateRoute component={VideoPage} />
        )}
      </Route>
      <Route path="/admin">
        {() => (
          <PrivateRoute component={AdminPage} />
        )}
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Router />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
