import React, { useEffect, useState } from "react";
import {
  calculateDynamicBookFine,
  getDueReminderStatus,
} from "./utils/fineCalculator";

const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/borrow`
  : "http://localhost:5000/api/borrow";

const FineReminderPreview = () => {
  const getOffsetDate = (daysFromToday) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    return d.toISOString().split("T")[0];
  };

  const [dueDate, setDueDate] = useState(getOffsetDate(3));
  const [simDaysAhead, setSimDaysAhead] = useState(0);

  // Real backend borrow records state
  const [borrowRecords, setBorrowRecords] = useState([]);
  const [selectedBorrowId, setSelectedBorrowId] = useState("");
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [cronLoading, setCronLoading] = useState(false);
  const [returnLoading, setReturnLoading] = useState(false);
  const [backendBanner, setBackendBanner] = useState("");

  const fetchBorrowRecords = async () => {
    setLoadingRecords(true);
    try {
      const res = await fetch(API_BASE);
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setBorrowRecords(data);
      }
    } catch (err) {
      setBackendBanner("Backend borrow records load kora jayni.");
    } finally {
      setLoadingRecords(false);
    }
  };

  useEffect(() => {
    fetchBorrowRecords();
  }, []);

  const handleSelectRecord = (id) => {
    setSelectedBorrowId(id);
    setBackendBanner("");
    if (!id) return;

    const found = borrowRecords.find((item) => item._id === id);
    if (found && found.dueDate) {
      setDueDate(new Date(found.dueDate).toISOString().split("T")[0]);
      setSimDaysAhead(0);
    }
  };

  const handleRunBackendCron = async () => {
    setCronLoading(true);
    setBackendBanner("");
    try {
      const res = await fetch(`${API_BASE}/run-cron-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (res.ok) {
        setBackendBanner(
          `${data.message || "Cron executed"} (Reminders: ${
            data.remindersSentCount ?? 0
          }, Overdue Updated: ${data.overdueUpdatedCount ?? 0})`
        );
        await fetchBorrowRecords();
      } else {
        setBackendBanner(data.message || "Reminder check fail koreche.");
      }
    } catch (err) {
      setBackendBanner("Server-e connect kora jayni.");
    } finally {
      setCronLoading(false);
    }
  };

  const handleReturnBook = async () => {
    if (!selectedBorrowId) return;
    setReturnLoading(true);
    setBackendBanner("");
    try {
      const res = await fetch(`${API_BASE}/${selectedBorrowId}/return`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (res.ok) {
        setBackendBanner(data.message || "Book returned successfully.");
        await fetchBorrowRecords();
      } else {
        setBackendBanner(data.message || "Book return fail koreche.");
      }
    } catch (err) {
      setBackendBanner("Server-e connect kora jayni.");
    } finally {
      setReturnLoading(false);
    }
  };

  const selectedRecord = borrowRecords.find(
    (r) => r._id === selectedBorrowId
  );

  const simulatedNow = new Date();
  simulatedNow.setDate(simulatedNow.getDate() + simDaysAhead);

  const reminder = getDueReminderStatus(dueDate, simulatedNow);
  const fineInfo = calculateDynamicBookFine(dueDate, simulatedNow);

  return (
    <div className="bg-white p-5 rounded-xl shadow-md border border-gray-200 max-w-xl mx-auto mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 className="text-lg font-bold text-gray-800">
          Smart Reminder & Dynamic Fine Preview
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          {reminder.shouldSendReminder && (
            <span className="badge badge-warning text-xs font-semibold">
              2-3 Days Reminder Active
            </span>
          )}
          {fineInfo.fine > 0 && (
            <span className="badge badge-error text-white text-xs font-semibold">
              Fine: ৳{fineInfo.fine}
            </span>
          )}
        </div>
      </div>

      {/* Real Backend Borrow Record Selector */}
      <div className="mb-4 p-3 rounded-lg bg-gray-50 border border-gray-200">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label className="text-xs font-semibold text-gray-700">
            Database Borrow Record (
            {loadingRecords ? "Loading..." : borrowRecords.length})
          </label>
          <button
            type="button"
            onClick={handleRunBackendCron}
            disabled={cronLoading}
            className="btn btn-xs btn-primary"
          >
            {cronLoading ? "Checking..." : "Check Due Reminders"}
          </button>
        </div>

        <select
          value={selectedBorrowId}
          onChange={(e) => handleSelectRecord(e.target.value)}
          className="select select-bordered select-sm w-full"
        >
          <option value="">-- Select Borrow Record or Custom Date --</option>
          {borrowRecords.map((rec) => (
            <option key={rec._id} value={rec._id}>
              {rec.studentName} - {rec.book?.title || "Book"} ({rec.status} |
              Fine: ৳{rec.fineAmount ?? 0})
            </option>
          ))}
        </select>

        {selectedRecord && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-600">
              Status:{" "}
              <span className="font-semibold">{selectedRecord.status}</span> |
              DB Fine:{" "}
              <span className="font-semibold">
                ৳{selectedRecord.fineAmount ?? 0}
              </span>{" "}
              | Reminder Sent:{" "}
              <span className="font-semibold">
                {selectedRecord.reminderSent ? "Yes" : "No"}
              </span>
            </p>

            {selectedRecord.status !== "returned" && (
              <button
                type="button"
                onClick={handleReturnBook}
                disabled={returnLoading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {returnLoading ? "Returning..." : "Return Book"}
              </button>
            )}
          </div>
        )}

        {backendBanner && (
          <p className="mt-2 text-xs text-indigo-700 font-medium">
            {backendBanner}
          </p>
        )}
      </div>

      {/* Due Date Selector */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Book Due Date
        </label>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => {
            setSelectedBorrowId("");
            setDueDate(e.target.value);
          }}
          className="input input-bordered w-full max-w-xs"
        />
      </div>

      {/* Day Offset Preview Buttons */}
      <div className="mb-4">
        <p className="text-xs text-gray-500 mb-2">
          Due Schedule Preview (Day Offset: +{simDaysAhead} day(s)):
        </p>
        <div className="flex flex-wrap gap-2">
          {[0, 2, 5, 8, 12].map((dayOffset) => (
            <button
              key={dayOffset}
              type="button"
              onClick={() => setSimDaysAhead(dayOffset)}
              className={`btn btn-xs ${
                simDaysAhead === dayOffset ? "btn-primary" : "btn-outline"
              }`}
            >
              +{dayOffset}d
            </button>
          ))}
        </div>
      </div>

      {/* Reminder Message Box */}
      <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-900 mb-4">
        {reminder.message}
      </div>

      {/* Dynamic Fine Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div className="p-2.5 rounded-lg bg-gray-50 border">
          <div className="text-xs text-gray-500">Late Days</div>
          <div className="text-base font-bold text-gray-800">
            {fineInfo.totalLateDays}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-gray-50 border">
          <div className="text-xs text-gray-500">Off-Days Skip</div>
          <div className="text-base font-bold text-emerald-700">
            {fineInfo.offDaysExcluded}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-gray-50 border">
          <div className="text-xs text-gray-500">Chargeable</div>
          <div className="text-base font-bold text-gray-800">
            {fineInfo.chargeableDays}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
          <div className="text-xs text-red-600">Total Fine</div>
          <div className="text-base font-bold text-red-700">
            ৳{fineInfo.fine}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FineReminderPreview;