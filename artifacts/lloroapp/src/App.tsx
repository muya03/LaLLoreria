import { useEffect, useRef, lazy, Suspense } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk, useUser } from "@clerk/react";
import { useGetMe } from "@workspace/api-client-react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { Switch, Route, Redirect, useLocation, Router as WouterRouter } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Layout } from "./components/layout";
import { ThemeProvider } from "./contexts/theme";

import { HandleSetupModal } from "./components/handle-setup-modal";
import { PWAInstallModal } from "./components/pwa-install-modal";

// Las dos primeras pantallas van en el bundle principal; el resto se cargan
// bajo demanda para que el primer arranque en móvil sea ligero (Leaflet,
// Recharts y Framer Motion pesan más que el resto de la app junta).
import { HomePage } from "./pages/home";
import { DashboardPage } from "./pages/dashboard";

const AddCryPage = lazy(() => import("./pages/add-cry").then(m => ({ default: m.AddCryPage })));
const CalmPage = lazy(() => import("./pages/calm").then(m => ({ default: m.CalmPage })));
const StatsPage = lazy(() => import("./pages/stats").then(m => ({ default: m.StatsPage })));
const WrappedPage = lazy(() => import("./pages/wrapped").then(m => ({ default: m.WrappedPage })));
const GroupPage = lazy(() => import("./pages/group").then(m => ({ default: m.GroupPage })));
const GroupDetailPage = lazy(() => import("./pages/group-detail").then(m => ({ default: m.GroupDetailPage })));
const UserProfilePage = lazy(() => import("./pages/user-profile").then(m => ({ default: m.UserProfilePage })));
const ProfilePage = lazy(() => import("./pages/profile").then(m => ({ default: m.ProfilePage })));
const MapPage = lazy(() => import("./pages/map").then(m => ({ default: m.MapPage })));
const CryDetailPage = lazy(() => import("./pages/cry-detail").then(m => ({ default: m.CryDetailPage })));
const FeedPage = lazy(() => import("./pages/feed").then(m => ({ default: m.FeedPage })));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24" role="status" aria-label="Cargando">
      <span className="w-8 h-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
    </div>
  );
}

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

const clerkAppearance = {
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.png`,
  },
  variables: {
    colorPrimary: "hsl(270 50% 60%)",
    colorBackground: "hsl(0 0% 100%)",
    colorForeground: "hsl(330 10% 20%)",
    colorMutedForeground: "hsl(330 10% 45%)",
    colorDanger: "hsl(0 60% 60%)",
    colorInput: "hsl(330 20% 90%)",
    colorInputForeground: "hsl(330 10% 20%)",
    colorNeutral: "hsl(330 20% 90%)",
    fontFamily: "'Inter', sans-serif",
    borderRadius: "1rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white dark:bg-zinc-900 rounded-3xl w-[440px] max-w-full overflow-hidden shadow-xl shadow-primary/5",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-2xl font-heading text-primary",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "font-medium",
    formFieldLabel: "text-foreground font-medium",
    footerActionLink: "text-primary hover:text-primary/80 font-medium",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground",
    identityPreviewEditButton: "text-primary hover:text-primary/80",
    formFieldSuccessText: "text-green-600",
    alertText: "text-danger",
    logoBox: "h-12 w-auto mx-auto mb-4",
    logoImage: "h-full w-auto",
    socialButtonsBlockButton: "border-neutral hover:bg-neutral/50 transition-colors",
    formButtonPrimary: "bg-primary text-primary-foreground hover:opacity-90 shadow-sm",
    formFieldInput: "border-neutral bg-input text-inputForeground rounded-xl focus:ring-primary",
    footerAction: "justify-center",
    dividerLine: "bg-neutral",
    alert: "bg-danger/10 border-danger text-danger",
    otpCodeFieldInput: "border-neutral focus:border-primary focus:ring-primary",
    formFieldRow: "gap-4",
    main: "gap-6",
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <HomePage />
      </Show>
    </>
  );
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <Component />
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function SyncUser() {
  const { user, isSignedIn } = useUser();
  const lastSyncedImageUrl = useRef<string | undefined>(undefined);
  const hasSynced = useRef(false);

  useEffect(() => {
    if (!isSignedIn || !user) return;
    const imageUrl = user.imageUrl ?? undefined;
    const imageChanged = imageUrl !== lastSyncedImageUrl.current;
    if (hasSynced.current && !imageChanged) return;

    hasSynced.current = true;
    lastSyncedImageUrl.current = imageUrl;

    const displayName =
      user.fullName ??
      [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
    const emailAddress = user.emailAddresses[0]?.emailAddress ?? "";
    const name = displayName || emailAddress.split("@")[0] || "Usuario";
    const email = emailAddress;

    fetch("/api/users/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, imageUrl }),
      credentials: "include",
    }).catch(() => {
      hasSynced.current = false;
    });
  }, [isSignedIn, user]);

  return null;
}

function HandlePrompt() {
  const { isSignedIn } = useUser();
  const { data: me, isLoading } = useGetMe();

  if (!isSignedIn || isLoading || !me) return null;
  if (me.handle) return null;

  return <HandleSetupModal />;
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);

  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Bienvenido a La Llorería",
            subtitle: "Entra a tu espacio seguro",
          },
        },
        signUp: {
          start: {
            title: "Únete a La Llorería",
            subtitle: "Un lugar para sentir sin juzgar",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <SyncUser />
        <HandlePrompt />
        <PWAInstallModal />
        <ClerkQueryClientCacheInvalidator />
        <Layout>
          <Suspense fallback={<PageLoader />}>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/dashboard" component={() => <ProtectedRoute component={DashboardPage} />} />
            <Route path="/add" component={() => <ProtectedRoute component={AddCryPage} />} />
            <Route path="/calm" component={() => <ProtectedRoute component={CalmPage} />} />
            <Route path="/stats" component={() => <ProtectedRoute component={StatsPage} />} />
            <Route path="/wrapped" component={() => <ProtectedRoute component={WrappedPage} />} />
            <Route path="/group" component={() => <ProtectedRoute component={GroupPage} />} />
            <Route path="/group/:id" component={() => <ProtectedRoute component={GroupDetailPage} />} />
            <Route path="/users/:userId" component={() => <ProtectedRoute component={UserProfilePage} />} />
            <Route path="/cry/:id" component={() => <ProtectedRoute component={CryDetailPage} />} />
            <Route path="/map" component={() => <ProtectedRoute component={MapPage} />} />
            <Route path="/feed" component={() => <ProtectedRoute component={FeedPage} />} />
            <Route path="/profile" component={() => <ProtectedRoute component={ProfilePage} />} />
            <Route>
              <div className="text-center py-20">
                <h1 className="text-4xl font-heading text-primary">404</h1>
                <p className="text-muted-foreground mt-4">Página no encontrada.</p>
              </div>
            </Route>
          </Switch>
          </Suspense>
        </Layout>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
    </ThemeProvider>
  );
}

export default App;