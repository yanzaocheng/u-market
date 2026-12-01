"use client";

import React, { Suspense } from "react";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-12 text-center text-xs text-zinc-400">
          ...
        </div>
      }
    >
      <ChatWorkspace />
    </Suspense>
  );
}
