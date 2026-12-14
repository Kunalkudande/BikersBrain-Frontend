import { flattenCategories } from "@/lib/categoryTree";
import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import logo from "@/assets/bikersbrain_logo_only_brain.png";
import {
  Search,
  ShoppingCart,
  User,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Heart,
  LogOut,
  LayoutDashboard,
  Phone,
  MapPin,
} from "lucide-react";
import HeaderOffers from "@/components/HeaderOffers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { cn } from "@/lib/utils";
import { useStorefrontData } from "@/lib/storefrontData";
import { productsApi } from "@/lib/api";

interface NavChild {
  iconUrl?: string;
  label: string;
  href: string;
}

interface NavParent {
  iconUrl?: string;
  label: string;
  href: string;
  children?: NavChild[];
}

interface NavItem {
  label: string;
  href: string;
  children?: NavParent[];
}

type NavigationCategory = {
  iconUrl?: string;
  id: string;
  value: string;
  label: string;
  group: string;
  parentId: string | null;
  sortOrder: number;
  groupSortOrder: number;
};
function buildNavigation(cats: NavigationCategory[]): NavItem[] {
  const flat = flattenCategories(cats);
  const groups = new Map<string, typeof flat>();
  for (const entry of flat) {
    const label = entry.cat.group;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(entry);
  }

  const hrefFor = (cat: NavigationCategory) => "/products?category=" + encodeURIComponent(cat.value);
  const items: NavItem[] = [];
  for (const [label, entries] of groups) {
    const root = entries[0].cat;
    // A single matching root is already represented by the header link.
    const skipRoot =
      root.label.trim().toLowerCase() === label.trim().toLowerCase() &&
      entries.every((entry, index) => index === 0 || entry.depth > 0);
    const children: NavParent[] = [];
    for (const { cat, depth } of entries) {
      const level = depth - Number(skipRoot);
      if (level < 0) continue;
      const link = { label: cat.label, href: hrefFor(cat), iconUrl: cat.iconUrl };
      const parent = children[children.length - 1];
      if (!level || !parent) children.push(link);
      else (parent.children ??= []).push({ ...link, label: "\u203a ".repeat(level - 1) + cat.label });
    }
    items.push({ label, href: hrefFor(root), children: children.length ? children : undefined });
  }
  items.push({ label: "Brands", href: "/products?browse=brands" }, { label: "Sale", href: "/products?sale=true" });
  return items;
}

