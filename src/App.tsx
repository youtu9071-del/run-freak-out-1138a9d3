import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import BottomNav from "@/components/BottomNav";
import InstallPrompt from "@/components/InstallPrompt";
import LevelTheme from "@/components/LevelTheme";
import DuelSync from "@/components/DuelSync";
import NativeRunRecovery from "@/components/NativeRunRecovery";

import Dashboard from "./pages/Dashboard";
import ActivityScreen from "./pages/ActivityScreen";
import Profile from "./pages/Profile";
import UserProfile from "./pages/UserProfile";
import Challenges from "./pages/Challenges";
import Levels from "./pages/Levels";
import Rewards from "./pages/Rewards";
import Social from "./pages/Social";
import Auth from "./pages/Auth";
import Onboarding from "./pages/Onboarding";
import AdminDashboard from "./pages/admin/AdminDashboard";
import QRScan from "./pages/QRScan";
import Partner from "./pages/Partner";
import PartnerClaim from "./pages/PartnerClaim";
import Support from "./pages/Support";
import NotFound from "./pages/NotFound";


const queryClient = new QueryClient();

function AppRoutes() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-12 h-12 rounded-full border-4 border-muted border-t-primary animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/scan/:uid" element={<QRScan />} />
        <Route path="/partner/claim/:token" element={<Auth />} />
        <Route path="*" element={<Auth />} />
      </Routes>
    );
  }

  if (profile && !profile.onboarding_completed) {
    return <Routes><Route path="*" element={<Onboarding />} /></Routes>;
  }

  return (
    <>
      <LevelTheme />
      <DuelSync />
      <NativeRunRecovery />
      <Routes>

        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/partner" element={<Partner />} />
        <Route path="/partner/claim/:token" element={<PartnerClaim />} />
        <Route path="/scan/:uid" element={<QRScan />} />
        <Route path="/" element={<Dashboard />} />
        <Route path="/activity" element={<ActivityScreen />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/user/:id" element={<UserProfile />} />
        <Route path="/challenges" element={<Challenges />} />
        <Route path="/levels" element={<Levels />} />
        <Route path="/rewards" element={<Rewards />} />
        <Route path="/support" element={<Support />} />
        <Route path="/social" element={<Social />} />

        <Route path="*" element={<NotFound />} />
      </Routes>
      <BottomNav />
      <InstallPrompt />
    </>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
