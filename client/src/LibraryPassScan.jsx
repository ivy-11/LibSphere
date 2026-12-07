import React, { useEffect, useState } from "react";

const SCAN_API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/scan`
  : "http://localhost:5000/api/scan";

const REGISTERED_PASSES = [
  { label: "Dipa • LIB-001", code: "LIB-001" },
  { label: "Rafi • LIB-002", code: "LIB-002" },
  { label: "Nadia • LIB-003", code: "LIB-003" },
];

const LibraryPassScan = () => {
  const [passInput, setPassInput] = useState("");
  const [insideCount, setInsideCount] = useState(0);
  const [insidePassCodes, setInsidePassCodes] = useState([]);
  const [logs, setLogs] = useState([]);
  const [statusBanner, setStatusBanner] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchScanLogs = async () => {
    try {
      const res = await fetch(`${SCAN_API_BASE}/logs`);
      if (!res.ok) return;
      const data = await res.json();
      setInsideCount(data.insideCount ?? 0);
      setInsidePassCodes(
        Array.isArray(data.insidePassCodes) ? data.insidePassCodes : []
      );
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch (err) {
      // Backend scan route off thakle UI crash korbe na
    }
  };

  useEffect(() => {
    fetchScanLogs();
  }, []);

  const handleScanSubmit = async (codeOverride) => {
    const codeToSend =
      typeof codeOverride === "string" ? codeOverride : passInput.trim();
    if (!codeToSend) {
      setStatusBanner("Scan korte ba log korte ekta Pass Code / ID din.");
      return;
    }

    setSubmitting(true);
    setStatusBanner("");

    try {
      const res = await fetch(SCAN_API_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passCode: codeToSend }),
      });

      const data = await res.json();
      if (res.ok) {
        setStatusBanner(data.message || "Pass scan recorded.");
        setInsideCount(data.insideCount ?? 0);
        setInsidePassCodes(
          Array.isArray(data.insidePassCodes) ? data.insidePassCodes : []
        );
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        if (typeof codeOverride !== "string") {
          setPassInput("");
        }
      } else {
        setStatusBanner(data.message || "Scan fail koreche.");
      }
    } catch (err) {
      setStatusBanner("Scan server-e connect kora jayni.");
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    return d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <div className="bg-white p-5 rounded-xl shadow-md border border-gray-200 max-w-xl mx-auto mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-lg font-bold text-gray-800">
            Student Pass Entry / Exit Scan
          </h3>
          <p className="text-xs text-gray-500">
            Enter or scan a student pass code to record library entry and exit.
          </p>
        </div>

        <div className="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
          Inside Library: {insideCount}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleScanSubmit();
        }}
        className="flex gap-2 mb-3"
      >
        <input
          type="text"
          value={passInput}
          onChange={(e) => setPassInput(e.target.value)}
          placeholder="Scan or type Pass Code (e.g. LIB-001)"
          className="input input-bordered input-sm flex-1"
        />
        <button
          type="submit"
          disabled={submitting}
          className="btn btn-sm btn-primary"
        >
          {submitting ? "Scanning..." : "Scan Pass"}
        </button>
      </form>

      {/* Registered Pass Quick Actions */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="text-xs text-gray-500">Registered Passes:</span>
        {REGISTERED_PASSES.map((item) => {
          const isInside = insidePassCodes.includes(item.code);
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => handleScanSubmit(item.code)}
              disabled={submitting}
              className={`btn btn-xs ${
                isInside ? "btn-warning" : "btn-outline"
              }`}
            >
              {item.label} ({isInside ? "Exit" : "Entry"})
            </button>
          );
        })}
      </div>

      {statusBanner && (
        <div className="mb-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium">
          {statusBanner}
        </div>
      )}

      {/* Recent Scan Activity Log */}
      <div className="border-t border-gray-100 pt-3">
        <p className="text-xs font-semibold text-gray-700 mb-2">
          Recent Entry / Exit Log ({logs.length})
        </p>

        {logs.length === 0 ? (
          <p className="text-xs text-gray-400">
            No entry or exit logs recorded yet. Scan a pass code above to log activity.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-gray-50 border border-gray-100"
              >
                <div>
                  <span className="font-semibold text-gray-800">
                    {entry.studentName}
                  </span>{" "}
                  <span className="text-gray-500">({entry.passCode})</span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] ${
                      entry.action === "entry"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {entry.action}
                  </span>
                  <span className="text-gray-400">
                    {formatTime(entry.timestamp)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LibraryPassScan;