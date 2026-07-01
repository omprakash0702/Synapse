"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brain } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/Spinner";
import { useCreateSession } from "@/hooks/useSession";

export default function NewSessionPage() {
  const router = useRouter();
  const create = useCreateSession();
  const [title, setTitle] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const session = await create.mutateAsync({ title: title.trim() || "New Session" });
    router.push(`/replay/${session.id}`);
  }

  return (
    <div className="flex flex-col h-screen">
      <TopNav />
      <main className="flex flex-1 items-center justify-center px-6">
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 mb-2">
              <Brain className="h-6 w-6 text-primary" strokeWidth={1.5} />
            </div>
            <h1 className="text-lg font-semibold">New Session</h1>
            <p className="text-xs text-muted-foreground">
              Give your session a name to help identify it later.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              placeholder="Session title (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
            <Button
              type="submit"
              className="w-full"
              disabled={create.isPending}
            >
              {create.isPending ? (
                <Spinner size="sm" className="mr-2" />
              ) : null}
              Start Session
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
