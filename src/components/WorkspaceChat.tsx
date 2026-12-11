"use client";
import {sound} from "./ui/pixel";
import { useEffect, useState } from "react";
import { db } from "../lib/session";
import { useGameStore, notice } from "../store/useGameStore";
export function WorkspaceChat({
  workspace,
  user,
  members,
}: {
  workspace: string;
  user: string;
  members: any[];
}) {
  const [kind, K] = useState("global"),
    [target, T] = useState(""),
    [messages, M] = useState<any[]>([]),
    [body, B] = useState(""),
    zone = useGameStore((s) => s.zone);
  useEffect(() => {
    let alive = true,
      latest = "";
    async function read() {
      let q = db!
        .from("messages")
        .select("*")
        .eq("workspace_id", workspace)
        .eq("channel_type", kind);
      if (kind === "room") {
        if (!zone) {
          M([]);
          return;
        }
        q = q.eq("target_id", zone);
      }
      if (kind === "dm") {
        if (!target) {
          M([]);
          return;
        }
        q = q.or(
          "and(sender_id.eq." +
            user +
            ",target_id.eq." +
            target +
            "),and(sender_id.eq." +
            target +
            ",target_id.eq." +
            user +
            ")",
        );
      }
      const r = await q.order("created_at", { ascending: false }).limit(60);
      if (alive && r.data) {
        if (
          kind === "dm" &&
          latest &&
          latest !== r.data[0]?.id &&
          r.data[0]?.sender_id !== user
        )
          sound("dm_notify");
        latest = r.data[0]?.id;
        M(r.data.reverse());
      }
    }
    read();
    const t = setInterval(read, 1600);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [workspace, user, kind, target, zone]);
  return (
    <>
      <div className="tabs">
        {["global", "room", "dm"].map((type) => (
          <button
            key={type}
            aria-pressed={kind === type}
            onClick={() => K(type)}
          >
            {type}
          </button>
        ))}
      </div>
      {kind === "dm" && (
        <select value={target} onChange={(e) => T(e.target.value)}>
          <option value="">Select recipient</option>
          {members
            .filter((m) => m.user_id !== user && m.status === "active")
            .map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.user_id.slice(0, 8)}
              </option>
            ))}
        </select>
      )}
      <div className="messages">
        {messages.map((m) => (
          <p key={m.id}>
            <b>{m.sender_id === user ? "You" : m.sender_id.slice(0, 8)}</b>　
            {m.body}
          </p>
        ))}
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!body.trim()) return;
          const { error } = await db!.from("messages").insert({
            workspace_id: workspace,
            channel_type: kind,
            target_id: kind === "room" ? zone : kind === "dm" ? target : null,
            sender_id: user,
            body: body.trim(),
          });
          if (error) notice(error.message);
          else B("");
        }}
      >
        <input
          placeholder="Message"
          value={body}
          onChange={(e) => B(e.target.value)}
        />
        <button>Send</button>
      </form>
    </>
  );
}
