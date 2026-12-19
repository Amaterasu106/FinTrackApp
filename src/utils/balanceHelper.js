export function extractProfileAvailableBalance(user, fallbackBalance = 0) {
  if (!user) return fallbackBalance;

  const raw =
    user.availableBalance ??
    user.profile?.availableBalance ??
    user.walletBalance ??
    user.balance;

  if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
    return Number(raw);
  }

  return fallbackBalance;
}