const mongoose = require('mongoose');

// Book Schema 
const bookSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    author: {
        type: String,
        required: true
    },
    category: {
        type: String
    },
    copies: {
        type: Number,
        default: 1
    },
    bookPrice: {
    type: Number,
    default: 0,
    },
    couponCost: {
    type: Number,
    default: 0,
    },
    createdAt: {
    type: Date,
    default: Date.now
    }
});
// Shelf Schema
const shelfSchema = new mongoose.Schema({
  code: { type: String, required: true },
  name: { type: String, required: true },
  category: { type: String, required: true },
  capacity: { type: String, required: true },
  booksCount: { type: Number, default: 0 },
  color: { type: String, required: true }
});

// Seat Schema
const seatSchema = new mongoose.Schema({
  seatNumber: { 
    type: String, 
    required: true, 
    unique: true 
  },
  status: { 
    type: String, 
    enum: ['Available', 'Booked', 'Maintenance'], 
    default: 'Available' 
  },
  bookedBy: { 
    type: String, 
    default: null 
  },
  bookedAt: { 
    type: Date, 
    default: null 
  }
}, { timestamps: true });

//Borrow Schema
const borrowSchema = new mongoose.Schema(
  {
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Book",
      required: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    studentEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    borrowedAt: {
      type: Date,
      default: Date.now,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    returnedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["borrowed", "returned", "overdue"],
      default: "borrowed",
    },
    reminderSent: {
      type: Boolean,
      default: false,
    },
    fineAmount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Student Schema
const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
      default: 'Computer Science',
    },
    readBooks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
      },
    ],
  },
  { timestamps: true }
);

// Models
const Book = mongoose.model('Book', bookSchema);
const Shelf = mongoose.model('Shelf', shelfSchema);
const Seat = mongoose.model('Seat', seatSchema);
const Borrow = mongoose.model("Borrow", borrowSchema);
const Student = mongoose.model('Student', studentSchema);

// Export both models
module.exports = { Book, Shelf, Seat, Borrow, Student };