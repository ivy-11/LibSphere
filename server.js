import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// -------------------------------
// 1. In-Memory Data Store
// -------------------------------
let memberCounter = 1001;
let borrowCounter = 1;
let alertCounter = 1;

const members = [
  {
    id: 'm-1',
    regNumber: 'LIB-2026-1001',
    name: 'Sample Member',
    email: process.env.EMAIL_USER || 'sample@example.com',
    phone: '01700000000',
    studentId: 'CSE-101',
    password: '1234',
    balance: 20,
  },
];

const books = [
  {
    id: 'b-1',
    title: 'Clean Code',
    author: 'Robert C. Martin',
    couponCost: 50,
    copies: 3,
    defaultDays: 7,
  },
  {
    id: 'b-2',
    title: 'Operating System Concepts',
    author: 'Silberschatz',
    couponCost: 60,
    copies: 4,
    defaultDays: 7,
  },
  {
    id: 'b-3',
    title: 'Database System Concepts',
    author: 'Korth',
    couponCost: 80,
    copies: 2,
    defaultDays: 14,
  },
];

const borrows = [];
const alerts = [];

const FINE_PER_DAY = 5; // নির্ধারিত দিনের পর প্রতি দিনে ফাইন

// -------------------------------
// 2. Nodemailer Transporter
// -------------------------------
const hasEmailConfig = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

const transporter = hasEmailConfig
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    })
  : null;

