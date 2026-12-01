
import React from 'react';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import ReferralCodeModal from "@/components/auth/ReferralCodeModal";
import { useWhitelabel } from "@/hooks/useWhitelabel";
import { isRouteAllowed } from "@/config/whitelabel";
import TetrisLoading from "@/components/ui/tetris-loader";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";
import Index from "./pages/Index";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import AccountDetails from "./pages/AccountDetails";
import Reports from "./pages/Reports";
import TopPosts from "./pages/TopPosts";
import StarredPosts from "./pages/StarredPosts";
import YouTubeDiscovery from "./pages/YouTubeDiscovery";
import Alerts from "./pages/Alerts";
import Campaigns from "./pages/Campaigns";
import Support from "./pages/Support";
import Support2 from "./pages/Support2";
import Profile from "./pages/Profile";
import ApiDocs from "./pages/ApiDocs";
import Subscription from "./pages/Subscription";
import Compare from "./pages/Compare";
import ConnectedAccountDetails from "./pages/ConnectedAccountDetails";
import AIBrain from "./pages/AIBrain";
import Feedback from "./pages/Feedback";
import Waitlist from "./pages/Waitlist";
import AdminDashboard from "./pages/AdminDashboard";
import AdminApiTester from "./pages/AdminApiTester";
import BannerManagement from "./pages/BannerManagement";
import WhitelabelManagement from "./pages/WhitelabelManagement";
import ReferralManagement from "./pages/ReferralManagement";
import AdminRoute from '@/components/admin/AdminRoute';
import SuperAdminRoute from '@/components/admin/SuperAdminRoute';
import BetaRoute from "./components/admin/BetaRoute";
import NotFound from "./pages/NotFound";
import PricingPolicy from "./pages/PricingPolicy";
import ShippingPolicy from "./pages/ShippingPolicy";
import TermsAndConditions from "./pages/TermsAndConditions";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import CancellationRefundPolicy from "./pages/CancellationRefundPolicy";
import { SelectedClientTagProvider } from "@/contexts/SelectedClientTagContext";

// Create QueryClient instance outside of component to prevent recreation on re-renders
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const RouteGuard = ({ children, path }: { children: React.ReactNode; path: string }) => {
  const { allowedRoutes, isLoading } = useWhitelabel();
  const { data: isSuperAdmin, isLoading: superAdminLoading } = useSuperAdmin();
  
  // Don't block routes while config is loading
  if (isLoading || superAdminLoading) {
    return <>{children}</>;
  }
  
  // Allow super admins to access all admin and AI Brain routes
  if (isSuperAdmin && (path.startsWith('/admin') || path.startsWith('/ai-brain'))) {
    return <>{children}</>;
  }
  
  // Allow all routes if no restriction is configured
  if (!allowedRoutes || allowedRoutes.length === 0) {
    return <>{children}</>;
  }
  
  if (!isRouteAllowed(path, allowedRoutes)) {
    return <Navigate to="/not-found" replace />;
  }
  
  return <>{children}</>;
};

