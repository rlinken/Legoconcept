import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import { AppProvider } from "./context/AppContext";

import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Collection from "@/pages/collection";
import Marketplace from "@/pages/marketplace";
import Trends from "@/pages/trends";
import SetDetails from "@/pages/set-details";
import Watchlist from "@/pages/watchlist";
import Alerts from "@/pages/alerts";
import Admin from "@/pages/admin";
import MessagingPage from "@/pages/messaging";
import TransactionHistory from "@/pages/transaction-history";

import { Header } from "./components/layout/header";
import { Sidebar } from "./components/layout/sidebar";
import { MobileNav } from "./components/layout/mobile-nav";

function Router() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-4">
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/collection" component={Collection} />
            <Route path="/marketplace" component={Marketplace} />
            <Route path="/trends" component={Trends} />
            <Route path="/watchlist" component={Watchlist} />
            <Route path="/alerts" component={Alerts} />
            <Route path="/messaging" component={MessagingPage} />
            <Route path="/transactions" component={TransactionHistory} />
            <Route path="/set/:id" component={SetDetails} />
            <Route path="/admin" component={Admin} />
            <Route component={NotFound} />
          </Switch>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AppProvider>
          <Router />
          <Toaster />
        </AppProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
