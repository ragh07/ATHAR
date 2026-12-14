import { Suspense, lazy, useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { Header, Footer } from "./components/SiteLayout";
import Home from "./pages/Home";
const Report = lazy(() => import("./pages/Report"));
const Track = lazy(() => import("./pages/Track"));
const MapPage = lazy(() => import("./pages/MapPage"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Setup = lazy(() => import("./pages/Setup"));
const Impact = lazy(() =>
  import("./pages/InfoPages").then(m => ({ default: m.Impact }))
);
const Guidelines = lazy(() =>
  import("./pages/InfoPages").then(m => ({ default: m.Guidelines }))
);
const Sources = lazy(() =>
  import("./pages/InfoPages").then(m => ({ default: m.Sources }))
);
const Privacy = lazy(() =>
  import("./pages/InfoPages").then(m => ({ default: m.Privacy }))
);
const NotFound = lazy(() => import("./pages/NotFound"));
const titles: Record<string, string> = {
  "/": "أثر | ATHAR — صورة منك، أثر لمستقبل بيئتنا",
  "/report": "تقديم بلاغ بيئي | أثر",
  "/track": "متابعة البلاغ | أثر",
  "/map": "الخريطة البيئية للباحة | أثر",
  "/impact": "أثرنا البيئي | أثر",
  "/guidelines": "إرشادات الزيارة المسؤولة | أثر",
  "/sources": "مصادر البيانات والصور | أثر",
  "/privacy": "الخصوصية وحماية البيانات | أثر",
  "/setup": "تفعيل المسؤول الأول | أثر",
};
function Router() {
  const [path] = useLocation();
  const dashboard = path.startsWith("/dashboard");
  useEffect(() => {
    document.title = dashboard
      ? "لوحة التحكم | أثر"
      : titles[path] || "أثر | ATHAR";
    let robots = document.querySelector("meta[name=robots]");
    if (!robots) {
      robots = document.createElement("meta");
      robots.setAttribute("name", "robots");
      document.head.appendChild(robots);
    }
    robots.setAttribute(
      "content",
      dashboard || path === "/track" || path === "/setup"
        ? "noindex,nofollow"
        : "index,follow"
    );
  }, [path, dashboard]);
  return (
    <>
      {!dashboard && <Header />}
      <Suspense
        fallback={
          <div className="page-loading">
            <Loader2 className="loading-spin" size={30} />
          </div>
        }
      >
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/report" component={Report} />
          <Route path="/track" component={Track} />
          <Route path="/map" component={MapPage} />
          <Route path="/impact" component={Impact} />
          <Route path="/guidelines" component={Guidelines} />
          <Route path="/sources" component={Sources} />
          <Route path="/privacy" component={Privacy} />
          <Route path="/setup" component={Setup} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/dashboard/:tab" component={Dashboard} />
          <Route path="/404" component={NotFound} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>
      {!dashboard && <Footer />}
    </>
  );
}
export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <LanguageProvider>
          <TooltipProvider>
            <Toaster position="top-center" richColors />
            <Router />
          </TooltipProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
