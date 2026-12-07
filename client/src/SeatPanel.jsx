import React, { useState, useEffect } from "react";

const SEATS_API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/seats`
  : "http://localhost:5000/api/seats";

const SeatPanel = () => {
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState("Dipa");

  // 1. Server theke seats data load kora (GET API)
  const fetchSeats = async () => {
    try {
      const res = await fetch(SEATS_API_BASE);
      const data = await res.json();
      setSeats(Array.isArray(data) ? data : []);
      setLoading(false);
    } catch (err) {
      console.error("Error fetching seats:", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeats();
  }, []);

  // 2. Seat Booking Function (POST API)
  const handleBookSeat = async (seatNumber) => {
    const trimmedName = studentName.trim();
    if (!trimmedName) {
      alert("Seat book korar age student-er nam din.");
      return;
    }

    try {
      const res = await fetch(`${SEATS_API_BASE}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seatNumber, bookedBy: trimmedName }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message);
        fetchSeats();
      } else {
        alert(data.error || data.message || "Seat book kora jayni.");
      }
    } catch (err) {
      console.error("Booking error:", err);
    }
  };

  // 3. Cancel Booking Function (PATCH API)
  const handleCancelBooking = async (seatNum) => {
    try {
      const res = await fetch(`${SEATS_API_BASE}/cancel/${seatNum}`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message);
        fetchSeats();
      } else {
        alert(data.error || data.message || "Booking cancel kora jayni.");
      }
    } catch (err) {
      console.error("Cancel error:", err);
    }
  };

  if (loading) {
    return <p className="text-center p-4">Loading seats...</p>;
  }

  // Library reading room seats
  const seatList = ["A1", "A2", "A3", "B1", "B2", "B3"];

  return (
    <div className="p-6 max-w-xl mx-auto bg-white rounded-xl shadow-md my-4">
      <h2 className="text-2xl font-bold mb-4 text-center">
        Library Seat Management
      </h2>

      {/* Student Name Input Field */}
      <div className="mb-4 flex items-center justify-center gap-2">
        <label className="font-semibold text-gray-700">Student Name:</label>
        <input
          type="text"
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
          placeholder="Enter student name"
          className="border px-3 py-1 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>

      <div className="grid grid-cols-3 gap-4">
        {seatList.map((seatNum) => {
          const foundSeat = seats.find((s) => s.seatNumber === seatNum);
          const isBooked = foundSeat && foundSeat.status === "Booked";

          return (
            <div
              key={seatNum}
              className={`p-4 rounded-lg text-white transition-all ${
                isBooked ? "bg-red-500" : "bg-green-500"
              }`}
            >
              <div className="font-bold text-lg">Seat {seatNum}</div>
              <div className="text-sm mt-1">
                {isBooked
                  ? `Booked by: ${foundSeat.bookedBy || studentName}`
                  : "Available"}
              </div>

              {isBooked ? (
                <button
                  type="button"
                  onClick={() => handleCancelBooking(seatNum)}
                  className="mt-3 w-full bg-white text-red-600 font-semibold py-1 px-2 rounded hover:bg-gray-100 text-sm"
                >
                  Cancel Booking
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBookSeat(seatNum)}
                  className="mt-3 w-full bg-white text-green-600 font-semibold py-1 px-2 rounded hover:bg-gray-100 text-sm"
                >
                  Book Seat
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SeatPanel;