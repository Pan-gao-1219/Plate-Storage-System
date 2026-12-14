// One illustrative reading only. No physical sensor or inventory records are connected.
const sampleIssue = document.getElementById("sample-issue");
const pieceWeightGrams = 120;
const originalNetGrams = 43200;
let issued = false;
sampleIssue.addEventListener("click", () => {
  issued = !issued;
  const netGrams = originalNetGrams - (issued ? 10 * pieceWeightGrams : 0);
  document.getElementById("piece-count").textContent = Math.round(netGrams / pieceWeightGrams);
  document.getElementById("net-weight").textContent = (netGrams / 1000).toFixed(1);
  sampleIssue.textContent = issued ? "模拟放回 10 片" : "模拟领用 10 片";
});
