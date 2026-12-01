export function spendingMapUrl(month: string) {
  const query = new URLSearchParams({ month });
  return "/spending-map/index.html?" + query.toString();
}
