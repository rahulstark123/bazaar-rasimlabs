/** Makes a file that Excel and Google Sheets open as a table. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    if (typeof value === "number") return String(value);
    // A name that starts like a formula must stay text.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  // The first character tells Excel that the file is UTF-8, so Hindi names are kept.
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`;
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
