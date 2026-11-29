// Friday = 5, Saturday = 6
export const WEEKLY_OFF_DAYS = [5, 6];

// Example university holidays (YYYY-MM-DD)
export const VARSITY_HOLIDAYS = [
  "2026-12-16",
  "2026-12-25"
];

export const toDateKey = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const isWorkingDay = (date, holidays = VARSITY_HOLIDAYS) => {
  const d = new Date(date);
  const day = d.getDay();

  if (WEEKLY_OFF_DAYS.includes(day)) {
    return false;
  }

  const dateKey = toDateKey(d);
  if (holidays.includes(dateKey)) {
    return false;
  }

  return true;
};

export const calculateDynamicBookFine = (
  dueDate,
  currentDate = new Date(),
  holidays = VARSITY_HOLIDAYS
) => {
  const start = new Date(dueDate);
  start.setHours(0, 0, 0, 0);

  const end = new Date(currentDate);
  end.setHours(0, 0, 0, 0);

  if (end <= start) {
    return {
      totalLateDays: 0,
      offDaysExcluded: 0,
      chargeableDays: 0,
      fine: 0,
    };
  }

  let totalLateDays = 0;
  let offDaysExcluded = 0;
  let chargeableDays = 0;

  const cursor = new Date(start);
  cursor.setDate(cursor.getDate() + 1); // dueDate-er porer din theke start

  while (cursor <= end) {
    totalLateDays++;

    if (isWorkingDay(cursor, holidays)) {
      chargeableDays++;
    } else {
      offDaysExcluded++;
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  let fine = 0;
  if (chargeableDays <= 3) {
    fine = chargeableDays * 10;
  } else {
    fine = 3 * 10 + (chargeableDays - 3) * 20;
  }

  return {
    totalLateDays,
    offDaysExcluded,
    chargeableDays,
    fine,
  };
};

export const getDueReminderStatus = (dueDate, currentDate = new Date()) => {
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);

  const today = new Date(currentDate);
  today.setHours(0, 0, 0, 0);

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysRemaining = Math.ceil((due - today) / msPerDay);

  if (daysRemaining < 0) {
    return {
      daysRemaining,
      isOverdue: true,
      shouldSendReminder: false,
      message: `Overdue by ${Math.abs(daysRemaining)} day(s). Dynamic fine rules apply.`,
    };
  }

  if (daysRemaining === 2 || daysRemaining === 3) {
    return {
      daysRemaining,
      isOverdue: false,
      shouldSendReminder: true,
      message: `Reminder: Book is due in ${daysRemaining} days. Please return or renew on time.`,
    };
  }

  return {
    daysRemaining,
    isOverdue: false,
    shouldSendReminder: false,
    message:
      daysRemaining === 0
        ? "Book is due today."
        : daysRemaining === 1
          ? "Book is due tomorrow."
          : `${daysRemaining} day(s) remaining until due date.`,
  };
};