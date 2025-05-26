import { Switch, Route, Redirect } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import { AppProvider } from "./context/AppContext";
import { AuthProvider } from "@/hooks/use-auth";
import { OnboardingProvider } from "./context/OnboardingContext";
import { ProtectedRoute } from "@/lib/protected-route";
import { StripeProvider } from "@/components/marketplace/stripe-provider";
import { lazy, Suspense } from "react";

// Lazy load the LoadingDemo component for better performance
const LoadingDemo = lazy(() => import("@/pages/loading-demo"));

import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Collection from "@/pages/collection";
import Marketplace from "@/pages/marketplace";
import Trends from "@/pages/trends";
import SetDetails from "@/pages/set-details";
import SellerProfile from "@/pages/seller-profile";
import Watchlist from "@/pages/watchlist";
import Alerts from "@/pages/alerts";
import Admin from "@/pages/admin";
import AdminDashboard from "@/pages/admin/dashboard";
import VerificationDetails from "@/pages/admin/verification-details";
import ProfilePage from "@/pages/profile";
import MessagingPage from "@/pages/messaging";
import TransactionHistory from "@/pages/transaction-history";
import AuthPage from "@/pages/auth-page";
import HelpCenter from "@/pages/help";
import InvestmentAnalytics from "@/pages/investment-analytics";
import SharedCollection from "@/pages/shared-collection";
import SearchPage from "@/pages/search";
import ApiDiagnosticsPage from "@/pages/ApiDiagnosticsPage";

import { Header } from "./components/layout/header";
import { Sidebar } from "./components/layout/sidebar";
import { MobileNav } from "./components/layout/mobile-nav";

function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-4 pb-24 md:pb-4">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

function ProtectedLayout() {
  return (
    <MainLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/collection" component={Collection} />
        <Route path="/marketplace" component={Marketplace} />
        <Route path="/trends">
          {() => <Redirect to="/investment-analytics" />}
        </Route>
        <Route path="/watchlist" component={Watchlist} />
        <Route path="/alerts" component={Alerts} />
        <Route path="/messaging" component={MessagingPage} />
        <Route path="/transactions" component={TransactionHistory} />
        <Route path="/investment-analytics" component={InvestmentAnalytics} />
        <Route path="/search" component={SearchPage} />
        <Route path="/set/:id" component={SetDetails} />
        <Route path="/seller/:id" component={SellerProfile} />
        <Route path="/admin" component={Admin} />
        <Route path="/admin/dashboard" component={AdminDashboard} />
        <Route path="/admin/verifications/:id" component={VerificationDetails} />
        <Route path="/admin/api-diagnostics" component={ApiDiagnosticsPage} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/help" component={HelpCenter} />
        <Route path="/loading-demo">
          {() => (
            <Suspense fallback={<div className="p-12 text-center">Loading demo...</div>}>
              <LoadingDemo />
            </Suspense>
          )}
        </Route>
        <Route component={NotFound} />
      </Switch>
    </MainLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      {/* Public route for shared collections - no authentication required */}
      <Route path="/collection/share/:shareToken">
        {(params) => (
          <div className="min-h-screen">
            <SharedCollection />
          </div>
        )}
      </Route>
      <ProtectedRoute path="/*" component={ProtectedLayout} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppProvider>
            <StripeProvider>
              <OnboardingProvider>
                <Router />
                <Toaster />
              </OnboardingProvider>
            </StripeProvider>
          </AppProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
