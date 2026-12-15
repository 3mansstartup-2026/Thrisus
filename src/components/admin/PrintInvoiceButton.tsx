"use client";

export function PrintInvoiceButton() {
  return (
    <button
      type="button"
      className="thrisus-cmd-primary-btn"
      onClick={() => window.print()}
      data-testid="admin-print-invoice-btn"
    >
      Print / Save GST Invoice PDF
    </button>
  );
}
