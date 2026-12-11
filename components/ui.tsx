'use client';
import {
  X,
  ArrowUpRight,
  Cloud,
  CloudFog,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudSun,
  Sun,
  Moon,
  Check,
  Plus,
} from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { weatherKind } from '../lib/weather';
export function IconButton({
  label,
  children,
  onClick,
  disabled,
  className = '',
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      className={'icon-button ' + className}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
export function Empty({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <IconButton label="Close dialog" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
export function WeatherIcon({
  code,
  night = false,
  size = 28,
}: {
  code: number;
  night?: boolean;
  size?: number;
}) {
  const kind = weatherKind(code);
  const Icon =
    kind === 'sun'
      ? night
        ? Moon
        : Sun
      : kind === 'partly'
        ? CloudSun
        : kind === 'fog'
          ? CloudFog
          : kind === 'rain'
            ? CloudRain
            : kind === 'snow'
              ? CloudSnow
              : kind === 'storm'
                ? CloudLightning
                : Cloud;
  return <Icon size={size} strokeWidth={1.65} className={'weather-icon ' + kind} />;
}
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={'toggle ' + (checked ? 'on' : '')}
    >
      <span />
    </button>
  );
}
export function External({
  href,
  children,
  className = '',
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={'external ' + className}>
      {children}
      <ArrowUpRight size={16} />
    </a>
  );
}
export function CheckButton({
  checked,
  onClick,
  label,
  disabled = false,
}: {
  checked: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      className={'check-button ' + (checked ? 'checked' : '')}
      aria-label={label}
      aria-pressed={checked}
      disabled={disabled}
      title={disabled ? 'Managed in Apple Reminders' : undefined}
      onClick={onClick}
    >
      {checked && <Check size={14} />}
    </button>
  );
}
export function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="button primary" onClick={onClick}>
      <Plus size={17} />
      {children}
    </button>
  );
}
