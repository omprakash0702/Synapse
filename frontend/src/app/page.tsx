"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Brain, ChevronRight, Clock } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/Spinner";
import { formatDateTime } from "@/lib/utils";
import { useSessionList, useCreateSession } from "@/hooks/useSession";

export default function HomePage() {
  const router = useRouter();
  const { data: sessions, isLoading } = useSessionList();
  const create = useCreateSession();

  async function handleNewSession() {
    const session = await create.mutateAsync({ title: "New Session" });
    router.push(`/replay/${session.id}`);
  }

  return (
    <DashboardShell>
      <div className="mx-auto w-full max-w-6xl px-8 py-10">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Sessions</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Every conversation you&apos;ve replayed through the cognition engine.
            </p>
          </div>
          <Button onClick={handleNewSession} disabled={create.isPending}>
            {create.isPending ? (
              <Spinner size="sm" className="mr-2" />
            ) : (
              <Plus className="h-3.5 w-3.5 mr-2" />
            )}
            New Session
          </Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.02]"
              />
            ))}
          </div>
        ) : !sessions || sessions.length === 0 ? (
          <Card className="border-dashed border-white/10 bg-white/[0.02]">
            <EmptyState
              icon={<Brain className="h-5 w-5" />}
              title="No sessions yet"
              description="Start a new session to begin visualizing AI memory."
              action={
                <Button size="sm" onClick={handleNewSession} disabled={create.isPending}>
                  Initialize Session
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sessions.map((session) => (
              <Link key={session.id} href={`/replay/${session.id}`} className="group block">
                <Card className="relative h-full overflow-hidden border-white/[0.06] bg-white/[0.02] p-5 transition-all duration-200 hover:border-primary/30 hover:bg-white/[0.04] hover:shadow-[0_0_0_1px_rgba(0,255,133,0.1),0_8px_30px_-8px_rgba(0,255,133,0.18)]">
                  <div className="flex items-start justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/8 text-primary ring-1 ring-primary/15">
                      <Brain className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground/40 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>

                  <p className="mt-4 truncate text-sm font-medium text-foreground">
                    {session.title ?? "Untitled Session"}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tracking-wide text-muted-foreground/60">
                    {session.id.slice(0, 8).toUpperCase()}
                  </p>

                  <div className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-foreground/70">
                    <Clock className="h-3 w-3" />
                    {formatDateTime(session.created_at)}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
