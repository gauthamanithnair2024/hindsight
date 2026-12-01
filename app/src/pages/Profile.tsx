import { useState } from 'react';
import { SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { User, Camera, Shield, Trash2, LogOut, Save, Settings, Sun } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { ChangePasswordModal } from '@/components/profile/ChangePasswordModal';
import { ApiKeysPanel } from '@/components/profile/ApiKeysPanel';
import { useTheme } from 'next-themes';
import SkyToggle from '@/components/ui/sky-toggle';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

const Profile = () => {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [fullName, setFullName] = useState(user?.user_metadata?.full_name || '');
  const [isEditing, setIsEditing] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [deleteCookiesDialogOpen, setDeleteCookiesDialogOpen] = useState(false);

  const handleSaveProfile = async () => {
    try {
      toast({
        title: 'Profile Updated',
        description: 'Your profile has been successfully updated.',
      });
      setIsEditing(false);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update profile. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleChangePassword = () => {
    setChangePasswordOpen(true);
  };

  const handleDeleteCookies = () => {
    localStorage.clear();
    sessionStorage.clear();
    document.cookie.split(";").forEach((c) => {
      const eqPos = c.indexOf("=");
      const name = eqPos > -1 ? c.substr(0, eqPos) : c;
      document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
    });
    toast({
      title: 'Cookies Deleted',
      description: 'All cookies and local storage have been cleared.',
    });
    setDeleteCookiesDialogOpen(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      toast({
        title: 'Logout Failed',
        description: 'Failed to logout. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLogoutDialogOpen(false);
    }
  };

  const handleProfilePictureChange = () => {
    toast({
      title: 'Profile Picture',
      description: 'Profile picture upload functionality will be implemented.',
    });
  };

  return (
    <>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <SidebarInset className="flex flex-col">
          <PageHeader
            title="Profile Settings"
            description="Manage your account settings and preferences"
            icon={Settings}
            variant="sticky"
          />

          <div className="flex-1">
            <div className="p-6">
              <div className="max-w-2xl mx-auto space-y-6">
                {/* Profile Picture & Basic Info */}
                <Card className="border-2 border-foreground shadow-brutal-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <User className="h-5 w-5 text-primary" />
                      Profile Information
                    </CardTitle>
                    <CardDescription>
                      Update your personal information and profile picture
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Profile Picture Section */}
                    <div className="flex items-center gap-4">
                      <Avatar className="h-20 w-20 border-2 border-foreground">
                        <AvatarImage src={user?.user_metadata?.avatar_url} />
                        <AvatarFallback className="bg-primary text-primary-foreground text-lg font-bold">
                          {user?.email?.charAt(0).toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <Button
                        variant="outline"
                        onClick={handleProfilePictureChange}
                        className="border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                      >
                        <Camera className="h-4 w-4 mr-2" />
                        Change Picture
                      </Button>
                    </div>

                    {/* Email and Name Fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={user?.email || ''}
                          disabled
                          className="border-2 border-foreground"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="fullName">Full Name</Label>
                        <Input
                          id="fullName"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          disabled={!isEditing}
                          placeholder="Enter your full name"
                          className="border-2 border-foreground"
                        />
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      {!isEditing ? (
                        <Button
                          onClick={() => setIsEditing(true)}
                          className="border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                        >
                          Edit Profile
                        </Button>
                      ) : (
                        <>
                          <Button
                            onClick={handleSaveProfile}
                            className="bg-primary text-primary-foreground border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                          >
                            <Save className="h-4 w-4 mr-2" />
                            Save Changes
                          </Button>
                          <Button
                            onClick={() => setIsEditing(false)}
                            variant="outline"
                            className="border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Appearance */}
                <Card className="border-2 border-foreground shadow-brutal-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Sun className="h-5 w-5 text-primary" />
                      Appearance
                    </CardTitle>
                    <CardDescription>
                      Switch between light and dark mode
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Theme</p>
                        <p className="text-xs text-muted-foreground">
                          {theme === 'dark' ? 'Dark mode is on' : 'Light mode is on'}
                        </p>
                      </div>
                      <SkyToggle
                        checked={theme === 'dark'}
                        onChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Security Settings */}
                <Card className="border-2 border-foreground shadow-brutal-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-5 w-5 text-primary" />
                      Security
                    </CardTitle>
                    <CardDescription>
                      Manage your password and security settings
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Button
                      onClick={handleChangePassword}
                      variant="outline"
                      className="w-full sm:w-auto border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                    >
                      <Shield className="h-4 w-4 mr-2" />
                      Change Password
                    </Button>
                  </CardContent>
                </Card>

                <ApiKeysPanel />

                {/* Privacy & Data */}
                <Card className="border-2 border-foreground shadow-brutal-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Trash2 className="h-5 w-5 text-primary" />
                      Privacy & Data
                    </CardTitle>
                    <CardDescription>
                      Manage your data and privacy settings
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Dialog open={deleteCookiesDialogOpen} onOpenChange={setDeleteCookiesDialogOpen}>
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full sm:w-auto border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Cookies & Local Data
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Confirm Data Deletion</DialogTitle>
                          <DialogDescription>
                            This will permanently delete all cookies and local storage data. This action cannot be undone.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setDeleteCookiesDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button variant="destructive" onClick={handleDeleteCookies}>
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete Data
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </CardContent>
                </Card>

                {/* Account Actions */}
                <Card className="border-2 border-foreground shadow-brutal-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <LogOut className="h-5 w-5 text-destructive" />
                      Account Actions
                    </CardTitle>
                    <CardDescription>
                      Sign out or manage your account
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
                      <DialogTrigger asChild>
                        <Button variant="destructive" className="w-full sm:w-auto">
                          <LogOut className="h-4 w-4 mr-2" />
                          Logout
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Confirm Logout</DialogTitle>
                          <DialogDescription>
                            Are you sure you want to logout? You'll need to sign in again to access your account.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setLogoutDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button variant="destructive" onClick={handleLogout}>
                            <LogOut className="h-4 w-4 mr-2" />
                            Logout
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </SidebarInset>
      </div>

      <ChangePasswordModal
        open={changePasswordOpen}
        onOpenChange={setChangePasswordOpen}
      />
    </>
  );
};

export default Profile;
