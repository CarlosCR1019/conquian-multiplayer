export const DEFAULT_RESCUE_AMOUNT = 500;

export const applyStakeDebit = (balance, stake, rescueAmount = DEFAULT_RESCUE_AMOUNT) => {
  const safeBalance = Math.max(0, Math.round(Number(balance) || 0));
  const safeStake = Math.max(0, Math.round(Number(stake) || 0));
  const needsRescue = safeBalance < safeStake;
  const rescued = needsRescue ? Math.max(safeStake - safeBalance, Math.round(Number(rescueAmount) || DEFAULT_RESCUE_AMOUNT)) : 0;
  const nextBalance = safeBalance + rescued - safeStake;
  return {
    nextBalance,
    debited: safeStake,
    rescued,
    needsRescue
  };
};

export const applyPayoutCredit = (balance, payout) => {
  const safeBalance = Math.max(0, Math.round(Number(balance) || 0));
  const credited = Math.max(0, Math.round(Number(payout) || 0));
  return {
    nextBalance: safeBalance + credited,
    credited
  };
};

export const formatEconomySummary = (committed, payout) => {
  const c = Math.max(0, Math.round(Number(committed) || 0));
  const p = Math.max(0, Math.round(Number(payout) || 0));
  return {
    committed: c,
    payout: p,
    netProfit: p - c
  };
};

export const shouldChargeOnlineMatch = (room, lastChargedGameId) => {
  if (!room || !room.gameId || room.phase === 'lobby' || room.winner) return false;
  return String(room.gameId) !== String(lastChargedGameId || '');
};

export const shouldAwardOnlineMatch = (room, lastAwardedGameId) => {
  if (!room || !room.winner || !room.gameId) return false;
  return String(room.gameId) !== String(lastAwardedGameId || '');
};

export const createLedgerTracker = (initialBalance = 500, rescueAmount = DEFAULT_RESCUE_AMOUNT) => {
  const initial = Math.max(0, Math.round(Number(initialBalance) || 0));
  let balance = initial;
  let totalRescues = 0;
  let totalCommitted = 0;
  let totalReturned = 0;
  const entries = [];

  const debit = (amount, meta = {}) => {
    const res = applyStakeDebit(balance, amount, rescueAmount);
    balance = res.nextBalance;
    totalRescues += res.rescued;
    totalCommitted += res.debited;
    entries.push({ type: 'debit', amount: res.debited, rescued: res.rescued, balance, ...meta });
    return res;
  };

  const debitDirect = (amount, meta = {}) => {
    const safeStake = Math.max(0, Math.round(Number(amount) || 0));
    balance -= safeStake;
    totalCommitted += safeStake;
    entries.push({ type: 'debit_direct', amount: safeStake, rescued: 0, balance, ...meta });
    return { nextBalance: balance, debited: safeStake, rescued: 0, needsRescue: false };
  };

  const credit = (payout, meta = {}) => {
    const res = applyPayoutCredit(balance, payout);
    balance = res.nextBalance;
    totalReturned += res.credited;
    entries.push({ type: 'credit', amount: res.credited, balance, ...meta });
    return res;
  };

  const snapshot = () => ({
    initialBalance: initial,
    balance,
    totalRescues,
    totalCommitted,
    totalReturned,
    entryCount: entries.length,
    rtp: totalCommitted > 0 ? totalReturned / totalCommitted : 0
  });

  const verifyInvariant = () => {
    const expectedBalance = initial + totalRescues - totalCommitted + totalReturned;
    const drift = balance - expectedBalance;
    const ok = drift === 0 && Number.isFinite(balance) && balance >= 0;
    return {
      ok,
      expectedBalance,
      actualBalance: balance,
      drift
    };
  };

  return {
    debit,
    debitDirect,
    credit,
    snapshot,
    verifyInvariant,
    get entries() {
      return entries;
    }
  };
};
