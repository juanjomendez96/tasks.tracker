import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { retryUnlessRefused, sessionEnded } from "./lib/auth";
import { applyTheme, cachedTheme } from "./lib/theme";
import "./theme.css";

// Paint the theme this browser used last before anything renders, the sign-in page included (TT-040).
applyTheme(cachedTheme());

const queryClient: QueryClient = new QueryClient({
  // A refused request means the session ended (expired, signed out elsewhere): show the sign-in page at
  // once, without retrying (TT-053).
  queryCache: new QueryCache({ onError: (error) => sessionEnded(queryClient, error) }),
  mutationCache: new MutationCache({ onError: (error) => sessionEnded(queryClient, error) }),
  defaultOptions: { queries: { staleTime: 5_000, refetchOnWindowFocus: false, retry: retryUnlessRefused } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
