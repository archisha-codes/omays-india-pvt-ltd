import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  Menu,
  X,
  Eye,
  EyeOff,
  User,
  LogOut,
  ChevronDown,
  Edit3,
  ImagePlus,
} from "lucide-react";

/* ============================================================================
   TYPES
   ========================================================================== */
interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

interface UserProfile {
  firstName?: string;
  lastName?: string;
  dob?: string; // ISO date string
  countryCode?: string; // e.g. "+91"
  phone?: string; // 10 digits
  profession?: string;
  profileImage?: string; // data URL
}

interface StoredUser {
  name: string; // from signup "name"
  email: string;
  password: string; // demo only; don't do this in prod
  profile?: UserProfile;
  createdAt: string;
}

type UsersMap = Record<string, StoredUser>;

/* ============================================================================
   CONSTANTS / STORAGE KEYS
   ========================================================================== */
const LS_USERS_KEY = "omays_users";
const LS_CURRENT_USER_KEY = "omays_current_user";

/* ============================================================================
   UTIL: LOCAL STORAGE HELPERS
   ========================================================================== */
function loadUsers(): UsersMap {
  try {
    const raw = localStorage.getItem(LS_USERS_KEY);
    return raw ? (JSON.parse(raw) as UsersMap) : {};
  } catch {
    return {};
  }
}

function saveUsers(users: UsersMap) {
  localStorage.setItem(LS_USERS_KEY, JSON.stringify(users));
}

function getCurrentUserEmail(): string | null {
  return localStorage.getItem(LS_CURRENT_USER_KEY);
}

function setCurrentUserEmail(email: string) {
  localStorage.setItem(LS_CURRENT_USER_KEY, email);
}

function clearCurrentUserEmail() {
  localStorage.removeItem(LS_CURRENT_USER_KEY);
}

/* ============================================================================
   UTIL: VALIDATION
   ========================================================================== */
function validatePassword(password: string): string[] {
  const errors: string[] = [];
  if (password.length < 4) errors.push("Password must be at least 4 characters long");
  if (!/[A-Z]/.test(password)) errors.push("Password must contain at least one uppercase letter");
  if (!/[a-z]/.test(password)) errors.push("Password must contain at least one lowercase letter");
  return errors;
}

function validateProfile(profile: UserProfile): string[] {
  const errs: string[] = [];
  if (!profile.countryCode || profile.countryCode.trim() !== "+91") {
    errs.push("Country code must be +91 (India).");
  }
  if (!profile.phone || !/^\d{10}$/.test(profile.phone)) {
    errs.push("Phone number must be exactly 10 digits.");
  }
  if (!profile.profession || !profile.profession.trim()) {
    errs.push("Profession is mandatory.");
  }
  // Optional: validate names/DOB if provided
  return errs;
}

/* ============================================================================
   SMALL UI PIECES (Toast + Modal shell)
   ========================================================================== */
