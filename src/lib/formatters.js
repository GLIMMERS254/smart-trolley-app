export const formatKES = (val) =>
  `KES ${Number(val || 0).toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;

export const formatCountdown = (totalSeconds) => {
  const s = Math.max(0, Number(totalSeconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};