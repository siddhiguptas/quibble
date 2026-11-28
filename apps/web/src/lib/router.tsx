import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

export interface RouteState {
  readonly pathname: string;
  readonly search: string;
  readonly params: URLSearchParams;
  navigate: (to: string, options?: { readonly replace?: boolean }) => void;
}

const RouterContext = createContext<RouteState | null>(null);

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") {
    return "/";
  }
  return pathname.replace(/\/+$/, "") || "/";
}

export function RouterProvider({ children }: { readonly children: ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: normalizePathname(window.location.pathname),
    search: window.location.search,
  }));

  useEffect(() => {
    const onPopState = (): void => {
      setLocationState({
        pathname: normalizePathname(window.location.pathname),
        search: window.location.search,
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback(
    (to: string, options?: { readonly replace?: boolean }) => {
      const targetUrl = new URL(to, window.location.origin);
      const nextPath = normalizePathname(targetUrl.pathname);
      const nextSearch = targetUrl.search;
      if (options?.replace) {
        window.history.replaceState(null, "", `${nextPath}${nextSearch}`);
      } else {
        window.history.pushState(null, "", `${nextPath}${nextSearch}`);
      }
      setLocationState({ pathname: nextPath, search: nextSearch });
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    [],
  );

  const value = useMemo<RouteState>(
    () => ({
      pathname: locationState.pathname,
      search: locationState.search,
      params: new URLSearchParams(locationState.search),
      navigate,
    }),
    [locationState.pathname, locationState.search, navigate],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouteState {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error("useRouter must be used inside RouterProvider");
  }
  return ctx;
}

export interface RouterLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  readonly to: string;
}

export function RouterLink({ to, onClick, children, ...rest }: RouterLinkProps) {
  const { navigate } = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onClick?.(event);
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