const Toast: React.FC<{ kind?: "success" | "error" | "info"; message: string; onClose: () => void }> = ({
  kind = "info",
  message,
  onClose,
}) => {
  const colors =
    kind === "success"
      ? "bg-green-50 border-green-200 text-green-800"
      : kind === "error"
      ? "bg-red-50 border-red-200 text-red-800"
      : "bg-blue-50 border-blue-200 text-blue-800";
  return (
    <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-4 py-3 rounded-xl border shadow ${colors} animate-[fadeIn_.25s_ease-out]`}>
      <div className="flex items-center gap-3">
        <span className="text-sm">{message}</span>
        <button onClick={onClose} className="text-xs underline">Dismiss</button>
      </div>
    </div>
  );
};

const ModalShell: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; maxW?: string }> = ({
  title,
  onClose,
  children,
  maxW = "max-w-md",
}) => {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div
        className={`bg-white rounded-2xl shadow-2xl w-full ${maxW} animate-[popIn_.18s_ease-out]`}
        style={{ transformOrigin: "center" }}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   MAIN COMPONENT
   ========================================================================== */
const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  /* ------------------------------------------
     SECTION: UI STATE
     ----------------------------------------*/
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showProfileCompletion, setShowProfileCompletion] = useState(false);
  const [showProfileView, setShowProfileView] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  /* ------------------------------------------
     SECTION: AUTH LOGIC (state + persistence)
     ----------------------------------------*/
  const [users, setUsers] = useState<UsersMap>({});
  const [currentUser, setCurrentUser] = useState<StoredUser | null>(null);

  // login/signup forms
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loginErrors, setLoginErrors] = useState<string[]>([]);
  const [signupErrors, setSignupErrors] = useState<string[]>([]);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [signupForm, setSignupForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [rememberMe, setRememberMe] = useState(true);

  // toasts
  const [toast, setToast] = useState<{ kind?: "success" | "error" | "info"; message: string } | null>(null);

  // Profile completion/edit form state
  const [profileForm, setProfileForm] = useState<UserProfile>({
    firstName: "",
    lastName: "",
    dob: "",
    countryCode: "+91",
    phone: "",
    profession: "",
    profileImage: "",
  });
  const [profileErrors, setProfileErrors] = useState<string[]>([]);

  // Load users + current user from localStorage on mount
  useEffect(() => {
    const u = loadUsers();
    setUsers(u);

    const currentEmail = getCurrentUserEmail();
    if (currentEmail && u[currentEmail]) {
      setCurrentUser(u[currentEmail]);
    }
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* ------------------------------------------
     SECTION: AUTH LOGIC (handlers)
     ----------------------------------------*/
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    alert(`Searching for: ${searchQuery}`);
  };

  const handleLoginOpen = () => setShowLoginModal(true);
  const handleSignupOpen = () => setShowSignupModal(true);

  const saveUsersState = (nextUsers: UsersMap, newlyLoggedInEmail?: string | null) => {
    setUsers(nextUsers);
    saveUsers(nextUsers);
    if (newlyLoggedInEmail) {
      setCurrentUser(nextUsers[newlyLoggedInEmail] || null);
      setCurrentUserEmail(newlyLoggedInEmail);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErrors([]);

    const { email, password } = loginForm;
    if (!email || !password) {
      setLoginErrors(["Please fill in all fields"]);
      return;
    }

    const passwordErrs = validatePassword(password);
    if (passwordErrs.length > 0) {
      setLoginErrors(passwordErrs);
      return;
    }

    const existing = users[email.toLowerCase()];
    if (!existing) {
      setLoginErrors(["No account found for this email. Please sign up first."]);
      setToast({ kind: "error", message: "Please sign up first to create your account." });
      return;
    }

    if (existing.password !== password) {
      setLoginErrors(["Wrong email or password."]);
      return;
    }

    // success
    saveUsersState(users, email.toLowerCase());
    setShowLoginModal(false);
    setLoginForm({ email: "", password: "" });
    setLoginErrors([]);
    if (!rememberMe) {
      // If not remember me, still keep in localStorage so page reload stays logged,
      // but you can clear it on tab close with onbeforeunload if needed.
    }
    setToast({ kind: "success", message: `Welcome back, ${existing.name}!` });
  };

  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSignupErrors([]);

    const { name, email, password, confirmPassword } = signupForm;

    if (!name || !email || !password || !confirmPassword) {
      setSignupErrors(["Please fill in all fields"]);
      return;
    }

    if (password !== confirmPassword) {
      setSignupErrors(["Passwords do not match"]);
      return;
    }

    const passwordErrs = validatePassword(password);
    if (passwordErrs.length > 0) {
      setSignupErrors(passwordErrs);
      return;
    }

    const key = email.toLowerCase();
    if (users[key]) {
      setSignupErrors(["An account with this email already exists. Please login instead."]);
      return;
    }

    const newUser: StoredUser = {
      name,
      email: key,
      password, // demo only
      profile: {
        firstName: "",
        lastName: "",
        dob: "",
        countryCode: "+91",
        phone: "",
        profession: "",
        profileImage: "",
      },
      createdAt: new Date().toISOString(),
    };

    const nextUsers = { ...users, [key]: newUser };
    saveUsersState(nextUsers, key);

    // Success → close signup, show toast, open profile completion
    setShowSignupModal(false);
    setSignupForm({ name: "", email: "", password: "", confirmPassword: "" });
    setSignupErrors([]);
    setToast({ kind: "success", message: "Signup successful! Please complete your profile." });

    // Prefill profile form with anything we know
    setProfileForm({
      firstName: "",
      lastName: "",
      dob: "",
      countryCode: "+91",
      phone: "",
      profession: "",
      profileImage: "",
    });
    setShowProfileCompletion(true);
  };

  const handleLogout = () => {
    clearCurrentUserEmail();
    setCurrentUser(null);
    setShowProfileDropdown(false);
    setToast({ kind: "info", message: "You have been logged out successfully." });
  };

  /* ------------------------------------------
     SECTION: PROFILE COMPLETION / EDIT
     ----------------------------------------*/
  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setProfileForm((prev) => ({ ...prev, profileImage: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const persistProfileForCurrentUser = (pf: UserProfile) => {
    if (!currentUser) return;
    const email = currentUser.email.toLowerCase();
    const updated: StoredUser = { ...currentUser, profile: { ...currentUser.profile, ...pf } };
    const nextUsers = { ...users, [email]: updated };
    saveUsersState(nextUsers, email);
  };

  const submitProfileCompletion = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErrors([]);

    const errs = validateProfile(profileForm);
    if (errs.length) {
      setProfileErrors(errs);
      return;
    }

    persistProfileForCurrentUser(profileForm);
    setShowProfileCompletion(false);
    setToast({ kind: "success", message: "Profile completed successfully!" });
    setShowProfileView(true);
    setIsEditingProfile(false);
  };

  const openMyProfile = () => {
    if (!currentUser) return;
    // Load from currentUser into profileForm for viewing/editing
    setProfileForm({
      firstName: currentUser.profile?.firstName || "",
      lastName: currentUser.profile?.lastName || "",
      dob: currentUser.profile?.dob || "",
      countryCode: currentUser.profile?.countryCode || "+91",
      phone: currentUser.profile?.phone || "",
      profession: currentUser.profile?.profession || "",
      profileImage: currentUser.profile?.profileImage || "",
    });
    setIsEditingProfile(false);
    setShowProfileView(true);
    setShowProfileDropdown(false);
  };

  const submitProfileEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErrors([]);

    const errs = validateProfile(profileForm);
    if (errs.length) {
      setProfileErrors(errs);
      return;
    }

    persistProfileForCurrentUser(profileForm);
    setIsEditingProfile(false);
    setToast({ kind: "success", message: "Profile updated." });
  };

  /* ------------------------------------------
     SECTION: NAV
     ----------------------------------------*/
  const handleNavClick = (tab: string) => {
    setActiveTab(tab);
    setIsMenuOpen(false);
  };

  /* ============================================================================
     RENDER: UI
     ========================================================================== */
  return (
    <>
      {/* ------------------------------------------
          SECTION: HEADER BAR
         ----------------------------------------*/}
      <header className="bg-white shadow-sm border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center">
              <div className="flex items-center mr-12">
                <img
                  src="/src/assets/logo_omays.png"
                  alt="Omays Logo"
                  className="h-12 w-auto rounded-xl transition-all duration-300 hover:rounded-2xl hover:shadow-md"
                />
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center space-x-8">
              {["home", "about", "services", "trainings", "contact", "blogs"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => handleNavClick(tab)}
                  className={`text-gray-700 hover:bg-gradient-to-r hover:from-blue-600 hover:to-violet-600 hover:bg-clip-text hover:text-transparent transition-all duration-300 font-medium ${
                    activeTab === tab ? "bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent" : ""
                  }`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </nav>

            {/* Search Bar */}
            <div className="hidden md:flex flex-1 max-w-md mx-8">
              <form onSubmit={handleSearch} className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search products, services, blogs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </form>
            </div>

            {/* CTA Buttons / User Profile */}
            <div className="hidden md:flex items-center space-x-4">
              {currentUser ? (
                <div className="relative" ref={profileDropdownRef}>
                  <button
                    onClick={() => setShowProfileDropdown((s) => !s)}
                    className="flex items-center space-x-3 px-3 py-2 rounded-full hover:bg-gray-100 transition-colors"
                  >
                    <img
                      src={
                        currentUser.profile?.profileImage ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          currentUser.name || currentUser.email.split("@")[0]
                        )}&background=3b82f6&color=fff&size=40`
                      }
                      alt={currentUser.name}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <div className="text-left">
                      <p className="text-sm font-medium text-gray-900">
                        {currentUser.profile?.firstName
                          ? `${currentUser.profile.firstName} ${currentUser.profile.lastName || ""}`.trim()
                          : currentUser.name}
                      </p>
                      <p className="text-xs text-gray-500">{currentUser.email}</p>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 transition-transform ${
                        showProfileDropdown ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {showProfileDropdown && (
                    <div className="absolute right-0 mt-2 w-52 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 animate-[fadeIn_.2s_ease-out]">
                      <button
                        onClick={openMyProfile}
                        className="w-full flex items-center gap-2 text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <User className="w-4 h-4" /> My Profile
                      </button>
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <button
                    onClick={handleLoginOpen}
                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent hover:from-blue-700 hover:to-violet-700 transition-all font-medium"
                  >
                    Login
                  </button>
                  <button
                    onClick={handleSignupOpen}
                    className="px-6 py-2 bg-gradient-to-r from-blue-600 to-violet-600 text-white rounded-full hover:from-blue-700 hover:to-violet-700 transition-all font-medium shadow-lg hover:shadow-blue-500/25"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden p-2 rounded-md text-gray-700 hover:text-indigo-600 transition-colors"
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* Mobile Menu */}
          {isMenuOpen && (
            <div className="md:hidden border-t border-gray-200">
              <div className="px-2 pt-2 pb-3 space-y-1">
                <form onSubmit={handleSearch} className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search products, services, blogs..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </form>

                {["home", "about", "services", "trainings", "contact", "blogs"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => handleNavClick(tab)}
                    className={`block w-full text-left px-3 py-2 text-gray-700 hover:bg-gradient-to-r hover:from-blue-600 hover:to-violet-600 hover:bg-clip-text hover:text-transparent transition-all duration-300 ${
                      activeTab === tab ? "bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent" : ""
                    }`}
                  >
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}

                {/* Mobile Auth UI */}
                {currentUser ? (
                  <div className="px-3 py-2 border-t border-gray-200">
                    <div className="flex items-center space-x-3 py-2">
                      <img
                        src={
                          currentUser.profile?.profileImage ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            currentUser.name || currentUser.email.split("@")[0]
                          )}&background=3b82f6&color=fff&size=40`
                        }
                        alt={currentUser.name}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">
                          {currentUser.profile?.firstName
                            ? `${currentUser.profile.firstName} ${currentUser.profile.lastName || ""}`.trim()
                            : currentUser.name}
                        </p>
                        <p className="text-xs text-gray-500">{currentUser.email}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={openMyProfile}
                        className="flex-1 text-center px-3 py-2 text-sm rounded-lg border hover:bg-gray-50"
                      >
                        My Profile
                      </button>
                      <button
                        onClick={handleLogout}
                        className="flex-1 text-center px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors rounded-lg"
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex space-x-4 px-3 py-2">
                    <button
                      onClick={handleLoginOpen}
                      className="px-4 py-2 bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent hover:from-blue-700 hover:to-violet-700 transition-all font-medium"
                    >
                      Login
                    </button>
                    <button
                      onClick={handleSignupOpen}
                      className="px-6 py-2 bg-gradient-to-r from-blue-600 to-violet-600 text-white rounded-full hover:from-blue-700 hover:to-violet-700 transition-all font-medium shadow-lg hover:shadow-blue-500/25"
                    >
                      Sign Up
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ------------------------------------------
          SECTION: LOGIN MODAL (Auth logic + UI)
         ----------------------------------------*/}
      {showLoginModal && (
        <ModalShell title="Welcome Back" onClose={() => setShowLoginModal(false)}>
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {loginErrors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                {loginErrors.map((e, i) => (
                  <p key={i} className="text-red-600 text-sm">
                    {e}
                  </p>
                ))}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
              <input
                type="email"
                value={loginForm.email}
                onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span className="ml-2 text-sm text-gray-600">Remember me</span>
              </label>
              <span className="text-sm text-gray-400 select-none">Forgot password?</span>
            </div>

            <button
              type="submit"
              className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-violet-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-violet-700 transition-all duration-300 shadow-lg hover:shadow-blue-500/25"
            >
              Sign In
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Don&apos;t have an account?{" "}
              <button
                onClick={() => {
                  setShowLoginModal(false);
                  setShowSignupModal(true);
                  setLoginErrors([]);
                }}
                className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent hover:from-blue-700 hover:to-violet-700 font-medium"
              >
                Sign up here
              </button>
            </p>
          </div>
        </ModalShell>
      )}

      {/* ------------------------------------------
          SECTION: SIGNUP MODAL (Auth logic + UI)
         ----------------------------------------*/}
      {showSignupModal && (
        <ModalShell title="Join Omays" onClose={() => setShowSignupModal(false)}>
          <form onSubmit={handleSignupSubmit} className="space-y-4">
            {signupErrors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                {signupErrors.map((e, i) => (
                  <p key={i} className="text-red-600 text-sm">
                    {e}
                  </p>
                ))}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
              <input
                type="text"
                value={signupForm.name}
                onChange={(e) => setSignupForm({ ...signupForm, name: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Your full name"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
              <input
                type="email"
                value={signupForm.email}
                onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={signupForm.password}
                  onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Create a strong password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={signupForm.confirmPassword}
                  onChange={(e) => setSignupForm({ ...signupForm, confirmPassword: e.target.value })}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Re-enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-start">
              <input type="checkbox" required className="mt-1 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" />
              <label className="ml-2 text-sm text-gray-600">
                I agree to the{" "}
                <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">Terms of Service</span> and{" "}
                <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">Privacy Policy</span>.
              </label>
            </div>

            <button
              type="submit"
              className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-violet-600 text-white rounded-lg font-semibold hover:from-blue-700 hover:to-violet-700 transition-all duration-300 shadow-lg hover:shadow-blue-500/25"
            >
              Create Account
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{" "}
              <button
                onClick={() => {
                  setShowSignupModal(false);
                  setShowLoginModal(true);
                  setSignupErrors([]);
                }}
                className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent hover:from-blue-700 hover:to-violet-700 font-medium"
              >
                Sign in here
              </button>
            </p>
          </div>
        </ModalShell>
      )}

      {/* ------------------------------------------
          SECTION: PROFILE COMPLETION MODAL
         ----------------------------------------*/}
      {showProfileCompletion && currentUser && (
        <ModalShell title="Complete Your Profile" onClose={() => setShowProfileCompletion(false)} maxW="max-w-xl">
          <form onSubmit={submitProfileCompletion} className="space-y-4">
            {profileErrors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                {profileErrors.map((e, i) => (
                  <p key={i} className="text-red-600 text-sm">
                    {e}
                  </p>
                ))}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">First Name</label>
                <input
                  type="text"
                  placeholder="e.g., Aditi"
                  value={profileForm.firstName || ""}
                  onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                  className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Last Name</label>
                <input
                  type="text"
                  placeholder="e.g., Sharma"
                  value={profileForm.lastName || ""}
                  onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                  className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date of Birth</label>
                <input
                  type="date"
                  placeholder="YYYY-MM-DD"
                  value={profileForm.dob || ""}
                  onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                  className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Country Code</label>
                <input
                  type="text"
                  placeholder="+91"
                  value={profileForm.countryCode || "+91"}
                  onChange={(e) => setProfileForm({ ...profileForm, countryCode: e.target.value })}
                  className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-red-600 mb-2">
                  Profession <span className="text-xs text-red-400">(mandatory)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., Student, Developer, Designer"
                  value={profileForm.profession || ""}
                  onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                  className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                <input
                  type="tel"
                  placeholder="10-digit phone number"
                  value={profileForm.phone || ""}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, "");
                    setProfileForm({ ...profileForm, phone: digitsOnly.slice(0, 10) });
                  }}
                  className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-xs text-gray-400 mt-1">Must be exactly 10 digits.</p>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Profile Image</label>
              <div className="flex items-center gap-3">
                {profileForm.profileImage ? (
                  <img src={profileForm.profileImage} alt="preview" className="w-14 h-14 rounded-full object-cover" />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-gray-100 grid place-items-center text-gray-400">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <label className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <ImagePlus className="w-4 h-4" />
                  <span className="text-sm">Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowProfileCompletion(false)}
                className="px-4 py-2 rounded-lg border hover:bg-gray-50"
              >
                Later
              </button>
              <button
                type="submit"
                className="px-6 py-2 rounded-lg text-white font-semibold bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 shadow"
              >
                Save Profile
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* ------------------------------------------
          SECTION: PROFILE VIEW / EDIT MODAL
         ----------------------------------------*/}
      {showProfileView && currentUser && (
        <ModalShell
          title={isEditingProfile ? "Edit Profile" : "My Profile"}
          onClose={() => {
            setShowProfileView(false);
            setIsEditingProfile(false);
            setProfileErrors([]);
          }}
          maxW="max-w-xl"
        >
          {!isEditingProfile ? (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <img
                  src={
                    currentUser.profile?.profileImage ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      currentUser.profile?.firstName ||
                        currentUser.name ||
                        currentUser.email.split("@")[0]
                    )}&background=3b82f6&color=fff&size=80`
                  }
                  alt="profile"
                  className="w-20 h-20 rounded-full object-cover shadow"
                />
                <div>
                  <p className="text-lg font-semibold">
                    {currentUser.profile?.firstName || currentUser.name}{" "}
                    {currentUser.profile?.lastName || ""}
                  </p>
                  <p className="text-sm text-gray-500">{currentUser.email}</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500">DOB</p>
                  <p className="text-sm">{currentUser.profile?.dob || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Country Code</p>
                  <p className="text-sm">{currentUser.profile?.countryCode || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Phone</p>
                  <p className="text-sm">{currentUser.profile?.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Profession</p>
                  <p className="text-sm">{currentUser.profile?.profession || "—"}</p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => setIsEditingProfile(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border hover:bg-gray-50"
                >
                  <Edit3 className="w-4 h-4" />
                  Edit Profile
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submitProfileEdit} className="space-y-4">
              {profileErrors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  {profileErrors.map((e, i) => (
                    <p key={i} className="text-red-600 text-sm">
                      {e}
                    </p>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">First Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Aditi"
                    value={profileForm.firstName || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                    className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Last Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Sharma"
                    value={profileForm.lastName || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                    className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date of Birth</label>
                  <input
                    type="date"
                    placeholder="YYYY-MM-DD"
                    value={profileForm.dob || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                    className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Country Code</label>
                  <input
                    type="text"
                    placeholder="+91"
                    value={profileForm.countryCode || "+91"}
                    onChange={(e) => setProfileForm({ ...profileForm, countryCode: e.target.value })}
                    className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-red-600 mb-2">
                    Profession <span className="text-xs text-red-400">(mandatory)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Student, Developer, Designer"
                    value={profileForm.profession || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                    className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="10-digit phone number"
                    value={profileForm.phone || ""}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, "");
                      setProfileForm({ ...profileForm, phone: digitsOnly.slice(0, 10) });
                    }}
                    className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Profile Image</label>
                <div className="flex items-center gap-3">
                  {profileForm.profileImage ? (
                    <img src={profileForm.profileImage} alt="preview" className="w-14 h-14 rounded-full object-cover" />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-gray-100 grid place-items-center text-gray-400">
                      <User className="w-6 h-6" />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg cursor-pointer hover:bg-gray-50">
                    <ImagePlus className="w-4 h-4" />
                    <span className="text-sm">Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    // reset to stored values if cancel during edit
                    if (currentUser) {
                      setProfileForm({
                        firstName: currentUser.profile?.firstName || "",
                        lastName: currentUser.profile?.lastName || "",
                        dob: currentUser.profile?.dob || "",
                        countryCode: currentUser.profile?.countryCode || "+91",
                        phone: currentUser.profile?.phone || "",
                        profession: currentUser.profile?.profession || "",
                        profileImage: currentUser.profile?.profileImage || "",
                      });
                    }
                    setIsEditingProfile(false);
                    setProfileErrors([]);
                  }}
                  className="px-4 py-2 rounded-lg border hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-lg text-white font-semibold bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 shadow"
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}
        </ModalShell>
      )}

      {/* ------------------------------------------
          SECTION: TOASTS
         ----------------------------------------*/}
      {toast && <Toast kind={toast.kind} message={toast.message} onClose={() => setToast(null)} />}

      {/* ------------------------------------------
          SECTION: ANIMATIONS (Tailwind keyframes)
         ----------------------------------------*/}
      <style>{`
        @keyframes popIn {
          0% { opacity: 0; transform: scale(.96) }
          100% { opacity: 1; transform: scale(1) }
        }
        @keyframes fadeIn {
          from { opacity: 0 }
          to { opacity: 1 }
        }
      `}</style>
    </>
  );
};

export default Header;
