import { Switch, Route, Link } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import Chat from "@/pages/chat";
import AllMessages from "@/pages/all-messages";
import { Button } from "@/components/ui/button";

function Navigation() {
  return (
    <div className="fixed top-0 left-0 right-0 bg-background z-20 border-b">
      <div className="container mx-auto max-w-2xl p-4">
        <div className="flex gap-2">
          <Link href="/">
            <Button variant="ghost">Chat</Button>
          </Link>
          <Link href="/all">
            <Button variant="ghost">All Messages</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Chat} />
      <Route path="/all" component={AllMessages} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Navigation />
      <Router />
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;