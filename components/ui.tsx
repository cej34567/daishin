"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-white hover:bg-accent/90 disabled:bg-gray-300",
  secondary: "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50 disabled:text-gray-400",
  danger: "bg-error text-white hover:bg-error/90 disabled:bg-gray-300",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      className={`rounded px-4 py-2 text-sm disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  );
}

type NoticeTone = "info" | "success" | "warning" | "error";

const NOTICE_STYLES: Record<NoticeTone, string> = {
  info: "border-accent/30 bg-accent/5 text-accent",
  success: "border-accent/30 bg-accent/5 text-accent",
  warning: "border-warning/40 bg-orange-50 text-warning",
  error: "border-error/40 bg-red-50 text-error",
};

// 화면 안 알림 줄 (alert 대신 사용)
export function Notice({
  tone = "info",
  children,
  action,
}: {
  tone?: NoticeTone;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`flex items-center justify-between gap-4 rounded border px-4 py-2 text-sm ${NOTICE_STYLES[tone]}`}>
      <span>{children}</span>
      {action}
    </div>
  );
}

// 화면 안 확인 상자 (confirm 대신 사용)
export function ConfirmDialog({
  open,
  message,
  confirmLabel = "삭제",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded border border-gray-300 bg-white p-6">
        <p className="text-sm text-gray-800">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="py-10 text-center text-sm text-gray-500">{children}</div>;
}

// 표 공통 스타일
export const TABLE = "w-full border-collapse text-sm";
export const TH = "border-b border-gray-300 bg-gray-50 px-3 py-2 text-left font-semibold text-gray-700";
export const TD = "border-b border-gray-200 px-3 py-2 align-top";
