import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { DashboardPage } from "./routes/Dashboard";
import { ContactPage, DealPage, OrganizationPage } from "./routes/Details";
import { ContactsPage, DealsPage, OrganizationsPage } from "./routes/Lists";
import { NotFound } from "./routes/NotFound";
import { PipelinePage } from "./routes/Pipeline";
import "./styles.css";
const apiKey = "1234567891022145sasa5d45asd";
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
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
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
