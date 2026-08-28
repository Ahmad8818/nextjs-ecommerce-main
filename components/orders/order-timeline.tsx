import { statusLabel, type ClientStatusHistory } from "./types";

/** Vertical timeline of an order's status history (oldest → newest). */
export default function OrderTimeline({ history }: { history: ClientStatusHistory[] }) {
  if (!history || history.length === 0) {
    return <p className="text-sm text-neutral-500">No history yet.</p>;
  }

  return (
    <ol className="relative space-y-4 border-l border-neutral-200 pl-5">
      {history.map((h, i) => {
        const latest = i === history.length - 1;
        return (
          <li key={h.id} className="relative">
            <span
              className={`absolute -left-[23px] top-1 h-3 w-3 rounded-full ring-2 ring-white ${
                latest ? "bg-neutral-900" : "bg-neutral-300"
              }`}
            />
            <p className="text-sm font-medium text-neutral-900">{statusLabel(h.status)}</p>
            {h.message && <p className="text-sm text-neutral-500">{h.message}</p>}
            <p className="text-xs text-neutral-400">
              {new Date(h.createdAt).toLocaleString("en-US", { timeZone: "UTC" })}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
