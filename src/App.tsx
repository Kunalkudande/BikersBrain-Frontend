import { lazy, Suspense, useEffect } from "react";
import { Helmet, HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { CartProvider } from "@/hooks/useCart";
import { WishlistProvider } from "@/hooks/useWishlist";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { visitorApi } from "@/lib/api";
import { getAnalyticsSessionId, setAnalyticsExcluded } from "@/lib/visitorSession";
import WhatsAppButton from "@/components/WhatsAppButton";

// Eager-load the homepage for fastest first paint
import Index from "./pages/Index";

// Admin pages (lazy-loaded)
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AdminProductImport = lazy(() => import("./pages/admin/AdminProductImport"));
const AdminProductForm = lazy(() => import("./pages/admin/AdminProductForm"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminCustomers = lazy(() => import("./pages/admin/AdminCustomers"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories"));
const AdminCoupons = lazy(() => import("./pages/admin/AdminCoupons"));
const AdminBlog = lazy(() => import("./pages/admin/AdminBlog"));
const AdminVisitors = lazy(() => import("./pages/admin/AdminVisitors"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminBanners = lazy(() => import("./pages/admin/AdminBanners"));

// Lazy-load all other pages for optimal bundle splitting
const Products = lazy(() => import("./pages/Products"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Account = lazy(() => import("./pages/Account"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const NotFound = lazy(() => import("./pages/NotFound"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const ReturnPolicy = lazy(() => import("./pages/ReturnPolicy"));
const ShippingPolicy = lazy(() => import("./pages/ShippingPolicy"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms"));
const TrackOrder = lazy(() => import("./pages/TrackOrder"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
      throwOnError: false,
    },
    mutations: {
      throwOnError: false,
    },
  },
});

// Reuse the public data returned with the initial HTML rather than show an empty grid.
if (typeof window !== "undefined" && window.__STOREFRONT_DATA__) {
  const data = window.__STOREFRONT_DATA__;
  if (data.categories) queryClient.setQueryData(["categories-public"], { success: true, data: data.categories });
  if (data.products && data.url.split("?")[0] === "/") queryClient.setQueryData(["products", "featured-gear"], { success: true, data: data.products });
  if (data.banners && data.url.split("?")[0] === "/") queryClient.setQueryData(["homepage-banners"], { success: true, data: data.banners });
}

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function PrivateRouteIndexing() {
  const { pathname } = useLocation();
  const privatePage = /^\/(admin|login|register|forgot-password|reset-password|cart|checkout|account|wishlist|order-success|track-order)(\/|$)/.test(pathname);
  return privatePage ? <Helmet><meta name="robots" content="noindex, follow" /></Helmet> : null;
}

/**
 * Tracks public route changes after authentication resolves.
 * Browser-tab sessions expire after 30 minutes without tracked activity.
 */
function VisitorTracker() {
  const location = useLocation();
  const { isAdmin, isLoading } = useAuth();

  useEffect(() => {
    setAnalyticsExcluded(isAdmin || isLoading);
    if (isLoading || isAdmin || /^\/(admin|api|login|register|forgot-password|reset-password|account|track-order|order-success)(\/|$)/.test(location.pathname)) return;
    const sessionId = getAnalyticsSessionId();
    if (sessionId) void visitorApi.track(location.pathname, sessionId, document.referrer || undefined);
  }, [location.pathname, isAdmin, isLoading]);

  return null;
}

const App = () => (
  <HelmetProvider>
  <QueryClientProvider client={queryClient}>
    <ErrorBoundary isOuterBoundary>
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <PrivateRouteIndexing />
              <VisitorTracker />
              <ErrorBoundary>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/" element={<Index />} />
                    <Route path="/products" element={<Products />} />
                    <Route path="/products/:slug" element={<ProductDetail />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ForgotPassword />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/checkout" element={<Checkout />} />
                    <Route path="/order-success" element={<OrderSuccess />} />
                    <Route path="/account" element={<Account />} />
                    <Route path="/wishlist" element={<Wishlist />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/blog" element={<Blog />} />
                    <Route path="/blog/:slug" element={<BlogPost />} />
                    <Route path="/return-policy" element={<ReturnPolicy />} />
                    <Route path="/shipping-policy" element={<ShippingPolicy />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/track-order" element={<TrackOrder />} />
                    {/* Admin — nested layout with sidebar */}
                    <Route path="/admin" element={<AdminLayout />}>
                      <Route index element={<AdminDashboard />} />
                      <Route path="products" element={<AdminProducts />} />
                      <Route path="products/new" element={<AdminProductForm />} />
                      <Route path="products/import" element={<AdminProductImport />} />
                      <Route path="products/:slug/edit" element={<AdminProductForm />} />
                      <Route path="categories" element={<AdminCategories />} />
                      <Route path="orders" element={<AdminOrders />} />
                      <Route path="customers" element={<AdminCustomers />} />
                      <Route path="coupons" element={<AdminCoupons />} />
                      <Route path="blog" element={<AdminBlog />} />
                      <Route path="visitors" element={<AdminVisitors />} />
                      <Route path="settings" element={<AdminSettings />} />
                      <Route path="banners" element={<AdminBanners />} />
                    </Route>
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
                <WhatsAppButton />
              </ErrorBoundary>
            </BrowserRouter>
            </TooltipProvider>
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  </QueryClientProvider>
  </HelmetProvider>
);

export default App;
