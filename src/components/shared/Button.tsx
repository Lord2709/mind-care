import { ButtonHTMLAttributes, ReactNode } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  icon?: ReactNode;
  children?: ReactNode;
}

export function Button({ variant = "primary", icon, children, className = "", ...rest }: Props) {
  const base = variant === "primary" ? "btn-primary" : variant === "secondary" ? "btn-secondary" : "btn-ghost";
  return (
    <button className={`${base} ${className}`} {...rest}>
      {icon}
      {children}
    </button>
  );
}
