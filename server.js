const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cron = require('node-cron');
require('dotenv').config();

//Book Model Import
const { Book, Shelf, Seat, Borrow } = require('./model');

const app  = express();
const PORT = process.env.PORT || 5000;

//Middleware
app.use(cors());
app.use(express.json());

//MongoDB Connection
const uri = "mongodb://localhost:27017/lipsphere"; //Local MongoDB database URL

mongoose.connect(uri)
   .then(() => {
    console.log("MonngoDB Connected Successfully!");
    seedShelves();
   })
   .catch((err) => console.log("Database connection error: ", err));
   
   //Basic Route
   app.get('/', (req, res) => {
    res.send("Libsphere Backend API is working smoothly!");
   });

   // 1. Notun boi add korar route (POST)
   app.post('/api/books', async (req, res) => {
    try {
     const { title, author, category, copies } = req.body;
    
    // Notun boi save 
    const newBook = new Book({ title, author, category, copies });
    const savedBook = await newBook.save();

    //  shelf-er booksCount increment
    const bookCopies = Number(copies) || 1;
    await Shelf.findOneAndUpdate(
      { category: { $regex: new RegExp(category, 'i') } },
      { $inc: { booksCount: bookCopies } },
      { new: true }
    );

    res.status(201).json(savedBook);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

   //2.Sob boi dekhar route (GET)
   app.get('/api/books', async (req,res) => {
    try{
        const books = await Book.find();
        res.status(200).json(books);
    }   catch (err) {
        res.status(500).json({ error: err.message });
    }
   });

   // AI Recommendation Endpoint
app.get('/api/books/recommendations', async (req, res) => {
  try {
    const { category } = req.query;
    let query = {};
    if (category) {
      query.category = { $regex: category, $options: 'i' };
    }
    // Fetch up to 3 recommended books from the database
    const recommendations = await Book.find(query).limit(3);
    res.json(recommendations);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch recommendations' });
  }
});

   //3. Specific ID diye single boi dekhar route (GET)
    app.get('/api/books/:id', async (req, res) => {
        try{
            const book = await Book.findById(req.params.id);
            if (!book) {
            return res.status(404).json({ message: "Book not found" });
            }
            res.status(200).json(book);
        }   catch (error) {
            res.status(500).json({ message: error.message });
        }
    });

    // 4. Update a book by ID (PUT)
    app.put('/api/books/:id', async (req, res) => {
        try {
         const updatedBook = await Book.findByIdAndUpdate(
             req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        if (!updatedBook) {
         return res.status(404).json({ message: "Book not found" });
        }
         res.status(200).json(updatedBook);
        } catch (error) {
        res.status(500).json({ message: error.message });
        }
    });

    // 5. Delete a book by ID (DELETE)
    app.delete('/api/books/:id', async (req, res) => {
     try {
        const deletedBook = await Book.findByIdAndDelete(req.params.id);
        if (!deletedBook) {
         return res.status(404).json({ message: "Book not found" });
        }
        res.status(200).json({ message: "Book deleted successfully" });
        } catch (error) {
       res.status(500).json({ message: error.message });
        }
    });

    // Get all shelves for Interactive Floor Map
    app.get('/api/shelves', async (req, res) => {
     try {
       const shelves = await Shelf.find();
       res.json(shelves);
     } catch (err) {
       res.status(500).json({ error: 'Failed to fetch shelves' });
     }
   });

    // 1. Sob seat dekhar route (GET)
    app.get('/api/seats', async (req, res) => {
      try {
       const seats = await Seat.find();
       res.status(200).json(seats);
    }  catch (err) {
       res.status(500).json({ error: err.message });
    }
  });

    // 2. Seat booking ba auto-creation route (POST)
    app.post('/api/seats/book', async (req, res) => {
      try {
       const { seatNumber, bookedBy } = req.body;

      // Find/create the seat dynamically
      let seat = await Seat.findOne({ seatNumber });
    
      if (!seat) {
        // Jodi seat na thake, tahole notun ready kore sathe sathe book kore dibe
        seat = new Seat({
          seatNumber,
          status: 'Booked',
          bookedBy: bookedBy || "Student",
          bookedAt: new Date()
        });
        await seat.save();
        return res.status(201).json({ message: "Seat created and successfully booked!", seat });
      }

      if (seat.status === 'Booked') {
        return res.status(400).json({ error: "Ei seat-ti already booked kora ache!" });
      }

      seat.status = 'Booked';
      seat.bookedBy = bookedBy || "Student";
      seat.bookedAt = new Date();
      await seat.save();

      res.status(200).json({ message: "Seat successfully booked!", seat });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

    // Auto-seed sample shelves if collection is empty
    const seedShelves = async () => {
     try {
      const count = await Shelf.countDocuments();
      if (count === 0) {
       await Shelf.insertMany([
        { code: "S-101", name: "Computer Science & AI", category: "Computer Science", capacity: "Full", booksCount: 42, color: "emerald" },
        { code: "S-102", name: "Algorithms & Data Structures", category: "Computer Science", capacity: "Available", booksCount: 18, color: "amber" },
        { code: "S-201", name: "Networking & Security", category: "Network Security", capacity: "Filling Fast", booksCount: 35, color: "indigo" },
        { code: "S-202", name: "Database Systems & MIS", category: "Database Systems", capacity: "Available", booksCount: 22, color: "emerald" },
        { code: "S-301", name: "Software Engineering & SQA", category: "Software Engineering", capacity: "Available", booksCount: 25, color: "amber" },
        { code: "S-302", name: "Graphics & Multimedia", category: "Computer Graphics", capacity: "Maintenance", booksCount: 5, color: "indigo" }
      ]);
      console.log("Sample shelves seeded successfully!");
    }
  } catch (err) {
    console.error("Error seeding shelves:", err);
  }
};

    // Auto-Cancel Cron Job: Proti 10 minute por por run hobe
    cron.schedule('*/10 * * * *', async () => {
      try {
       const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

       const expiredSeats = await Seat.updateMany(
         { 
           status: 'Booked', 
           bookedAt: { $lt: thirtyMinutesAgo } 
         },
         { 
           $set: { 
           status: 'Available', 
           bookedBy: null, 
           bookedAt: null 
           } 
         }
       );

       if (expiredSeats.modifiedCount > 0) {
         console.log(`Cron Job: ${expiredSeats.modifiedCount} ti expired seat auto-cancel kore 'Available' kora holo.`);
       }
     } catch (err) {
       console.error("Cron job error:", err.message);
     }
   });

    // Automated Reminder Cron Job: Due date-er 2-3 din age alert
    cron.schedule("0 9 * * *", async () => {
      try {
        const now = new Date();
        const twoDaysLater = new Date(now);
        twoDaysLater.setDate(now.getDate() + 2);
        twoDaysLater.setHours(0, 0, 0, 0);

        const threeDaysLater = new Date(now);
        threeDaysLater.setDate(now.getDate() + 3);
        threeDaysLater.setHours(23, 59, 59, 999);

      if (typeof Borrow !== "undefined") {
         const upcomingDueBooks = await Borrow.find({
           status: "borrowed",
           reminderSent: false,
           dueDate: { $gte: twoDaysLater, $lte: threeDaysLater },
         }).populate("book");

         for (const record of upcomingDueBooks) {
           const title = record.book?.title || record.bookTitle || "Book";
           console.log(
             `Reminder: "${title}" is due in 2-3 days for ${record.studentName || "Student"}.`
           );
           record.reminderSent = true;
           await record.save();
         }
       }
     } catch (err) {
       console.error("Reminder cron job error:", err.message);
     }
   });

    // Overdue & Dynamic Fine Cron Job: Protidin 09:00 AM-e overdue check ar fine update
    cron.schedule("0 9 * * *", async () => {
      try {
        const now = new Date();
        const isOffDay = (date) => {
          const day = date.getDay(); // 5 = Friday, 6 = Saturday
          return day === 5 || day === 6;
        };

        const calculateOverdueFine = (dueDate, currentDate) => {
          const start = new Date(dueDate);
          start.setHours(0, 0, 0, 0);
          const end = new Date(currentDate);
          end.setHours(0, 0, 0, 0);

          if (end <= start) return 0;

          let chargeableDays = 0;
          const cursor = new Date(start);
          cursor.setDate(cursor.getDate() + 1);

          while (cursor <= end) {
            if (!isOffDay(cursor)) {
              chargeableDays += 1;
            }
            cursor.setDate(cursor.getDate() + 1);
          }

          const firstTierDays = Math.min(chargeableDays, 3);
          const secondTierDays = Math.max(chargeableDays - 3, 0);
          return firstTierDays * 10 + secondTierDays * 20;
        };

        const overdueRecords = await Borrow.find({
          status: { $in: ["borrowed", "overdue"] },
          dueDate: { $lt: now },
        });

        for (const record of overdueRecords) {
          const fine = calculateOverdueFine(record.dueDate, now);
          record.status = "overdue";
          record.fineAmount = fine;
          await record.save();
        }

        if (overdueRecords.length > 0) {
          console.log(
            `Fine Cron Job: ${overdueRecords.length} overdue borrow record updated.`
          );
        }
      } catch (err) {
        console.error("Fine cron job error:", err.message);
      }
    });

    // 1. Create Borrow Record
app.post("/api/borrow", async (req, res) => {
  try {
    const { bookId, studentName, studentEmail, dueDate } = req.body;
    if (!bookId || !studentName || !studentEmail || !dueDate) {
      return res.status(400).json({ message: "bookId, studentName, studentEmail, and dueDate are required." });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ message: "Book not found." });
    }

    const newBorrow = await Borrow.create({
      book: book._id,
      studentName,
      studentEmail,
      dueDate: new Date(dueDate),
      status: "borrowed",
      reminderSent: false,
      fineAmount: 0,
    });

    const populatedBorrow = await newBorrow.populate("book");
    res.status(201).json({ message: "Book borrowed successfully.", borrow: populatedBorrow });
  } catch (err) {
    res.status(500).json({ message: "Error creating borrow record.", error: err.message });
  }
});

// 2. Get All Borrow Records
app.get("/api/borrow", async (req, res) => {
  try {
    const records = await Borrow.find().populate("book").sort({ createdAt: -1 });
    res.status(200).json(records);
  } catch (err) {
    res.status(500).json({ message: "Error fetching borrow records.", error: err.message });
  }
});

// 3. Return Borrowed Book
app.patch("/api/borrow/:id/return", async (req, res) => {
  try {
    const borrowRecord = await Borrow.findById(req.params.id).populate("book");
    if (!borrowRecord) {
      return res.status(404).json({ message: "Borrow record not found." });
    }

    borrowRecord.status = "returned";
    borrowRecord.returnedAt = new Date();
    await borrowRecord.save();

    res.status(200).json({ message: "Book returned successfully.", borrow: borrowRecord });
  } catch (err) {
    res.status(500).json({ message: "Error returning book.", error: err.message });
  }
});

// 4. Manual Test Trigger (Reminder + Fine Check)
app.post("/api/borrow/run-cron-test", async (req, res) => {
  try {
    const now = new Date();
    const twoDaysLater = new Date(now);
    twoDaysLater.setDate(now.getDate() + 2);
    twoDaysLater.setHours(0, 0, 0, 0);

    const threeDaysLater = new Date(now);
    threeDaysLater.setDate(now.getDate() + 3);
    threeDaysLater.setHours(23, 59, 59, 999);

    const upcomingDueBooks = await Borrow.find({
      status: "borrowed",
      reminderSent: false,
      dueDate: { $gte: twoDaysLater, $lte: threeDaysLater },
    }).populate("book");

    const reminders = [];
    for (const record of upcomingDueBooks) {
      const title = record.book?.title || record.bookTitle || "Book";
      const msg = `Reminder: "${title}" is due in 2-3 days for ${record.studentName || "Student"}.`;
      console.log(msg);
      reminders.push(msg);
      record.reminderSent = true;
      await record.save();
    }

    const isOffDay = (date) => {
      const day = date.getDay();
      return day === 5 || day === 6;
    };

    const calculateOverdueFine = (dueDate, currentDate) => {
      const start = new Date(dueDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(currentDate);
      end.setHours(0, 0, 0, 0);
      if (end <= start) return 0;

      let chargeableDays = 0;
      const cursor = new Date(start);
      cursor.setDate(cursor.getDate() + 1);

      while (cursor <= end) {
        if (!isOffDay(cursor)) chargeableDays += 1;
        cursor.setDate(cursor.getDate() + 1);
      }

      const firstTierDays = Math.min(chargeableDays, 3);
      const secondTierDays = Math.max(chargeableDays - 3, 0);
      return firstTierDays * 10 + secondTierDays * 20;
    };

    const overdueRecords = await Borrow.find({
      status: { $in: ["borrowed", "overdue"] },
      dueDate: { $lt: now },
    });

    for (const record of overdueRecords) {
      record.status = "overdue";
      record.fineAmount = calculateOverdueFine(record.dueDate, now);
      await record.save();
    }

    res.status(200).json({
      message: "Cron test executed successfully.",
      remindersSentCount: reminders.length,
      reminders,
      overdueUpdatedCount: overdueRecords.length,
    });
  } catch (err) {
    res.status(500).json({ message: "Error running cron test.", error: err.message });
  }
});

    // Manual Cancel Booking Route (by seatNumber)
    app.patch('/api/seats/cancel/:seatNum', async (req, res) => {
      try {
        const seat = await Seat.findOneAndUpdate(
          { seatNumber: req.params.seatNum },
          { status: 'Available', bookedBy: null, bookedAt: null },
          { new: true }
        );
        if (!seat) {
          return res.status(404).json({ message: 'Seat not found' });
        }
        res.json({ message: 'Booking cancelled successfully', seat });
      } catch (err) {
        res.status(500).json({ message: 'Error cancelling seat', error: err.message });
      }
    });

    // Library Entry / Exit Scan State & Logs
    const LIBRARY_PASSES = {
      "LIB-001": { studentName: "Dipa", studentId: "CSE-01", passCode: "LIB-001" },
      "LIB-002": { studentName: "Rafi", studentId: "CSE-02", passCode: "LIB-002" },
      "LIB-003": { studentName: "Nadia", studentId: "CSE-03", passCode: "LIB-003" },
    };

    const insideStudents = new Set();
    const scanLogs = [];

    app.get("/api/scan/logs", (req, res) => {
      res.status(200).json({
        insideCount: insideStudents.size,
        insidePassCodes: Array.from(insideStudents),
        logs: scanLogs.slice(0, 20),
      });
    });

    app.post("/api/scan", (req, res) => {
      try {
        const rawCode = (req.body?.passCode || req.body?.studentId || "").trim().toUpperCase();

        if (!rawCode) {
          return res.status(400).json({ message: "Pass code ba Student ID din." });
        }

        const matchedPass =
          LIBRARY_PASSES[rawCode] ||
          Object.values(LIBRARY_PASSES).find(
            (p) => p.studentId.toUpperCase() === rawCode
          ) || {
            studentName: `Student (${rawCode})`,
            studentId: rawCode,
            passCode: rawCode,
          };

        const isCurrentlyInside = insideStudents.has(matchedPass.passCode);
        const action = isCurrentlyInside ? "exit" : "entry";

        if (isCurrentlyInside) {
          insideStudents.delete(matchedPass.passCode);
        } else {
          insideStudents.add(matchedPass.passCode);
        }

        const newLog = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          passCode: matchedPass.passCode,
          studentId: matchedPass.studentId,
          studentName: matchedPass.studentName,
          action,
          timestamp: new Date().toISOString(),
        };

        scanLogs.unshift(newLog);

        res.status(200).json({
          message:
            action === "entry"
              ? `${matchedPass.studentName} (${matchedPass.passCode}) library-te entry korechen.`
              : `${matchedPass.studentName} (${matchedPass.passCode}) library theke exit korechen.`,
          log: newLog,
          insideCount: insideStudents.size,
          insidePassCodes: Array.from(insideStudents),
          logs: scanLogs.slice(0, 20),
        });
      } catch (err) {
        console.error("Scan error:", err);
        res.status(500).json({ message: "Scan process kora jayni." });
      }
    });

    // Demo /Testing Reset Route (Does not alter model schemas)
    const INITIAL_SHELF_COUNTS = {
      "S-101": 46,
      "S-102": 18,
      "S-201": 37,
      "S-202": 22,
      "S-301": 25,
      "S-302": 6,
    };

    app.post("/api/demo/reset", async (req, res) => {
      try {
        // 1. Clean duplicate books by title (keep 1 per subject/title)
        if (typeof Book !== "undefined") {
          const allBooks = await Book.find({});
          const seenTitles = new Set();
          const duplicateIds = [];

          for (const b of allBooks) {
            const key = (b.title || "").trim().toLowerCase();
            if (!key) continue;
            if (seenTitles.has(key)) {
              duplicateIds.push(b._id);
            } else {
              seenTitles.add(key);
            }
          }

          if (duplicateIds.length > 0) {
            await Book.deleteMany({ _id: { $in: duplicateIds } });
          }
        }

        // 2. Reset Borrow records to fresh borrowed & overdue demo state
        if (typeof Borrow !== "undefined") {
          const borrows = await Borrow.find({});
          const now = new Date();

          for (let i = 0; i < borrows.length; i++) {
            const rec = borrows[i];
            if (i % 2 === 0) {
              // Fresh overdue record
              const pastDue = new Date(now);
              pastDue.setDate(now.getDate() - 4);
              rec.status = "overdue";
              rec.dueDate = pastDue;
              rec.reminderSent = false;
              if (typeof calculateOverdueFine === "function") {
                rec.fineAmount = calculateOverdueFine(pastDue, now);
              } else {
                rec.fineAmount = 40;
              }
            } else {
              // Fresh borrowed record (due in 2 days)
              const futureDue = new Date(now);
              futureDue.setDate(now.getDate() + 2);
              rec.status = "borrowed";
              rec.dueDate = futureDue;
              rec.fineAmount = 0;
              rec.reminderSent = false;
            }
            await rec.save();
          }
        }

        // 3. Clear Student Pass Entry / Exit scan state & logs
        if (typeof insideStudents !== "undefined") {
          insideStudents.clear();
        }
        if (typeof scanLogs !== "undefined") {
          scanLogs.length = 0;
        }

        // 4. Reset Shelf storedBooks to initial baseline values
        if (typeof Shelf !== "undefined") {
          const shelves = await Shelf.find({});
          for (const s of shelves) {
            const code = (s.shelfCode || s.code || s.name || "").trim();
            if (INITIAL_SHELF_COUNTS[code] !== undefined) {
              s.storedBooks = INITIAL_SHELF_COUNTS[code];
            } else if (typeof s.storedBooks === "number") {
              s.storedBooks = Math.min(s.storedBooks, s.capacity || s.storedBooks);
            }
            await s.save();
          }
        }

        res.status(200).json({
          message: "Demo data fresh initial state-e reset hoyeche.",
          insideCount: typeof insideStudents !== "undefined" ? insideStudents.size : 0,
          logs: [],
        });
      } catch (err) {
        console.error("Demo reset error:", err);
        res.status(500).json({ message: "Demo reset korte somossa hoyeche.", error: err.message });
      }
    });

    //Server listen part
    app.listen(PORT, () =>{
    console.log(`Server is running on port ${PORT}`);
    });
