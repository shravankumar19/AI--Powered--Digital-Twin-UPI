from pathlib import Path
from datetime import datetime
import shutil

file = Path("src/pages/Dashboard.jsx")
source = file.read_text()

old = '''  const chartData = useMemo(() => {
    const grouped = {};

    transactions.forEach((tx) => {
      const date = new Date(tx.timestamp);

      if (Number.isNaN(date.getTime())) return;

      const label = date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      });

      grouped[label] = (grouped[label] || 0) + 1;
    });

    return Object.entries(grouped)
      .map(([time, count]) => ({
        time,
        transactions: count,
      }))
      .slice(-7);
  }, [transactions]);'''

new = '''  const chartData = useMemo(() => {
    const grouped = new Map();

    transactions.forEach((tx) => {
      const date = new Date(tx.timestamp);

      if (Number.isNaN(date.getTime())) return;

      const minuteTimestamp =
        Math.floor(date.getTime() / 60000) * 60000;

      grouped.set(
        minuteTimestamp,
        (grouped.get(minuteTimestamp) || 0) + 1
      );
    });

    return Array.from(grouped.entries())
      .sort(([timeA], [timeB]) => timeA - timeB)
      .slice(-7)
      .map(([timestamp, count]) => ({
        time: new Date(timestamp).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        transactions: count,
      }));
  }, [transactions]);'''

if source.count(old) != 1:
    raise SystemExit(
        f"STOP: Expected exactly one chart block; found {source.count(old)}. No changes made."
    )

backup = file.with_name(
    file.name + ".before_chart_sort_" +
    datetime.now().strftime("%Y%m%d_%H%M%S") + ".bak"
)
shutil.copy2(file, backup)
file.write_text(source.replace(old, new, 1))

print("Chart fix applied successfully.")
print("Backup:", backup)
