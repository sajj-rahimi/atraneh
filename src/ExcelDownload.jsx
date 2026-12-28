import React, { useState } from "react";
import { Download } from "lucide-react";

function worksheet({ name, headings, rows, percent }) {
  const header = headings.map(value => ({
    value, backgroundColor: "#205548", color: "#FFFFFF", fontWeight: "bold", align: "center",
  }));
  const body = rows.map((row, index) => row.map((value, column) => ({
    value: value ?? "قیمت نامشخص",
    align: "right",
    backgroundColor: index % 2 ? "#EFF6F1" : "#FFFFFF",
    format: typeof value === "number" ? (column === percent ? "0.0%" : "#,##0.##") : undefined,
  })));
  return {
    sheet: name, rightToLeft: true, stickyRowsCount: 1,
    columns: headings.map((heading, i) => ({ width: i === 0 || heading === "شرح" || heading === "نام" ? 34 : 21 })),
    data: [header, ...body],
  };
}

export default function ExcelDownload({ sheets, filename, disabled, children }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(false);
  async function download() {
    setWorking(true);
    setError(false);
    try {
      const { default: writeExcel } = await import("write-excel-file/universal-single-thread");
      const blob = await writeExcel(sheets.map(worksheet)).toBlob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "atraneh-" + filename + "-" + new Date().toISOString().slice(0, 10) + ".xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch {
      setError(true);
    } finally {
      setWorking(false);
    }
  }
  return <div>
    <button className="btn" disabled={disabled || working} onClick={download}>
      <Download size={17}/>{working ? "در حال ساخت فایل…" : children}
    </button>
    {error && <p role="alert">ساخت فایل انجام نشد. دوباره تلاش کن.</p>}
  </div>;
}
