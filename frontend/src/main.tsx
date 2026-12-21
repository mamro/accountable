import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthGate } from "./components/AuthGate";
import { Shell } from "./components/Shell";
import { DashboardPage } from "./routes/Dashboard";
import { ContactPage, DealPage, OrganizationPage } from "./routes/Details";
import { ContactsPage, DealsPage, OrganizationsPage } from "./routes/Lists";
import { NotFound } from "./routes/NotFound";
import { PipelinePage } from "./routes/Pipeline";
import { followDevice } from "./lib/theme";
import "./styles.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

followDevice();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthGate>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<DashboardPage />} />
              <Route path="organizations" element={<OrganizationsPage />} />
              <Route path="organizations/:id" element={<OrganizationPage />} />
              <Route path="contacts" element={<ContactsPage />} />
              <Route path="contacts/:id" element={<ContactPage />} />
              <Route path="deals" element={<DealsPage />} />
              <Route path="deals/:id" element={<DealPage />} />
              <Route path="pipeline" element={<PipelinePage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AuthGate>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
