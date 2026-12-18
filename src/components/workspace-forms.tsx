"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const field =
  "w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

export function CreateWorkspaceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) return setError((await res.json()).error ?? "Could not create workspace");
    const { workspace } = await res.json();
    router.push(`/dashboard/${workspace.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <input
        className={field}
        placeholder="Workspace name, e.g. Robotics Club"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        minLength={2}
      />
      <button className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white">
        Create
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}

export function InviteMemberForm({ workspaceId }: { workspaceId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("MEMBER");
  const [invitePath, setInvitePath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInvitePath(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Could not invite");
    setInvitePath(data.invitePath);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <div className="flex flex-col gap-2">
        <input
          className={field}
          type="email"
          placeholder="teammate@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <select className={field + " w-auto"} value={role} onChange={(e) => setRole(e.target.value)}>
          {["ADMIN", "FINANCE_MANAGER", "APPROVER", "MEMBER", "VIEWER"].map((r) => (
            <option key={r} value={r}>
              {r.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <button className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white">
          Invite
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {invitePath && (
        <p className="break-all rounded-lg bg-emerald-500/15 px-3 py-2 text-sm">
          Share this invite link (valid 7 days): <strong>{invitePath}</strong>
        </p>
      )}
    </form>
  );
}
