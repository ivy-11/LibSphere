import { useEffect, useState } from 'react';

const API_BASE = 'https://libsphere-1.onrender.com';

export default function App() {
  const [members, setMembers] = useState([]);
  const [books, setBooks] = useState([]);
  const [borrows, setBorrows] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [finePerDay, setFinePerDay] = useState(5);

  const [activeRegNumber, setActiveRegNumber] = useState('LIB-2026-1001');
  const [selectedBookId, setSelectedBookId] = useState('b-1');
  const [borrowDays, setBorrowDays] = useState(7);

  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    phone: '',
    studentId: '',
    password: '',
    initialBalance: 20,
  });

  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(false);

  const [paymentModal, setPaymentModal] = useState({
    open: false,
    provider: 'bKash',
    amount: 50,
    accountNumber: '',
    pin: '',
    submitting: false,
  });

  const activeMember =
    members.find(
      (m) => m.regNumber.toUpperCase() === activeRegNumber.trim().toUpperCase()
    ) || null;

  const selectedBook = books.find((b) => b.id === selectedBookId) || null;

  async function loadInitialState() {
    try {
      const res = await fetch(`${API_BASE}/api/state`);
      if (!res.ok) return;
      const data = await res.json();
      setMembers(data.members || []);
      setBooks(data.books || []);
      setBorrows(data.borrows || []);
      setAlerts(data.alerts || []);
      if (data.finePerDay) setFinePerDay(data.finePerDay);
      if (data.books?.length && !data.books.some((b) => b.id === selectedBookId)) {
        setSelectedBookId(data.books[0].id);
        setBorrowDays(data.books[0].defaultDays || 7);
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: 'ব্যাকএন্ড সার্ভার (localhost:5000) এর সাথে সংযোগ করা যাচ্ছে না। server.js চালু আছে কি না দেখুন।',
        suggestedRecharge: null,
      });
    }
  }

  useEffect(() => {
    loadInitialState();
  }, []);

  function handleBookSelect(bookId) {
    setSelectedBookId(bookId);
    const found = books.find((b) => b.id === bookId);
    if (found?.defaultDays) {
      setBorrowDays(found.defaultDays);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    setBanner(null);

    try {
      const res = await fetch(`${API_BASE}/api/members/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm),
      });
      const data = await res.json();

      if (!res.ok) {
        setBanner({
          type: 'error',
          text: data.message || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।',
          suggestedRecharge: null,
        });
        return;
      }

      setMembers((prev) => [...prev, data.member]);
      if (data.alert) setAlerts((prev) => [data.alert, ...prev]);
      setActiveRegNumber(data.member.regNumber);
      setRegForm({
        name: '',
        email: '',
        phone: '',
        studentId: '',
        password: '',
        initialBalance: 20,
      });

      setBanner({
        type: 'success',
        text: `${data.message} | প্রাথমিক ব্যালেন্স: ${data.member.balance}`,
        suggestedRecharge: null,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: 'রেজিস্ট্রেশনের সময় নেটওয়ার্ক সমস্যা হয়েছে।',
        suggestedRecharge: null,
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckMember() {
    const cleanReg = activeRegNumber.trim();
    if (!cleanReg) {
      setBanner({
        type: 'error',
        text: 'আগে Registration Number লিখুন।',
        suggestedRecharge: null,
      });
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/members/${encodeURIComponent(cleanReg)}`);
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: 'error',
          text: data.message || 'মেম্বার খুঁজে পাওয়া যায়নি।',
          suggestedRecharge: null,
        });
        return;
      }

      setMembers((prev) => {
        const exists = prev.some((m) => m.id === data.member.id);
        return exists
          ? prev.map((m) => (m.id === data.member.id ? data.member : m))
          : [...prev, data.member];
      });

      setBanner({
        type: 'info',
        text: `${data.member.name} (${data.member.regNumber}) — বর্তমান ব্যালেন্স: ${data.member.balance}`,
        suggestedRecharge: null,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: 'ব্যালেন্স চেক করতে সমস্যা হয়েছে।',
        suggestedRecharge: null,
      });
    }
  }

  function openPaymentModal(amountToRecharge = 50, provider = 'bKash') {
    if (!activeMember) {
      setBanner({
        type: 'error',
        text: 'রিচার্জ করার আগে সঠিক Registration Number দিয়ে মেম্বার নির্বাচন করুন।',
        suggestedRecharge: null,
      });
      return;
    }

    setPaymentModal({
      open: true,
      provider,
      amount: Math.max(10, Number(amountToRecharge) || 50),
      accountNumber: activeMember.phone || '',
      pin: '',
      submitting: false,
    });
  }

  async function handleConfirmPayment(e) {
    e.preventDefault();
    if (!activeMember) return;

    setPaymentModal((prev) => ({ ...prev, submitting: true }));

    try {
      const res = await fetch(`${API_BASE}/api/members/${activeMember.id}/recharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: paymentModal.provider,
          amount: Number(paymentModal.amount),
          accountNumber: paymentModal.accountNumber,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setBanner({
          type: 'error',
          text: data.message || 'রিচার্জ সম্পন্ন করা যায়নি।',
          suggestedRecharge: paymentModal.amount,
        });
        setPaymentModal((prev) => ({ ...prev, submitting: false }));
        return;
      }

      setMembers((prev) =>
        prev.map((m) => (m.id === data.member.id ? data.member : m))
      );
      if (data.alert) {
        setAlerts((prev) => [data.alert, ...prev]);
      }

      setPaymentModal({
        open: false,
        provider: 'bKash',
        amount: 50,
        accountNumber: '',
        pin: '',
        submitting: false,
      });

      setBanner({
        type: 'success',
        text: `${data.message} নতুন ব্যালেন্স: ${data.member.balance}${
          data.alert?.emailSent ? ' (ইমেইল পাঠানো হয়েছে)' : ''
        }`,
        suggestedRecharge: null,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: 'পেমেন্ট প্রসেস করার সময় সমস্যা হয়েছে।',
        suggestedRecharge: paymentModal.amount,
      });
      setPaymentModal((prev) => ({ ...prev, submitting: false }));
    }
  }

  async function handleBorrowBook(e) {
    e.preventDefault();
    setLoading(true);
    setBanner(null);

    try {
      const res = await fetch(`${API_BASE}/api/borrows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          regNumber: activeRegNumber,
          bookId: selectedBookId,
          days: Number(borrowDays),
        }),
      });
      const data = await res.json();

      if (data.alert) {
        setAlerts((prev) => [data.alert, ...prev]);
      }

      if (!res.ok) {
        if (data.member) {
          setMembers((prev) =>
            prev.map((m) => (m.id === data.member.id ? data.member : m))
          );
        }

        setBanner({
          type: 'warning',
          text: data.message || 'আপনার পর্যাপ্ত টাকা/কুপন নেই, রিচার্জ করুন।',
          suggestedRecharge: data.shortage || 50,
        });
        return;
      }

      if (data.member) {
        setMembers((prev) =>
          prev.map((m) => (m.id === data.member.id ? data.member : m))
        );
      }
      if (data.book) {
        setBooks((prev) =>
          prev.map((b) => (b.id === data.book.id ? data.book : b))
        );
      }
      if (data.borrow) {
        setBorrows((prev) => [data.borrow, ...prev]);
      }

      setBanner({
        type: 'success',
        text: `${data.message} অবশিষ্ট ব্যালেন্স: ${data.member.balance}`,
        suggestedRecharge: null,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: 'বই বরো করার সময় নেটওয়ার্ক সমস্যা হয়েছে।',
        suggestedRecharge: null,
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleReturnBook(borrowId) {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/borrows/${borrowId}/return`, {
        method: 'POST',
      });
      const data = await res.json();

      if (!res.ok) {
        setBanner({
          type: 'error',
          text: data.message || 'বই রিটার্ন করা যায়নি।',
          suggestedRecharge: null,
        });
        return;
      }

      setBorrows((prev) =>
        prev.map((br) => (br.id === data.borrow.id ? data.borrow : br))
      );
      if (data.book) {
        setBooks((prev) =>
          prev.map((b) => (b.id === data.book.id ? data.book : b))
        );
      }
      if (data.alert) {
        setAlerts((prev) => [data.alert, ...prev]);
      }

      setBanner({
        type: data.borrow.fine > 0 ? 'warning' : 'success',
        text: data.message,
        suggestedRecharge: null,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: 'রিটার্ন প্রসেস করতে সমস্যা হয়েছে।',
        suggestedRecharge: null,
      });
    } finally {
      setLoading(false);
    }
  }

  const shortagePreview =
    activeMember && selectedBook && activeMember.balance < selectedBook.couponCost
      ? selectedBook.couponCost - activeMember.balance
      : 0;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              LibSphere Coupon & Borrow System
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              LibSphere Member & Book Circulation
            </h1>
            <p className="text-sm text-slate-500">
              রেজিস্ট্রেশন নম্বর দিয়ে অ্যাকাউন্ট যাচাই, কুপন ব্যালেন্স চেক, bKash/Nagad রিচার্জ ও ফাইনসহ বুক রিটার্ন
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => openPaymentModal(50, 'bKash')}
              className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold cursor-pointer"
            >
              Recharge (bKash / Nagad)
            </button>
            <button
              type="button"
              onClick={loadInitialState}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold cursor-pointer"
            >
              Refresh
            </button>
          </div>
        </header>

        {/* Notification / Alert Banner */}
        {banner && (
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : banner.type === 'warning'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : banner.type === 'info'
                ? 'bg-blue-50 border-blue-300 text-blue-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            <div className="text-sm font-medium">{banner.text}</div>
            <div className="flex items-center gap-2 shrink-0">
              {banner.suggestedRecharge && (
                <button
                  type="button"
                  onClick={() => openPaymentModal(banner.suggestedRecharge, 'bKash')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  Recharge +{banner.suggestedRecharge}
                </button>
              )}
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold opacity-75 hover:opacity-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Step 1 & Step 2 Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Member Registration */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              1. নতুন মেম্বার রেজিস্ট্রেশন
            </h2>
            <p className="text-xs text-slate-500">
              তথ্য দিয়ে অ্যাকাউন্ট তৈরি করলে স্বয়ংক্রিয়ভাবে একটি Registration Number তৈরি হবে।
            </p>

            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ayesha Rahman"
                    value={regForm.name}
                    onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. name@example.com"
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 017XXXXXXXX"
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Student / Member ID
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CSE-101 or STU-202"
                    value={regForm.studentId}
                    onChange={(e) => setRegForm({ ...regForm, studentId: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Enter password"
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Initial Coupon Balance
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={regForm.initialBalance}
                    onChange={(e) =>
                      setRegForm({ ...regForm, initialBalance: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                Create Account & Get Registration Number
              </button>
            </form>
          </section>

          {/* 2. Book Borrow with Registration Number & Balance Guard */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              2. Registration Number দিয়ে Book Borrow
            </h2>
            <p className="text-xs text-slate-500">
              রেজিস্ট্রেশন নম্বর ও বই নির্বাচন করুন। ব্যালেন্স কম থাকলে রিচার্জ করার নোটিফিকেশন ও বাটন আসবে।
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Registration Number
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={activeRegNumber}
                  onChange={(e) => setActiveRegNumber(e.target.value)}
                  placeholder="e.g. LIB-2026-1001"
                  className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono uppercase"
                />
                <button
                  type="button"
                  onClick={handleCheckMember}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  Check
                </button>
              </div>

              {members.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveRegNumber(m.regNumber)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                        activeMember?.id === m.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {m.regNumber} ({m.balance})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Active Member Balance Card */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between">
              {activeMember ? (
                <>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {activeMember.name}{' '}
                      <span className="text-xs font-mono text-blue-600">
                        ({activeMember.regNumber})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">{activeMember.email}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Current Balance</p>
                    <p className="text-lg font-extrabold text-blue-700">
                      {activeMember.balance} Coupons
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-rose-600 font-medium">
                  এই Registration Number-এর কোনো মেম্বার পাওয়া যায়নি।
                </p>
              )}
            </div>

            <form onSubmit={handleBorrowBook} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Book
                  </label>
                  <select
                    value={selectedBookId}
                    onChange={(e) => handleBookSelect(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    {books.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.title} — Cost: {book.couponCost} | Copies: {book.copies}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Days
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={borrowDays}
                    onChange={(e) => setBorrowDays(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {shortagePreview > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-amber-900">
                    আপনার পর্যাপ্ত টাকা/কুপন নেই, রিচার্জ করুন। আরও {shortagePreview} কুপন প্রয়োজন।
                  </p>
                  <button
                    type="button"
                    onClick={() => openPaymentModal(shortagePreview, 'bKash')}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Recharge +{shortagePreview}
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !activeMember}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                Borrow Book ({borrowDays} Days)
              </button>
            </form>
          </section>
        </div>

        {/* Step 3: Borrow Log, Return & Fine + Alert Log */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Borrowed Books & Return / Fine */}
          <section className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                3. Borrow Log, Due Date & Return Fine
              </h2>
              <span className="text-xs font-semibold text-slate-500">
                Fine Rate: {finePerDay} / late day
              </span>
            </div>

            {borrows.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                এখনও কোনো বই borrow করা হয়নি।
              </p>
            ) : (
              <div className="space-y-3">
                {borrows.map((item) => {
                  const isReturned = item.status === 'RETURNED';
                  return (
                    <div
                      key={item.id}
                      className="border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-900">
                          {item.bookTitle}{' '}
                          <span className="text-xs font-mono text-slate-500">
                            ({item.regNumber})
                          </span>
                        </p>
                        <p className="text-xs text-slate-600">
                          Days: {item.days} • Cost: {item.couponCost} • Due:{' '}
                          {new Date(item.dueDate).toLocaleDateString()}
                        </p>
                        <p className="text-xs font-semibold">
                          Status:{' '}
                          <span
                            className={
                              isReturned ? 'text-emerald-700' : 'text-blue-700'
                            }
                          >
                            {item.status}
                          </span>
                          {isReturned && (
                            <span className="ml-3 text-rose-700">
                              Fine: {item.fine}
                            </span>
                          )}
                        </p>
                      </div>

                      {!isReturned && (
                        <button
                          type="button"
                          onClick={() => handleReturnBook(item.id)}
                          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          Return Book
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Notifications / Alerts Feed */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              4. Notification & Alert Log
            </h2>

            {alerts.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                কোনো নোটিফিকেশন / অ্যালার্ট নেই।
              </p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {alerts.map((al) => (
                  <div
                    key={al.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-blue-700">{al.type}</span>
                      <span className="font-mono text-slate-500">{al.regNumber}</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {al.message}
                    </p>
                    {al.trxId && (
                      <p className="text-[11px] font-mono text-emerald-700">
                        TrxID: {al.trxId}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* bKash & Nagad Recharge Modal */}
      {paymentModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div
              className={`p-5 text-white ${
                paymentModal.provider === 'bKash' ? 'bg-pink-600' : 'bg-orange-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">
                  {paymentModal.provider} Merchant Recharge
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setPaymentModal((prev) => ({ ...prev, open: false }))
                  }
                  className="rounded-lg bg-white/20 px-2.5 py-1 text-sm font-bold hover:bg-white/30 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="mt-1 text-xs opacity-90">
                Member: <strong>{activeMember?.regNumber}</strong> • Amount:{' '}
                <strong>{paymentModal.amount} Coupons</strong>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 border-b border-slate-200 p-3">
              {['bKash', 'Nagad'].map((provider) => (
                <button
                  key={provider}
                  type="button"
                  onClick={() =>
                    setPaymentModal((prev) => ({ ...prev, provider }))
                  }
                  className={`rounded-xl py-2 text-sm font-bold transition cursor-pointer ${
                    paymentModal.provider === provider
                      ? provider === 'bKash'
                        ? 'bg-pink-600 text-white'
                        : 'bg-orange-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {provider}
                </button>
              ))}
            </div>

            <form onSubmit={handleConfirmPayment} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Number
                </label>
                <input
                  type="text"
                  required
                  placeholder="01XXXXXXXXX"
                  value={paymentModal.accountNumber}
                  onChange={(e) =>
                    setPaymentModal((prev) => ({
                      ...prev,
                      accountNumber: e.target.value,
                    }))
                  }
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recharge Amount (Coupons)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={paymentModal.amount}
                  onChange={(e) =>
                    setPaymentModal((prev) => ({
                      ...prev,
                      amount: e.target.value,
                    }))
                  }
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PIN (Demo)
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••"
                  value={paymentModal.pin}
                  onChange={(e) =>
                    setPaymentModal((prev) => ({ ...prev, pin: e.target.value }))
                  }
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setPaymentModal((prev) => ({ ...prev, open: false }))
                  }
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paymentModal.submitting}
                  className={`px-4 py-2 rounded-xl text-white text-sm font-bold disabled:opacity-50 cursor-pointer ${
                    paymentModal.provider === 'bKash'
                      ? 'bg-pink-600 hover:bg-pink-700'
                      : 'bg-orange-600 hover:bg-orange-700'
                  }`}
                >
                  {paymentModal.submitting ? 'Processing...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}