import { useEffect, useState } from "react";
import { get, set, del, keys } from "idb-keyval";
import { Link } from "react-router-dom";

function prefix() {
  let user = "local";
  try {
    user =
      JSON.parse(atob(localStorage.getItem("accessToken")!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
        .userId || user;
  } catch {}
  return "listing:" + user + ":";
}
export function useDraft<T extends { name: string }>(
  enabled: boolean,
  data: T,
  restore: (v: T) => void,
  paused: boolean,
) {
  const [id] = useState(() => new URLSearchParams(location.search).get("draft") || crypto.randomUUID());
  const key = prefix() + id;
  const [status, update] = useState("");
  const [ready, setReady] = useState(false);
  const [snapshot] = useState(() => data);
  useEffect(() => {
    if (!enabled || !window.indexedDB) return;
    let active = true;
    get<T>(key)
      .then((v) => {
        if (active) {
          if (v) {
            restore(v);
            update("Draft restored");
          }
          setReady(true);
        }
      })
      .catch(() => update("Browser storage unavailable"));
    return () => {
      active = false;
    };
  }, [key, enabled]);
  async function save() {
    try {
      await set(key, data);
      update("Draft saved on this device");
    } catch {
      update("Could not save draft on this device");
    }
  }
  useEffect(() => {
    if (paused || !enabled || !ready || JSON.stringify(data) === JSON.stringify(snapshot)) return;
    const timer = setTimeout(save, 650);
    return () => clearTimeout(timer);
  }, [paused, enabled, ready, key, JSON.stringify(data)]);
  return {
    save,
    status,
    clear: async () => {
      if (window.indexedDB) await del(key).catch(() => {});
    },
  };
}

export function Drafts() {
  const [list, setList] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    if (!window.indexedDB) return;
    const start = prefix();
    keys<string>()
      .then((items) =>
        Promise.all(
          items
            .filter((k) => typeof k === "string" && k.startsWith(start))
            .map(async (key) => ({
              id: key.slice(start.length),
              name: (await get(key))?.name || "Untitled product",
            })),
        ),
      )
      .then(setList)
      .catch(() => {});
  }, []);
  if (!list.length) return null;
  return (
    <details className="rounded-xl border border-white/10 p-4 text-sm">
      <summary className="cursor-pointer">Drafts on this device ({list.length})</summary>
      {list.map((row) => (
        <div className="mt-3 flex justify-between" key={row.id}>
          <Link className="text-orange-400" to={"/admin/products/new?draft=" + encodeURIComponent(row.id)}>
            {row.name}
          </Link>
          <button
            onClick={async () => {
              if (confirm("Discard this draft?")) {
                await del(prefix() + row.id);
                setList(list.filter((v) => v.id !== row.id));
              }
            }}
          >
            Discard
          </button>
        </div>
      ))}
    </details>
  );
}