async function sendNotificationEmail(to, subject, text) {
  if (!transporter || !to || !to.includes('@')) {
    return false;
  }
  try {
    await transporter.sendMail({
      from: `"LibSphere" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
    });
    return true;
  } catch (err) {
    console.error('Email send failed:', err.message);
    return false;
  }
}

function addAlert({ regNumber, type, message, trxId = null, emailSent = false }) {
  const entry = {
    id: `al-${alertCounter++}`,
    regNumber: regNumber || 'SYSTEM',
    type,
    message,
    trxId,
    emailSent,
    createdAt: new Date().toISOString(),
  };
  alerts.unshift(entry);
  return entry;
}

// -------------------------------
// 3. Initial State Endpoint
// -------------------------------
app.get('/api/state', (req, res) => {
  res.json({
    members,
    books,
    borrows,
    alerts,
    finePerDay: FINE_PER_DAY,
  });
});

// -------------------------------
// 4. Member Registration & Lookup
// -------------------------------
app.post('/api/members/register', (req, res) => {
  const { name, email, phone, studentId, password, initialBalance } = req.body;

  if (!name || !email || !phone || !studentId || !password) {
    return res.status(400).json({
      message: 'নাম, ইমেইল, মোবাইল নম্বর, স্টুডেন্ট আইডি এবং পাসওয়ার্ড আবশ্যক।',
    });
  }

  const regNumber = `LIB-2026-${memberCounter++}`;
  const startBalance = Number.isFinite(Number(initialBalance))
    ? Math.max(0, Number(initialBalance))
    : 20;

  const newMember = {
    id: `m-${Date.now()}`,
    regNumber,
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    studentId: studentId.trim(),
    password,
    balance: startBalance,
  };

  members.push(newMember);

  const alert = addAlert({
    regNumber,
    type: 'REGISTRATION',
    message: `নতুন অ্যাকাউন্ট তৈরি হয়েছে (${newMember.name}, Reg: ${regNumber})। প্রাথমিক ব্যালেন্স: ${startBalance}।`,
  });

  res.status(201).json({
    message: `অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে! আপনার Registration Number: ${regNumber}`,
    member: newMember,
    alert,
  });
});

app.get('/api/members/:regNumber', (req, res) => {
  const regNo = req.params.regNumber.trim().toUpperCase();
  const member = members.find((m) => m.regNumber.toUpperCase() === regNo);

  if (!member) {
    return res.status(404).json({
      message: 'এই Registration Number দিয়ে কোনো মেম্বার পাওয়া যায়নি।',
    });
  }

  res.json({ member });
});

// -------------------------------
// 5. Mobile Payment Recharge (bKash / Nagad)
// -------------------------------
app.post('/api/members/:memberId/recharge', async (req, res) => {
  const { memberId } = req.params;
  const { provider = 'bKash', amount, accountNumber } = req.body;

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ message: 'সঠিক রিচার্জ পরিমাণ দিন।' });
  }

  const member = members.find((m) => m.id === memberId || m.regNumber === memberId);
  if (!member) {
    return res.status(404).json({ message: 'মেম্বার খুঁজে পাওয়া যায়নি।' });
  }

  const prefix = provider === 'Nagad' ? 'NG' : 'BK';
  const trxId = `${prefix}${Math.floor(10000000 + Math.random() * 90000000)}`;

  member.balance += numericAmount;

  const emailSent = await sendNotificationEmail(
    member.email,
    `LibSphere ${provider} Recharge Successful (${trxId})`,
    `Hello ${member.name},\n\nYour ${provider} recharge of ${numericAmount} is successful.\nTrxID: ${trxId}\nRegistration Number: ${member.regNumber}\nUpdated Balance: ${member.balance}\n\nRegards,\nLibSphere`
  );

  const alert = addAlert({
    regNumber: member.regNumber,
    type: 'RECHARGE',
    message: `${provider} এর মাধ্যমে ${numericAmount} রিচার্জ সফল হয়েছে। নতুন ব্যালেন্স: ${member.balance}।`,
    trxId,
    emailSent,
  });

  res.json({
    message: `রিচার্জ সফল হয়েছে! TrxID: ${trxId}`,
    trxId,
    member,
    alert,
  });
});

// -------------------------------
// 6. Book Borrow (Balance & Copy Check)
// -------------------------------
app.post('/api/borrows', async (req, res) => {
  const { regNumber, bookId, days } = req.body;

  if (!regNumber || !bookId) {
    return res.status(400).json({
      message: 'Registration Number এবং বই নির্বাচন করুন।',
    });
  }

  const normalizedReg = regNumber.trim().toUpperCase();
  const member = members.find((m) => m.regNumber.toUpperCase() === normalizedReg);
  if (!member) {
    return res.status(404).json({
      message: 'সঠিক Registration Number দিন। এই নম্বরে কোনো অ্যাকাউন্ট নেই।',
    });
  }

  const book = books.find((b) => b.id === bookId);
  if (!book) {
    return res.status(404).json({ message: 'বইটি খুঁজে পাওয়া যায়নি।' });
  }

  if (book.copies <= 0) {
    return res.status(400).json({
      message: `"${book.title}" বইটির কোনো কপি বর্তমানে অবশিষ্ট নেই।`,
    });
  }

  if (member.balance < book.couponCost) {
    const shortage = book.couponCost - member.balance;
    const msg = `আপনার পর্যাপ্ত টাকা/কুপন নেই, রিচার্জ করুন। "${book.title}" বই নিতে আরও ${shortage} প্রয়োজন (বর্তমান ব্যালেন্স: ${member.balance}, প্রয়োজন: ${book.couponCost})।`;

    const emailSent = await sendNotificationEmail(
      member.email,
      `LibSphere Low Balance Alert — Recharge ${shortage} Needed`,
      `Hello ${member.name},\n\nYou tried to borrow "${book.title}" (Cost: ${book.couponCost}), but your current balance is ${member.balance}.\nPlease recharge at least ${shortage} to continue.\n\nRegards,\nLibSphere`
    );

    const alert = addAlert({
      regNumber: member.regNumber,
      type: 'LOW_BALANCE',
      message: msg,
      emailSent,
    });

    return res.status(400).json({
      code: 'INSUFFICIENT_BALANCE',
      message: msg,
      shortage,
      requiredCost: book.couponCost,
      currentBalance: member.balance,
      member,
      alert,
    });
  }

  const borrowDays = Number.isFinite(Number(days)) && Number(days) > 0
    ? Math.floor(Number(days))
    : book.defaultDays;

  member.balance -= book.couponCost;
  book.copies -= 1;

  const borrowedAt = new Date();
  const dueDate = new Date(borrowedAt.getTime() + borrowDays * 24 * 60 * 60 * 1000);

  const record = {
    id: `br-${borrowCounter++}`,
    regNumber: member.regNumber,
    memberName: member.name,
    bookId: book.id,
    bookTitle: book.title,
    couponCost: book.couponCost,
    days: borrowDays,
    borrowedAt: borrowedAt.toISOString(),
    dueDate: dueDate.toISOString(),
    returnedAt: null,
    fine: 0,
    status: 'ACTIVE',
  };

  borrows.unshift(record);

  const alert = addAlert({
    regNumber: member.regNumber,
    type: 'BORROW',
    message: `"${book.title}" বইটি ${borrowDays} দিনের জন্য নেওয়া হয়েছে। বাকি ব্যালেন্স: ${member.balance}।`,
  });

  res.status(201).json({
    message: `"${book.title}" বইটি সফলভাবে রেজিস্টার/borrow করা হয়েছে (${borrowDays} দিনের জন্য)।`,
    borrow: record,
    member,
    book,
    alert,
  });
});

// -------------------------------
// 7. Book Return & Fine Calculation
// -------------------------------
app.post('/api/borrows/:borrowId/return', (req, res) => {
  const { borrowId } = req.params;
  const record = borrows.find((b) => b.id === borrowId);

  if (!record) {
    return res.status(404).json({ message: 'Borrow রেকর্ড পাওয়া যায়নি।' });
  }

  if (record.status === 'RETURNED') {
    return res.status(400).json({ message: 'এই বইটি ইতিমধ্যে রিটার্ন করা হয়েছে।' });
  }

  const now = new Date();
  const due = new Date(record.dueDate);
  const diffMs = now.getTime() - due.getTime();
  const lateDays = diffMs > 0 ? Math.ceil(diffMs / (24 * 60 * 60 * 1000)) : 0;
  const fine = lateDays * FINE_PER_DAY;

  record.returnedAt = now.toISOString();
  record.fine = fine;
  record.status = 'RETURNED';

  const book = books.find((b) => b.id === record.bookId);
  if (book) {
    book.copies += 1;
  }

  const alert = addAlert({
    regNumber: record.regNumber,
    type: fine > 0 ? 'RETURN_FINE' : 'RETURN',
    message:
      fine > 0
        ? `"${record.bookTitle}" বইটি ${lateDays} দিন দেরিতে রিটার্ন করা হয়েছে। ফাইন: ${fine}।`
        : `"${record.bookTitle}" বইটি সময়মতো রিটার্ন করা হয়েছে। কোনো ফাইন নেই।`,
  });

  res.json({
    message:
      fine > 0
        ? `বই রিটার্ন হয়েছে। ${lateDays} দিন বিলম্বের জন্য ফাইন: ${fine}।`
        : 'বইটি সফলভাবে রিটার্ন করা হয়েছে।',
    borrow: record,
    book,
    alert,
  });
});

app.listen(PORT, () => {
  console.log(`LibSphere server running on http://localhost:${PORT}`);
});