const Header = () => {
  const navigate = useNavigate();
  const initialData = useStorefrontData();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { itemCount: cartCount } = useCart();
  const { items: wishlistItems } = useWishlist();
  const wishlistCount = wishlistItems.length;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuLeft, setMenuLeft] = useState(0);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const [mobileSubExpanded, setMobileSubExpanded] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [navItems, setNavItems] = useState<NavItem[]>(() => buildNavigation(initialData?.categories || []));
  const searchRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialData?.categories) return;
    productsApi
      .getCategories()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) setNavItems(buildNavigation(res.data as NavigationCategory[]));
      })
      .catch(() => {});
  }, []);

  // Close user menu when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery("");
    }
  };

  return (
    <header
      className="sticky top-0 z-50"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          const target = mobileOpen ? "Menu" : searchOpen ? "Open search" : userMenuOpen ? "Account menu" : null;
          setMobileOpen(false);
          setSearchOpen(false);
          setUserMenuOpen(false);
          if (target)
            e.currentTarget.querySelector<HTMLButtonElement>('button[aria-label="' + target + '"]')?.focus();
        }
      }}
    >
      <div className="bg-primary text-primary-foreground">
        <div className="container mx-auto grid grid-cols-2 items-center gap-x-4 px-4 py-1 text-xs lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="order-1 flex items-center gap-3 font-barlow-condensed tracking-wide sm:gap-5">
            <a href="tel:+919762163742" className="flex items-center gap-1 whitespace-nowrap hover:opacity-80">
              <Phone size={11} />
              <span>+91 97621 63742</span>
            </a>
            <a
              href="https://maps.app.goo.gl/BBhXSCq7Gr4uBQuFA"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 whitespace-nowrap hover:opacity-80 sm:flex"
            >
              <MapPin size={11} />
              <span>Find Our Store</span>
            </a>
          </div>
          <div className="order-3 col-span-2 min-w-0 lg:order-2 lg:col-span-1">
            <HeaderOffers />
          </div>
          <div className="order-2 flex items-center justify-end gap-3 whitespace-nowrap font-barlow-condensed tracking-wide sm:gap-4 lg:order-3">
            <span className="hidden opacity-70 lg:inline">FREE SHIPPING ₹2,999+</span>
            <Link to="/track-order" className="hover:underline">
              Track Order
            </Link>
            <Link to="/contact" className="hidden hover:underline md:inline">
              Help Center
            </Link>
          </div>
        </div>
      </div>

      {/* Main header */}
      <div className="bg-background/95 backdrop-blur-md border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-1 sm:gap-4">
          {/* Logo */}
          <Link to="/" className="flex-shrink-0 flex items-center gap-2.5">
            <img src={logo} alt="BikersBrain" className="hidden sm:block h-12 md:h-14 w-auto object-contain" />
            <span className="flex flex-col leading-none">
              <span className="flex items-baseline gap-0">
                <span className="text-white font-black text-xl md:text-2xl italic tracking-tight uppercase">
                  BIKERS
                </span>
                <span className="text-primary font-black text-xl md:text-2xl italic tracking-tight uppercase">
                  BRAIN
                </span>
              </span>
              <span className="text-muted-foreground font-semibold text-[10px] max-[359px]:hidden md:text-xs italic tracking-widest uppercase mt-0.5">
                Spare and Accessories
              </span>
            </span>
          </Link>

          {/* Search - desktop */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl">
            <div className="relative w-full">
              <Input
                aria-label="Search the store"
                placeholder="Search parts, helmets, oils, accessories..."
                className="bg-secondary border-none pr-10 h-10 text-foreground placeholder:text-muted-foreground"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button
                aria-label="Submit search"
                type="submit"
                className="absolute right-3 top-1/2 -translate-y-1/2"
              >
                <Search className="h-4 w-4 text-muted-foreground hover:text-primary transition-colors" />
              </button>
            </div>
          </form>

          {/* Actions */}
          <div className="flex items-center gap-0 md:gap-2 max-[359px]:[&_button]:w-9 max-[359px]:[&_a]:w-9">
            {/* Mobile search toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Open search"
              aria-expanded={searchOpen}
              onClick={() => {
                setMobileOpen(false);
                setSearchOpen(!searchOpen);
                setTimeout(() => searchRef.current?.focus(), 100);
              }}
            >
              <Search className="h-5 w-5" />
            </Button>

            {/* Wishlist */}
            <Button variant="ghost" size="icon" className="hidden md:flex relative" asChild>
              <Link aria-label="Wishlist" to="/wishlist">
                <Heart className="h-5 w-5" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                    {wishlistCount > 9 ? "9+" : wishlistCount}
                  </span>
                )}
              </Link>
            </Button>

            {/* User / Account */}
            <div className="relative" ref={userMenuRef}>
              {isAuthenticated ? (
                <button
                  aria-label="Account menu"
                  aria-expanded={userMenuOpen}
                  onClick={() => setUserMenuOpen((o) => !o)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-secondary transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-bold flex-shrink-0">
                    {(user?.fullName || "U").charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden md:block text-sm font-medium max-w-[90px] truncate">
                    {user?.fullName?.split(" ")[0]}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 hidden md:block",
                      userMenuOpen && "rotate-180",
                    )}
                  />
                </button>
              ) : (
                <Button variant="ghost" size="icon" aria-label="Sign in" onClick={() => navigate("/login")}>
                  <User className="h-5 w-5" />
                </Button>
              )}

              <AnimatePresence>
                {userMenuOpen && isAuthenticated && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -6 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    className="absolute right-0 top-full mt-2 bg-card border border-border rounded-xl shadow-2xl w-56 overflow-hidden z-50"
                  >
                    {/* User info header */}
                    <div className="flex items-center gap-3 px-4 py-3.5 bg-secondary border-b border-border">
                      <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-base font-bold flex-shrink-0">
                        {(user?.fullName || "U").charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {user?.fullName || "User"}
                        </p>
                        {user?.email && <p className="text-xs text-muted-foreground truncate">{user.email}</p>}
                      </div>
                    </div>

                    {/* Links */}
                    <div className="py-1.5">
                      {isAdmin && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/10 transition-colors"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <LayoutDashboard className="h-4 w-4" />
                          Admin Panel
                        </Link>
                      )}
                      <Link
                        to="/account"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-secondary hover:text-primary transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <User className="h-4 w-4 text-muted-foreground" />
                        My Account
                      </Link>
                      <Link
                        to="/wishlist"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-secondary hover:text-primary transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <Heart className="h-4 w-4 text-muted-foreground" />
                        Wishlist
                      </Link>
                    </div>

                    {/* Logout */}
                    <div className="border-t border-border py-1.5">
                      <button
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                        onClick={() => {
                          logout();
                          setUserMenuOpen(false);
                        }}
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Cart */}
            <Button variant="ghost" size="icon" className="relative" asChild>
              <Link aria-label={"Cart, " + cartCount + " items"} to="/cart">
                <ShoppingCart className="h-5 w-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-primary text-primary-foreground text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                    {cartCount > 9 ? "9+" : cartCount}
                  </span>
                )}
              </Link>
            </Button>

            {/* Mobile menu toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Menu"
              aria-expanded={mobileOpen}
              onClick={() => {
                setSearchOpen(false);
                setMobileOpen(!mobileOpen);
              }}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile search bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden border-t border-border overflow-hidden"
            >
              <form onSubmit={handleSearch} className="container mx-auto px-4 py-3">
                <div className="relative">
                  <Input
                    ref={searchRef}
                    aria-label="Search the store"
                    placeholder="Search parts, helmets, oils, accessories..."
                    className="bg-secondary border-none pr-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoFocus
                  />
                  <button
                    aria-label="Submit search"
                    type="submit"
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    <Search className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <nav aria-label="Shop" className="hidden md:block bg-secondary/95 border-b">
        <ul className="relative container mx-auto px-4 flex flex-wrap">
          {navItems.map((item) => {
            const open = activeDropdown === item.label;
            const cls =
              "flex items-center gap-1 px-3 py-3 font-barlow-condensed text-sm uppercase tracking-wider font-semibold hover:text-primary";
            return (
              <li
                key={item.label}
                onFocus={(e) => setMenuLeft(e.currentTarget.offsetLeft)}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  setMenuLeft(e.currentTarget.offsetLeft);
                  setActiveDropdown(item.label);
                }}
                onMouseLeave={(e) => {
                  if (!e.currentTarget.querySelector(":focus-visible")) setActiveDropdown(null);
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setActiveDropdown(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setActiveDropdown(null);
                    e.currentTarget.querySelector("button")?.focus();
                  }
                }}
              >
                {item.children ? (
                  <div className="flex items-center">
                    <Link className={cls + " pr-0"} to={item.href} onClick={() => setActiveDropdown(null)}>
                      {item.label}
                    </Link>
                    <button
                      className="p-3 pl-1 hover:text-primary"
                      aria-label={item.label + " categories"}
                      aria-expanded={open}
                      onClick={(e) =>
                        setActiveDropdown(
                          open && (e.detail === 0 || !window.matchMedia("(hover: hover)").matches)
                            ? null
                            : item.label,
                        )
                      }
                    >
                      <ChevronDown size={15} />
                    </button>
                  </div>
                ) : (
                  <Link className={cls + (item.label === "Sale" ? " text-primary" : "")} to={item.href}>
                    {item.label}
                  </Link>
                )}
                {item.children && open && (
                  <div
                    className="absolute z-50 -mt-1 border shadow-xl bg-card rounded-b-xl p-4 max-h-[60dvh] overflow-y-auto grid gap-3"
                    style={{
                      left: "min(" + menuLeft + "px, 100% - min(440px, 44%))",
                      width: "min(440px,44%)",
                      gridTemplateColumns: item.children.length > 1 ? "repeat(2,minmax(0,1fr))" : "1fr",
                    }}
                    onClick={() => setActiveDropdown(null)}
                  >
                    {item.children.map((parent) => (
                      <div key={parent.href}>
                        <Link
                          to={parent.href}
                          className="flex items-center gap-2 p-2 text-sm font-semibold rounded hover:bg-secondary hover:text-primary"
                        >
                          {parent.iconUrl && <img src={parent.iconUrl} alt="" className="size-5" />}
                          {parent.label}
                        </Link>
                        {parent.children?.map((child) => (
                          <Link
                            key={child.href}
                            className="block pl-4 py-2 text-sm text-muted-foreground hover:text-primary"
                            to={child.href}
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Mobile nav */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="md:hidden bg-card border-b border-border overflow-hidden"
          >
            <div className="container mx-auto px-4 py-4 space-y-1 max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain">
              {navItems.map((item) => (
                <div key={item.label}>
                  <button
                    aria-expanded={item.children ? mobileExpanded === item.label : undefined}
                    className={`flex items-center justify-between w-full px-3 py-2.5 text-sm font-barlow-condensed font-semibold tracking-wider uppercase transition-colors ${
                      item.label === "Sale" ? "text-primary" : "text-foreground"
                    }`}
                    onClick={() => {
                      if (!item.children) {
                        navigate(item.href);
                        setMobileOpen(false);
                        return;
                      }
                      setMobileExpanded(mobileExpanded === item.label ? null : item.label);
                      setMobileSubExpanded(null);
                    }}
                  >
                    <span>{item.label}</span>
                    {item.children && (
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 transition-transform",
                          mobileExpanded === item.label && "rotate-180",
                        )}
                      />
                    )}
                  </button>
                  {/* Expanded parent list */}
                  <AnimatePresence>
                    {item.children && mobileExpanded === item.label && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="pl-4 pb-2 space-y-0.5">
                          {!item.children.some((parent) => parent.href === item.href) && (
                            <Link
                              to={item.href}
                              className="block px-3 py-2 text-sm text-primary"
                              onClick={() => {
                                setMobileOpen(false);
                                setMobileExpanded(null);
                              }}
                            >
                              View all
                            </Link>
                          )}
                          {item.children.map((parent) => (
                            <div key={parent.href}>
                              {parent.children && parent.children.length > 0 ? (
                                <>
                                  <button
                                    className={cn(
                                      "flex items-center justify-between w-full px-3 py-2 text-sm transition-colors rounded-md",
                                      mobileSubExpanded === parent.label
                                        ? "text-primary bg-secondary"
                                        : "text-muted-foreground hover:bg-secondary/60 hover:text-primary",
                                    )}
                                    aria-expanded={mobileSubExpanded === parent.label}
                                    onClick={() =>
                                      setMobileSubExpanded(
                                        mobileSubExpanded === parent.label ? null : parent.label,
                                      )
                                    }
                                  >
                                    <span>{parent.label}</span>
                                    <ChevronRight
                                      className={cn(
                                        "h-3.5 w-3.5 transition-transform",
                                        mobileSubExpanded === parent.label && "rotate-90",
                                      )}
                                    />
                                  </button>
                                  <AnimatePresence>
                                    {mobileSubExpanded === parent.label && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden"
                                      >
                                        <div className="pl-5 pb-1 space-y-0.5">
                                          <Link
                                            to={parent.href}
                                            className="block px-3 py-2 text-primary"
                                            onClick={() => setMobileOpen(false)}
                                          >
                                            View all
                                          </Link>
                                          {parent.children.map((child) => (
                                            <Link
                                              key={child.href}
                                              to={child.href}
                                              className="block px-3 py-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
                                              onClick={() => {
                                                setMobileOpen(false);
                                                setMobileExpanded(null);
                                                setMobileSubExpanded(null);
                                              }}
                                            >
                                              {child.iconUrl && (
                                                <img src={child.iconUrl} className="inline size-5 mr-2" alt="" />
                                              )}
                                              {child.label}
                                            </Link>
                                          ))}
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </>
                              ) : (
                                <Link
                                  to={parent.href}
                                  className="block px-3 py-2 text-sm text-muted-foreground hover:bg-secondary/60 hover:text-primary rounded-md transition-colors"
                                  onClick={() => {
                                    setMobileOpen(false);
                                    setMobileExpanded(null);
                                  }}
                                >
                                  {parent.label}
                                </Link>
                              )}
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
              <div className="h-px bg-border my-2" />
              {isAuthenticated ? (
                <>
                  <Link
                    to="/account"
                    className="block px-3 py-2.5 text-sm font-barlow-condensed font-semibold tracking-wider uppercase hover:text-primary transition-colors"
                    onClick={() => setMobileOpen(false)}
                  >
                    My Account
                  </Link>
                  <Link
                    to="/wishlist"
                    className="block px-3 py-2.5 text-sm font-barlow-condensed font-semibold tracking-wider uppercase hover:text-primary transition-colors"
                    onClick={() => setMobileOpen(false)}
                  >
                    Wishlist
                  </Link>
                  <button
                    className="block w-full text-left px-3 py-2.5 text-sm font-barlow-condensed font-semibold tracking-wider uppercase text-destructive hover:text-destructive/80 transition-colors"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="block px-3 py-2.5 text-sm font-barlow-condensed font-semibold tracking-wider uppercase hover:text-primary transition-colors"
                    onClick={() => setMobileOpen(false)}
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="block px-3 py-2.5 text-sm font-barlow-condensed font-semibold tracking-wider uppercase hover:text-primary transition-colors"
                    onClick={() => setMobileOpen(false)}
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Header;
