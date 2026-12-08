// utils/calcAmount.js
// Total = rental units x price x quantity
// - Daily:   units = number of days
// - Weekly:  units = days / 7 (rounded up)
// - Monthly: units = days / 30 (rounded up)
function calcAmount({ rentalType, rentalPrice, startDate, endDate, quantity }) {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  // +1 because both the start day and the end day are counted
  const days = Math.round((new Date(endDate) - new Date(startDate)) / MS_PER_DAY) + 1;

  let units = days;
  if (rentalType === "Weekly") units = Math.ceil(days / 7);
  if (rentalType === "Monthly") units = Math.ceil(days / 30);

  return { days, units, total: units * rentalPrice * quantity };
}

module.exports = calcAmount;