const AppContent = () => {
  const { user, showReferralModal, completeReferralStep } = useAuth();
  const { isLoading: whitelabelLoading } = useWhitelabel();
  useDocumentMeta(); // Update document meta tags based on whitelabel config

  // Show loading screen while whitelabel config is loading
  if (whitelabelLoading) {
    return (
      <div className="fixed inset-0 w-full h-full bg-background flex items-center justify-center z-50">
        <TetrisLoading size="sm" speed="fast" />
      </div>
    );
  }

  return (
    <>
      <BrowserRouter>
        <SelectedClientTagProvider>
          <SidebarProvider>
            <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Navigate to="/waitlist" replace />} />
            <Route path="/waitlist" element={<Waitlist />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/feedback" element={<Feedback />} />
            <Route 
              path="/dashboard" 
              element={
                <RouteGuard path="/dashboard">
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/account/:accountId" 
              element={
                <RouteGuard path="/account/:accountId">
                  <ProtectedRoute>
                    <AccountDetails />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/reports" 
              element={
                <RouteGuard path="/reports">
                  <ProtectedRoute>
                    <Reports />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/top-posts" 
              element={
                <RouteGuard path="/top-posts">
                  <ProtectedRoute>
                    <TopPosts />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route
              path="/starred-posts"
              element={
                <RouteGuard path="/starred-posts">
                  <ProtectedRoute>
                    <StarredPosts />
                  </ProtectedRoute>
                </RouteGuard>
              }
            />
            <Route 
              path="/youtube-discovery" 
              element={
                <RouteGuard path="/youtube-discovery">
                  <BetaRoute>
                    <YouTubeDiscovery />
                  </BetaRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/alerts" 
              element={
                <RouteGuard path="/alerts">
                  <ProtectedRoute>
                    <Alerts />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/campaigns" 
              element={
                <RouteGuard path="/campaigns">
                  <ProtectedRoute>
                    <Campaigns />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/support2" 
              element={
                <RouteGuard path="/support2">
                  <ProtectedRoute>
                    <Support2 />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/profile" 
              element={
                <RouteGuard path="/profile">
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route
              path="/api-docs"
              element={
                <RouteGuard path="/api-docs">
                  <ProtectedRoute>
                    <ApiDocs />
                  </ProtectedRoute>
                </RouteGuard>
              }
            />
            <Route 
              path="/subscription" 
              element={
                <RouteGuard path="/subscription">
                  <ProtectedRoute>
                    <Subscription />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/compare" 
              element={
                <RouteGuard path="/compare">
                  <ProtectedRoute>
                    <Compare />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route path="/your-accounts" element={<Navigate to="/dashboard" replace />} />
            <Route 
              path="/connected-account/:accountId" 
              element={
                <RouteGuard path="/connected-account/:accountId">
                  <ProtectedRoute>
                    <ConnectedAccountDetails />
                  </ProtectedRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/ai-brain/sources" 
              element={
                <RouteGuard path="/ai-brain/sources">
                  <AdminRoute>
                    <AIBrain />
                  </AdminRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/ai-brain" 
              element={
                <RouteGuard path="/ai-brain">
                  <AdminRoute>
                    <AIBrain />
                  </AdminRoute>
                </RouteGuard>
              } 
            />
            <Route
              path="/admin" 
              element={
                <RouteGuard path="/admin">
                  <AdminRoute>
                    <AdminDashboard />
                  </AdminRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/admin/banners" 
              element={
                <RouteGuard path="/admin/banners">
                  <SuperAdminRoute>
                    <BannerManagement />
                  </SuperAdminRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/admin/whitelabel" 
              element={
                <RouteGuard path="/admin/whitelabel">
                  <SuperAdminRoute>
                    <WhitelabelManagement />
                  </SuperAdminRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/admin/referral-management" 
              element={
                <RouteGuard path="/admin/referral-management">
                  <SuperAdminRoute>
                    <ReferralManagement />
                  </SuperAdminRoute>
                </RouteGuard>
              } 
            />
            <Route 
              path="/admin/api-tester" 
              element={
                <RouteGuard path="/admin/api-tester">
                  <AdminRoute>
                    <AdminApiTester />
                  </AdminRoute>
                </RouteGuard>
              } 
            />
            <Route path="/pricing-policy" element={<PricingPolicy />} />
            <Route path="/shipping-policy" element={<ShippingPolicy />} />
            <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/cancellation-refund-policy" element={<CancellationRefundPolicy />} />
            <Route path="/not-found" element={<NotFound />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </SidebarProvider>
        </SelectedClientTagProvider>
      </BrowserRouter>

      {/* Referral Code Modal */}
      {user && showReferralModal && (
        <ReferralCodeModal
          isOpen={showReferralModal}
          onComplete={completeReferralStep}
          userId={user.id}
        />
      )}
    </>
  );
};

const App = () => {
  console.log('App component rendering');
  
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

export default App;
